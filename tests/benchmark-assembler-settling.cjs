// Follow the actual free fall until sleep using fixed 1/60 s input in Node.
// node tests/benchmark-assembler-settling.cjs [--root=../reference] [--seconds=8]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const fixture = require('./assembler-stress-fixture.cjs');
const args = Object.fromEntries(process.argv.slice(2).map(s=>s.slice(2).split('=')));
const root = path.resolve(args.root || path.join(__dirname,'..'));
const seconds = Number(args.seconds || 8),hz=Number(args.hz||60);
assert([60,120,240].includes(hz));
assert(Number.isInteger(seconds) && seconds > 0);
const {t,sandbox} = require(path.join(root,'tests/game-harness.cjs'))({graphics:false});
const doc=sandbox.document;
doc.body.dataset.booting='false';
doc.pointerLockElement=t.canvas;
t.applyPreferences({cubeEmotions:args.emotions!=='off',physicsHz:hz,disassemblyMode:'instant',shadows:'off',style:'clean',fps:60,
  music:false,guideVoice:false,footsteps:false,joinSounds:false});
const scene=fixture(t,doc,(type,fields)=>doc.dispatchEvent({type,...fields}));
const setup=scene.setup();
t.setRunning(true);
let index=0;
const frame=()=>t.frame(index++ * (1000/60));
for(let i=0;i<12;i++)frame();
const release=scene.release();
const identity=()=>scene.material().map(([id,shape,weight,name])=>[id,shape,weight,name]);
const material=JSON.stringify(identity());
const clock=t.getTickState(), intervals=[];
let consecutive=0,first30WithinBudget=null,allSleepingAtSample=null;
for(let window=0;window<seconds*2;window++){
  const times=[],cpu=process.cpuUsage();
  for(let i=0;i<30;i++){
    const start=performance.now();
    frame();
    const elapsed=performance.now()-start;
    times.push(elapsed);
    consecutive=elapsed<=1000/60?consecutive+1:0;
    if(consecutive===30&&first30WithinBudget===null)first30WithinBudget=(30*window+i+1)/60;
  }
  const used=process.cpuUsage(cpu),activity=scene.activity();
  assert.equal(activity.pieces,2000);
  assert.equal(activity.groups,2000);
  const simulatedSeconds=(window+1)/2;
  if(activity.awake===0&&allSleepingAtSample===null)allSleepingAtSample=simulatedSeconds;
  times.sort((a,b)=>a-b);
  intervals.push({simulatedSeconds,awake:activity.awake,sleeping:activity.sleeping,contacts:activity.contacts,
    cpuMsPerFrame:(used.user+used.system)/30000,p95WallMs:times[28],maxWallMs:times[29],overBudget:times.filter(t=>t>1000/60).length});
}
const end=t.getTickState();
assert.equal(end.physics-clock.physics,seconds*hz);
assert.equal(end.droppedSeconds,clock.droppedSeconds);
const sha=p=>createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(JSON.stringify(identity()),material);
console.log(JSON.stringify({setup,release,hz,emotions:t.getVisuals().cubeEmotions,steps:end.physics-clock.physics,droppedSeconds:end.droppedSeconds-clock.droppedSeconds,method:'Node/Cannon, 60 fixed frame inputs/s, DOM/GL stubs, VSync not measured',
  gameSha256:sha(path.join(root,'assets/js/game.js')),cannonSha256:sha(path.join(root,'assets/js/cannon.min.js')),
  first30WithinBudget,allSleepingAtSample,intervals},null,2));
