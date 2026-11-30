// node tests/benchmark-staged-assembler.cjs --hz=60 > /tmp/staged-60.json
// Execute one frequency per fresh process. This measures the entire live release.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto'),fixture=require('./assembler-stress-fixture.cjs');
const root=path.resolve(__dirname,'..'),hz=Number(process.argv.find(a=>a.startsWith('--hz='))?.slice(5)||60);
assert([60,120,240].includes(hz));
const {t,sandbox}=require('./game-harness.cjs')({graphics:false});
const doc=sandbox.document,dispatch=(type,fields)=>doc.dispatchEvent({type,...fields});
const f=fixture(t,doc,dispatch),hash=x=>createHash('sha256').update(x).digest('hex');
const files=['assets/js/game.js','assets/js/cannon.min.js','assets/js/graphics.js','tests/assembler-stress-fixture.cjs','tests/game-harness.cjs'];
const sources=Object.fromEntries(files.map(name=>[name,hash(fs.readFileSync(path.join(root,name)))]));
doc.body.dataset.booting='false';doc.pointerLockElement=t.canvas;
t.applyPreferences({physicsHz:hz,disassemblyMode:'staged',quality:'custom',shadows:'off',style:'clean',fps:60,music:false,guideVoice:false,footsteps:false,joinSounds:false});
const setup=f.setup();t.setRunning(true);let frame=0;const tick=()=>t.frame(frame++*(1000/60));
for(let i=0;i<12;i++)tick();
const inventory=()=>hash(JSON.stringify(f.material().map(([id,shape,mass,name])=>[id,shape,mass,name])));
const original=inventory(),ids=t.assemblerStations().map(s=>s.C.baseId),actions=[],start=performance.now();
for(const [i,id] of ids.entries()){
 const hit=t.rotorPart(id);
 for(const g of t.rotorConnectedGroups([hit.g])){g.body.position.y+=.42;g.body.aabbNeedsUpdate=true;}
 const raised=t.rotorPart(id);t.setMultiSelection([]);t.grabQubit({...raised,point:raised.p.clone(),distance:.8});
 assert(t.getHeld());t.getHeld().age=.4;dispatch('keydown',{code:'ShiftLeft',repeat:false});
 for(let j=0;j<5;j++){
  const begin=performance.now();dispatch('mousemove',{movementX:j%2?-50:50,movementY:0,timeStamp:1000+i*1000+j*70});
  if(j===4)actions.push(performance.now()-begin);
 }
 dispatch('keyup',{code:'ShiftLeft'});assert.equal(t.getHeld(),null);assert.equal(t.disassemblyJobs.length,i+1);
}
const sixActionsMs=performance.now()-start,initial=f.activity();
assert.equal(initial.constraints,0);assert.equal(initial.pieces,2000);assert.equal(t.pendingDisassemblyCount(),1524);
const durations=[],checkpoints=[],clock=t.getTickState(),begin=performance.now();
let maxAdded=0,maxFlights=0,maxAwake=0,maxContacts=0,firstLanding=0,cpuUs=0;
while(t.disassemblyJobs.length){
 const groups=t.groups.length,cpu=process.cpuUsage(),frameStart=performance.now();tick();
 durations.push(performance.now()-frameStart);const used=process.cpuUsage(cpu);cpuUs+=used.user+used.system;
 const added=t.groups.length-groups,flights=t.disassemblyJobs.reduce((n,j)=>n+j.active.length,0);
 maxAdded=Math.max(maxAdded,added);maxFlights=Math.max(maxFlights,flights);
 if(added&&!firstLanding)firstLanding=durations.length;
 let awake=0;for(const body of t.world.bodies)if(body.type===1&&body.sleepState!==2)awake++;
 maxAwake=Math.max(maxAwake,awake);maxContacts=Math.max(maxContacts,t.world.contacts.length);
 if(!(durations.length%600)||!t.disassemblyJobs.length){
  const snapshot={frame:durations.length,pending:t.pendingDisassemblyCount(),awake,flights};
  checkpoints.push(snapshot);
  if(process.env.STAGED_PROGRESS)process.stderr.write(JSON.stringify(snapshot)+'\n');
 }
 assert(durations.length<36000,'Queue still pending after 10 simulated minutes');
}
const elapsedMs=performance.now()-begin,final=f.activity(),end=t.getTickState(),frames=durations.length;
assert.equal(end.physics-clock.physics,frames*hz/60);assert.equal(end.droppedSeconds,clock.droppedSeconds);
assert.equal(final.pieces,2000);assert.equal(final.groups,2000);assert.equal(inventory(),original);
assert(maxAdded<=4&&maxFlights<=16);
const sorted=[...durations].sort((a,b)=>a-b),q=p=>sorted[Math.ceil(sorted.length*p)-1];
console.log(JSON.stringify({hz,method:'Full game frame, fixed 60 Hz timestamps, real Cannon, Node DOM/WebGL stubs, shadows off. Not display FPS. CPU and wall percentiles cover frame() only. Completion wall clock also includes observer checks.',
 node:process.version,cpu:os.cpus()[0].model,sources,setup,actions,sixActionsMs,initial,final,frames,steps:end.physics-clock.physics,
 simulatedSeconds:frames/60,elapsedMs,cpuMsPerFrame:cpuUs/1000/frames,wallP50Ms:q(.5),wallP95Ms:q(.95),wallP99Ms:q(.99),wallMaxMs:sorted.at(-1),
 framesOverBudget:durations.filter(x=>x>1000/60).length,firstLanding,maxAdded,maxFlights,maxAwake,maxContacts,inventoryHash:original,checkpoints},null,2));
