// node tests/benchmark-frame-budget.cjs [--root=../reference] [--output=path]
// --scenes=independent-2000,mechanisms-500 --rates=60,120 --mode=profile
// --versus=../reference alternates both revisions on the same core within each case.
// Each case has its own VM/process. Profiles are separate from primary timings.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fixtures = require('./cpu-audit-fixtures.cjs');
const args = Object.fromEntries(process.argv.slice(2).map(arg => arg.slice(2).split('=')));
const project = path.resolve(__dirname, '..');
const root = path.resolve(args.root || project);
const warmup = 240, samples = 60, repetitions = 3;
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const median = a => {
  const s = [...a].sort((x, y) => x - y), mid = Math.floor(s.length / 2);
  return (s[mid] + s[Math.floor((s.length - 1) / 2)]) / 2;
};
const gameFile = path.join(root, 'assets/js/game.js');
const blocks = ['stepPhysics','world.step','world.solver.solve','updateMoods','renderScene',
  'refreshRotors','updateRotorMotors','updateRotorPower','prepareRotorPower','prepareMechanicalRest',
  'settleSupportedGroups','stabilizeRotors','updateRoutes','updateFlights'];
const optionalBlocks = ['beginIdleMoodBatch','flushIdleMoods'];
function trial(scene, hz, profile) {
  let source = fs.readFileSync(gameFile, 'utf8');
  if (profile) {
    const nativeBoundary='const solveRotorContacts=world.solver.solve;';
    assert.equal(source.split(nativeBoundary).length,2,'one Cannon solver boundary');
    source=source.replace(nativeBoundary,`const nativeBudgetSolve=world.solver.solve;
      const solveRotorContacts=function(dt,world){
        const start=performance.now();
        try{return nativeBudgetSolve.call(this,dt,world);}
        finally{if(window.frameBudgetTimes)window.frameBudgetTimes.nativeSolver+=performance.now()-start;}
      };`);
    const at = source.lastIndexOf('})();');
    assert(at >= 0);
    const hooks = [...blocks,...optionalBlocks].map(name =>
      'if(typeof '+name+'==="function")'+name+'=measure('+JSON.stringify(name)+','+name+');').join('\n');
    source = source.slice(0,at) + `{
      const totals = window.frameBudgetTimes = {nativeSolver:0};
      function measure(name, fn) {
        totals[name] = 0;
        return function(...args) {
          const start = performance.now();
          try { return fn.apply(this,args); } finally { totals[name] += performance.now() - start; }
        };
      }
      ${hooks}
    }\n` + source.slice(at);
  }
  const {t,sandbox} = require(path.join(root,'tests/game-harness.cjs'))({graphics:false,gameSource:source});
  t.clearNarrativeScene();
  Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
  sandbox.document.body.dataset.booting='false';
  sandbox.document.pointerLockElement=t.canvas;
  t.applyPreferences({physicsHz:hz,shadows:'off',music:false,guideVoice:false,footsteps:false,joinSounds:false});
  assert.equal(t.getPhysicsStep(),1/hz);
  const f=fixtures(t);
  const [kind, size] = scene.split('-'), pieces=Number(size);
  assert(['independent','mechanisms','mixed','pile'].includes(kind) && Number.isInteger(pieces) && pieces>0 && pieces<=2000);
  const dropPosition = i => [-.46+(i%10)*.101,.24+Math.floor(i/100)*.16,-1.46+(Math.floor(i/10)%10)*.101];
  if (kind==='pile') {
    for(let i=0;i<pieces;i++)t.addQubit(dropPosition(i));
  } else if(kind==='mixed'){
    assert(pieces>=256);
    f.scene('many-mechanisms',256,true);
    const ballast=t.groups.find(g=>g.parts.length>1);
    assert(ballast);t.removeGroup(ballast);
    const remaining=pieces-f.count();
    for(let i=0;i<remaining;i++)t.addQubit([3.9+(i%40)*.2,.045,-8+Math.floor(i/40)*.2]);
  } else f.scene(kind==='mechanisms'?'many-mechanisms':kind,pieces,kind==='mechanisms');
  const frame = i => {
    t.advanceSimulation(1/60);
    t.updateBatteryLiquids(1/60);
    t.updateTarget();
    t.renderScene(i*1000/60);
  };
  for(let i=0;i<warmup;i++)frame(i);
  // Re-release the same pile after physical/JIT warm-up so the timed interval
  // actually contains impacts at every rate. No resets during measurement.
  if(kind==='pile')t.groups.forEach((g,i)=>{
    const b=g.body;
    b.position.set(...dropPosition(i));b.quaternion.set(0,0,0,1);
    b.velocity.set(0,0,0);b.angularVelocity.set(0,0,0);
    b.aabbNeedsUpdate=true;b.wakeUp();
  });
  const start=f.inventory(), clock=t.getTickState();
  if(kind==='independent')assert.equal(start.awakeBodies,0);
  if(kind==='mixed')assert(start.dynamicBodies===pieces && start.awakeBodies<=128);
  if(kind==='mechanisms'||kind==='mixed'){assert.equal(start.activeMotors,64);assert.equal(start.constraints,64);}
  if(profile)for(const name of Object.keys(sandbox.frameBudgetTimes))sandbox.frameBudgetTimes[name]=0;
  const wallSamples=[];
  const cpu=process.cpuUsage();
  for(let i=0;i<samples;i++){
    const startTime=performance.now();frame(warmup+i);wallSamples.push(performance.now()-startTime);
  }
  const used=process.cpuUsage(cpu), after=t.getTickState(), end=f.inventory();
  assert.equal(after.physics-clock.physics,samples*hz/60);
  assert.equal(after.droppedSeconds,clock.droppedSeconds);
  assert.equal(end.pieces,pieces);
  const result={scene,hz,processCpuMs:(used.user+used.system)/1000/samples,
    wallMeanMs:wallSamples.reduce((a,b)=>a+b,0)/samples,wallMedianMs:median(wallSamples),
    wallSamples,start,end,steps:after.physics-clock.physics,stateSha256:sha(f.state())};
  if(profile){
    const p=Object.fromEntries(Object.entries(sandbox.frameBudgetTimes).map(([k,v])=>[k,v/samples]));
    result.profileMs={...p,stepOutsideWorld:p.stepPhysics-p['world.step'],
      worldOutsideSolver:p['world.step']-p['world.solver.solve'],solverOutsideNative:p['world.solver.solve']-p.nativeSolver};
  }
  return result;
}
if(args.case){
  process.stdout.write(JSON.stringify(trial(args.case,Number(args.hz),args.mode==='profile')));
} else {
  const scenes=(args.scenes||'independent-1000,independent-2000,mechanisms-500,pile-400').split(',');
  const rates=(args.rates||'60,120,240').split(',').map(Number);
  assert(rates.every(hz=>[60,120,240].includes(hz)));
  const mode=args.mode||'timing';assert(['timing','profile'].includes(mode));
  const output=path.resolve(args.output||path.join(project,'docs/mediciones/frame-budget',mode+'.json'));
  const report={method:'Cannon real, DOM/GPU simulados, sombras desactivadas. CPU de proceso y reloj de pared por fotograma de simulación 1/60 s. Sin espera de pantalla ni tiempo GPU.',
    mode,warmup,samples,repetitions,order:'forward / reverse / forward',node:process.version,
    cpu:os.cpus()[0].model,commit:execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),
    gameSha256:sha(fs.readFileSync(gameFile)),
    gameMatchesHead:fs.readFileSync(gameFile).equals(execFileSync('git',['-C',root,'show','HEAD:assets/js/game.js'],{maxBuffer:8000000})),fixtureSha256:sha(fs.readFileSync(require.resolve('./cpu-audit-fixtures.cjs'))),
    harnessSha256:sha(fs.readFileSync(path.join(root,'tests/game-harness.cjs'))),rows:[],runs:[]};
  const cases=scenes.flatMap(scene=>rates.map(hz=>({scene,hz})));
  const variants=[{root,report,label:'candidate'}];
  if(args.versus){
    const reference=path.resolve(args.versus);
    report.pairedReference={gameSha256:sha(fs.readFileSync(path.join(reference,'assets/js/game.js'))),
      commit:execFileSync('git',['-C',reference,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),
      order:'reference/candidate, candidate/reference, reference/candidate',rows:[],runs:[]};
    variants.unshift({root:reference,report:report.pairedReference,label:'reference'});
  }
  for(let rep=0;rep<repetitions;rep++){
    for(const {scene,hz} of rep%2?[...cases].reverse():cases){
      for(const variant of rep%2?[...variants].reverse():variants){
        const run=JSON.parse(execFileSync(process.execPath,[__filename,'--case='+scene,'--hz='+hz,'--mode='+mode,'--root='+variant.root],{encoding:'utf8'}));
        variant.report.runs.push({repetition:rep+1,...run});
        console.error(variant.label,scene,hz,rep+1,run.processCpuMs.toFixed(2),'ms CPU');
      }
    }
  }
  for(const variant of variants)for(const {scene,hz} of cases){
    const runs=variant.report.runs.filter(r=>r.scene===scene && r.hz===hz);
    assert.equal(new Set(runs.map(r=>r.stateSha256)).size,1,'deterministic final state '+scene+' '+hz);
    const row={scene,hz,cpuMs:median(runs.map(r=>r.processCpuMs)),wallMs:median(runs.map(r=>r.wallMeanMs)),stateSha256:runs[0].stateSha256};
    if(mode==='profile')row.profileMs=Object.fromEntries(Object.keys(runs[0].profileMs).map(k=>[k,median(runs.map(r=>r.profileMs[k]))]));
    variant.report.rows.push(row);
  }
  if(report.pairedReference)for(const [i,row] of report.rows.entries()){
    assert.equal(row.stateSha256,report.pairedReference.rows[i].stateSha256,'changed final state '+row.scene+' '+row.hz);
  }
  if(args.compare){
    const refs=args.compare.split(',').flatMap(file=>JSON.parse(fs.readFileSync(file,'utf8')).rows);
    report.equivalence=report.rows.map(({scene,hz,stateSha256})=>{
      const ref=refs.find(r=>r.scene===scene&&r.hz===hz);
      assert(ref,'missing reference for '+scene+' '+hz);
      return {scene,hz,reference:ref.stateSha256,candidate:stateSha256,identical:ref.stateSha256===stateSha256};
    });
    if(report.equivalence.some(row=>!row.identical))process.exitCode=1;
  }
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');
}
