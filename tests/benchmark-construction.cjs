// node tests/benchmark-construction.cjs ../baseline [guide|mechanism|floor]
// Each invocation measures one fresh world. Alternate checkouts between runs.
const assert = require('node:assert/strict');
const path = require('node:path');
const {createHash} = require('node:crypto');

function constructionScene(t, kind) {
  const plate = (count, height) => t.makeGroup(Array.from({length:count}, (_, i) => ({
    id:t.allocateUnitId(), weight:1, shape:'cube', q:t.Q(),
    p:t.V((i % 40 - 19.5) * .09, height, (Math.floor(i / 40) - 12) * .09)
  })));
  t.clearNarrativeScene();
  Object.assign(t.story, {ready:true, started:true, scene:'lab', mode:'playing', phase:'idle'});
  t.applyPreferences({physicsHz:240, quality:'custom', style:'clean', shadows:'soft', fps:60,
    music:false, guideVoice:false, footsteps:false, joinSounds:false});
  t.position.splice(0,3,0,1.68,2);
  t.setLook({camera:[0,1.68,2], yaw:0, pitch:-.4});
  if (kind === 'mechanism') {
    const record = t.assemblerBlueprintTemplate();
    const locations = [[-2,-2],[0,-2],[2,-2],[-2,0],[0,0],[2,0]];
    return i => {
      const [x,z] = locations[i];
      if (!t.spawnSavedMechanism(record,t.V(x,0,z))) throw Error('Failed to place stock assembler');
    };
  }
  const support = plate(1000,.045), load = plate(1000,.95);
  if (kind === 'floor') support.body.position.x += 6;
  support.body.sleep();
  t.grabQubit({g:load,part:load.parts[500],point:load.body.position.clone(),distance:2});
  if (t.getHeld()?.g !== load) throw Error('Failed to grip the 1000-piece load');
  t.keys.add('ControlLeft');
  t.setRunning(true);
  return i => {
    t.setLook({yaw:.04*Math.sin(i*.07)});
    t.frame(i*1000/60);
  };
}

if (require.main === module) {
  const root = path.resolve(process.argv[2] || '.'), kind = process.argv[3] || 'guide';
  assert(['mechanism','guide','floor'].includes(kind));
  const {t,sandbox} = require(path.join(root,'tests/game-harness.cjs'))({graphics:false});
  sandbox.document.pointerLockElement = t.canvas;
  sandbox.document.body.dataset.booting = 'false';
  const step = constructionScene(t,kind);
  const warmup = kind === 'mechanism' ? 0 : 12, samples = kind === 'mechanism' ? 6 : 60;
  for (let i=0;i<warmup;i++) step(i);
  const before = t.getTickState(), times = [], cpu = process.cpuUsage();
  for (let i=0;i<samples;i++) {
    const start = performance.now();
    step(i+warmup);
    times.push(performance.now()-start);
  }
  const used = process.cpuUsage(cpu), after = t.getTickState();
  const steps = after.physics-before.physics;
  if (kind === 'mechanism') assert.equal(t.assemblerStations().length,6);
  else { assert.equal(steps,samples*4); assert(t.getHeld()); }
  assert.equal(t.scenePartCount(),kind==='mechanism' ? 1524 : 2000);
  assert.equal(after.droppedSeconds,before.droppedSeconds);
  const state = require('./cpu-audit-fixtures.cjs')(t).state();
  const sorted = times.slice().sort((a,b)=>a-b);
  console.log(JSON.stringify({kind,warmup,samples,steps,pieces:t.scenePartCount(),times,
    cpuMs:(used.user+used.system)/1000/samples,p95:sorted[Math.ceil(samples*.95)-1],
    stateHash:createHash('sha256').update(state).digest('hex')}));
}
module.exports = constructionScene;
