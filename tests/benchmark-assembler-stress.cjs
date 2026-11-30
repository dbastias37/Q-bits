// node tests/benchmark-assembler-stress.cjs [--root=../qbits-base] [--hz=240]
// Add --profile=true for a separate inclusive wall-time breakdown (instrumented).
// --natural=true follows the same falling pile after impact. --poses=path writes poses per phase for A/B.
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
const natural = args.natural === 'true';
const blocks = ['stepPhysics', 'renderScene', 'advanceSimulation', 'updateTarget', 'updateMoods', 'stepLogic',
  'world.broadphase.collisionPairs', 'world.narrowphase.getContacts', 'world.solver.solve', 'world.internalStep'];
const omitSupportWake = args.omitSupportWake === 'true';
function instrumentedSource() {
  let source=fs.readFileSync(path.join(root,'assets/js/game.js'),'utf8');
  if(omitSupportWake){
    // Diagnostic negative control: never collect support relationships, so the
    // candidate cannot wake a load in response to its support moving/removing.
    const marker='function rememberSleepingSupports(body){';
    assert.equal(source.split(marker).length,2,'Support tracking unavailable');
    source=source.replace(marker,marker+'return;');
  }
  if(!profile)return source;
  // Replace only test-process entry points; uninstrumented runs load the published script verbatim.
  const hooks=names=>names.map(name=>
    `totals['${name}']=0;
    {const native=${name};
     ${name}=function(...args) {
       const start=performance.now();
       try{return native.apply(this,args);}
       finally{totals['${name}']+=performance.now()-start;}
     };}`).join('\n');
  const init=names=>'{const totals=window.stressProfile ||= {};'+hooks(names)+'}';
  // This installation captures the backend function identities. Instrumenting
  // those methods afterwards would disable the production sleeping fast path.
  const install='\ninstallSleepingWorldStep();';
  const captured=source.includes(install) ? blocks.filter(n=>n.startsWith('world.') && n!=='world.internalStep') : [];
  if(captured.length)source=source.replace(install,'\n'+init(captured)+install);
  const end=source.lastIndexOf('})();');
  assert(end>=0,'Game closure missing');
  return source.slice(0,end)+init(blocks.filter(n=>!captured.includes(n)))+source.slice(end);
}
const {t,sandbox} = require(path.join(root,'tests/game-harness.cjs'))({graphics:false,gameSource:profile || omitSupportWake ? instrumentedSource() : undefined});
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
const meta = {hz,samples,profile,omitSupportWake,natural,shadows,node:process.version,cpu:os.cpus()[0].model,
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
    wallMeanMs:durations.reduce((sum,n)=>sum+n,0)/frames,
    wallMedianMs:percentile(.5),wallP95Ms:percentile(.95),wallP99Ms:percentile(.99),wallMaxMs:sorted.at(-1),
    framesOverBudget:durations.filter(ms=>ms>1000/60).length,begin:state,end:f.activity()};
}
for(let i=0;i<12;i++) frame();
const assembled=measure(samples);
const release=f.release();
release.inputCpuMs=inputCpuUs/1000;
if (args.releaseOnly === 'true') {
  console.log(JSON.stringify({meta,setup,assembledEnd:assembled.end,release,after:f.activity(),materialHash:hash(JSON.stringify(f.material()))}));
  process.exit(0);
}
const drop=measure(samples);
const phases={};
function dynamicsHash(phase){
  const bodies=t.groups.map(g=>[g.parts[0].id,g.body.position.toArray(),g.body.quaternion.toArray(),
    g.body.velocity.toArray(),g.body.angularVelocity.toArray(),g.body.sleepState]).sort((a,b)=>a[0]-b[0]);
  if(args.poses)phases[phase]=bodies;
  return hash(JSON.stringify(bodies));
}
const poseHash=dynamicsHash('drop'),materialHash=hash(JSON.stringify(f.material()));
// Sample the same debris after impact without teleporting, sleeping or touching
// bodies. Cadence and elapsed game time remain identical on both revisions.
let pile;
if(natural){
  for(let i=0;i<48;i++)frame();
  pile=measure(samples);
  pile.poseHash=dynamicsHash('pile');
  pile.materialHash=hash(JSON.stringify(f.material()));
  pile.simulatedEndSeconds=(2*samples+48)/60;
}

f.placeAtRest();
t.setMultiSelection([]);
t.setSelected(null);
for(let i=0;i<12;i++) frame();
const rest=measure(samples);
assert.equal(t.selectionGroups().length,0);
assert.equal(rest.end.sleeping,2000);
if(args.poses)fs.writeFileSync(args.poses,JSON.stringify(phases));
// Select a real, visible loose cube without gripping/waking it; camera and all
// bodies stay in exactly the unselected idle arrangement for this second sample.
const distanceToCenter=g=>Math.hypot(g.body.position.x,g.body.position.z+1);
const nearest=t.groups.filter(g=>g.parts[0].shape==='cube')
  .reduce((best,g)=>!best || distanceToCenter(g)<distanceToCenter(best) ? g : best,null);
assert(nearest);
t.setSelected({g:nearest,part:nearest.parts[0]});
for(let i=0;i<12;i++) frame();
const selectedRest=measure(samples);
assert.equal(t.selectionGroups().length,1);
assert.equal(selectedRest.end.sleeping,2000);
selectedRest.selectedPartId=nearest.parts[0].id;
const result={meta,setup,assembled,release,drop,pile,rest,selectedRest,poseHash,materialHash};
console.log(JSON.stringify(result,null,2));
