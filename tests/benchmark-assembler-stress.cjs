// node tests/benchmark-assembler-stress.cjs [--root=../qbits-base] [--hz=240]
// Add --profile=true for a separate inclusive wall-time breakdown (instrumented).
// Run each repetition/revision in a fresh process. GPU and display are simulated.
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const fixture = require('./assembler-stress-fixture.cjs');
const args = Object.fromEntries(process.argv.slice(2).map(s=>s.replace(/^--/,'').split('=')));
const root = path.resolve(args.root || path.join(__dirname,'..'));
const hz = Number(args.hz || 240);
const samples = Number(args.samples || 72);
const shadows = args.shadows || 'off';
assert(['off','soft','sharp'].includes(shadows));
assert([60,120,240].includes(hz) && Number.isInteger(samples) && samples>0);
const profile = args.profile === 'true';
const blocks = ['stepPhysics', 'renderScene', 'advanceSimulation', 'updateTarget', 'updateMoods', 'stepLogic',
  'world.broadphase.collisionPairs', 'world.narrowphase.getContacts', 'world.solver.solve', 'world.internalStep'];
function profiledSource() {
  const source=fs.readFileSync(path.join(root,'assets/js/game.js'),'utf8');
  const end=source.lastIndexOf('})();');
  assert(end>=0, 'Game closure missing');
  // Replace only test-process entry points; uninstrumented runs load the published script verbatim.
  const hooks=blocks.map(name=>
    `totals['${name}']=0;
    {const native=${name};
     ${name}=function(...args) {
       const start=performance.now();
       try{return native.apply(this,args);}
       finally{totals['${name}']+=performance.now()-start;}
     };}`).join('\n');
  return source.slice(0,end)+'{const totals=window.stressProfile={};'+hooks+'}'+source.slice(end);
}
const {t,sandbox} = require(path.join(root,'tests/game-harness.cjs'))({graphics:false,gameSource:profile ? profiledSource() : undefined});
const doc = sandbox.document;
// Cost of the production mouse/keyboard handlers that recognize and execute
// each whole-machine gesture. Excludes fixture placement and inventory checks.
let inputCpuUs = 0;
const f = fixture(t, doc, (type, fields) => {
  const cpu = process.cpuUsage();
  doc.dispatchEvent({type,...fields});
  const used = process.cpuUsage(cpu);
  inputCpuUs += used.user+used.system;
});
const hash = content => createHash('sha256').update(content).digest('hex');
const meta = {hz,samples,profile,shadows,node:process.version,cpu:os.cpus()[0].model,
  fixture:hash(fs.readFileSync(require.resolve('./assembler-stress-fixture.cjs'))),
  game:hash(fs.readFileSync(path.join(root,'assets/js/game.js'))),
  graphics:hash(fs.readFileSync(path.join(root,'assets/js/graphics.js'))),
  harness:hash(fs.readFileSync(path.join(root,'tests/game-harness.cjs'))),
  cannon:hash(fs.readFileSync(path.join(root,'assets/js/cannon.min.js'))),
  method:'Fixed 60 Hz frame input, production frame, real Cannon, mocked DOM and WebGL1 without ANGLE instancing, clean style. No display wait.'};

doc.body.dataset.booting = 'false';
doc.pointerLockElement = t.canvas;
t.applyPreferences({physicsHz:hz,disassemblyMode:'instant',quality:'custom',shadows,style:'clean',fps:60,music:false,guideVoice:false,footsteps:false,joinSounds:false});
const setup = f.setup();
t.setRunning(true);
let frameNumber=0;
const frame = () => t.frame(frameNumber++ * (1000/60));
function measure(frames) {
  const state = f.activity(), clock = t.getTickState();
  if(profile) for(const key of blocks) sandbox.stressProfile[key]=0;
  const durations=[], cpuStart=process.cpuUsage();
  for(let i=0;i<frames;i++){
    const start=performance.now();frame();durations.push(performance.now()-start);
  }
  const cpu=process.cpuUsage(cpuStart);
  const endClock=t.getTickState(), steps=endClock.physics-clock.physics;
  assert.equal(steps,frames*hz/60);
  assert.equal(endClock.droppedSeconds,clock.droppedSeconds);
  const sorted=[...durations].sort((a,b)=>a-b);
  const percentile=p=>sorted[Math.ceil(p*sorted.length)-1];
  const profileMs = profile ? Object.fromEntries(blocks.map(k=>[k,sandbox.stressProfile[k]/frames])) : undefined;
  return {frames,steps,profileMs,cpuMsPerFrame:(cpu.user+cpu.system)/1000/frames,
    wallMedianMs:percentile(.5),wallP95Ms:percentile(.95),wallMaxMs:sorted.at(-1),
    framesOverBudget:durations.filter(ms=>ms>1000/60).length,begin:state,end:f.activity()};
}
for(let i=0;i<12;i++) frame();
const assembled=measure(samples);
const release=f.release();
release.inputCpuMs=inputCpuUs/1000;
const drop=measure(samples);
const poseHash=hash(JSON.stringify(t.groups.map(g=>[g.parts[0].id,g.body.position.toArray(),g.body.quaternion.toArray(),g.body.velocity.toArray(),g.body.angularVelocity.toArray(),g.body.sleepState]).sort((a,b)=>a[0]-b[0])));
const materialHash=hash(JSON.stringify(f.material()));
f.placeAtRest();
for(let i=0;i<12;i++) frame();
const rest=measure(samples);
assert.equal(rest.end.sleeping,2000);
const result={meta,setup,assembled,release,drop,rest,poseHash,materialHash};
console.log(JSON.stringify(result,null,2));
