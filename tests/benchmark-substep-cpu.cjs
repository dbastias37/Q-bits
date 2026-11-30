// node tests/benchmark-substep-cpu.cjs [path to full checkout]
// Run each revision in a fresh process. Real Cannon, simulated DOM and GPU.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const path = require('node:path');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const createGame = require(path.join(root, 'tests/game-harness.cjs'));

function lab() {
  const {t, sandbox} = createGame({graphics:false});
  t.clearNarrativeScene();
  Object.assign(t.story, {ready:true, mode:'playing', scene:'lab', phase:'idle'});
  sandbox.document.body.dataset.booting = 'false';
  t.applyPreferences({physicsHz:240, shadows:'off'});
  return t;
}
function measure(frames, step) {
  const elapsed = [], before = process.cpuUsage();
  for (let i = 0; i < frames; i++) {
    const start = performance.now();
    step(i);
    elapsed.push(performance.now() - start);
  }
  const cpu = process.cpuUsage(before);
  elapsed.sort((a,b) => a-b);
  return {frames, cpuMs:(cpu.user + cpu.system) / (frames * 1000),
    p95Ms:elapsed[Math.ceil(frames*.95)-1], maxMs:elapsed.at(-1)};
}
function drop() {
  const t = lab();
  for (let i = 0; i < 120; i++) {
    t.addQubit([(i%10-4.5)*.093, .55+Math.floor(i/40)*.094, (Math.floor(i/10)%4-1.5)*.093]);
  }
  const before = t.getTickState();
  let peakContacts = 0;
  const timing = measure(90, () => {
    t.advanceSimulation(1/60);
    peakContacts = Math.max(peakContacts, t.world.contacts.length);
  });
  const after = t.getTickState();
  assert.equal(after.physics - before.physics, 360);
  assert.equal(after.droppedSeconds, before.droppedSeconds);
  const groups = t.groups.map(({body,parts}) => [
    parts.map(p => [p.id,p.shape,p.weight,p.mood]), body.position, body.quaternion,
    body.velocity, body.angularVelocity, body.sleepState
  ]);
  const digest = createHash('sha256').update(JSON.stringify(groups)).digest('hex');
  return {...timing,steps:360,peakContacts,digest};
}
function cables() {
  const t = lab(), r = t.createPowerReservoir(t.V(0,0,0), {enabled:true});
  assert(r);
  for (let k=0;k<8;k++) {
    const motor = t.spawnRotor(t.V((k-3.5)*.24,.45,2));
    const from = {kind:'reservoir',id:r.id}, to = {kind:'part',id:motor.aId};
    const a = t.powerPort(from), b = t.powerPort(to), bends = [];
    for (let i=1;i<=32;i++) {
      const p=t.V(); a.lerp(b,i/33,p); bends.push(p);
    }
    const spool = t.addQubit([4,.05,4],2), material=t.worldParts(spool);
    t.removeGroup(spool);
    const linked=t.connectPowerCable(from,to,bends,material);
    assert(linked.ok,linked.error);
  }
  // Sweep the actual electrical updater four times per frame at 240 Hz.
  // Isolate the cost of checking routes; this is a subsystem benchmark.
  const step=()=>{for(let s=0;s<4;s++)t.updatePowerNetwork(1/240);};
  for(let i=0;i<60;i++)step();
  const result=measure(360,step);
  return {...result,routes:t.powerCables.map(c=>[c.length,c.maxLength,c.active,c.progress])};
}
console.log(JSON.stringify({drop:drop(),cables:cables()}));
