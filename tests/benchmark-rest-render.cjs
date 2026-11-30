// taskset -c 4 node tests/benchmark-rest-render.cjs --base=../reference --output=/tmp/render.json
// Each A/B member gets a fresh VM and process. Revisions and scenarios alternate.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const setupFixture=require('./assembler-stress-fixture.cjs');
const options=Object.fromEntries(process.argv.slice(2).map(a=>a.slice(2).split('=')));
const root=path.resolve(options.root||path.join(__dirname,'..'));
const hash=source=>createHash('sha256').update(source).digest('hex');
const warmup=120,frames=180,hz=Number(options.hz||60);
assert([60,120,240].includes(hz));

function capture(mode){
 const original=fs.readFileSync(path.join(root,'assets/js/game.js'),'utf8'),at=original.lastIndexOf('})();');
 assert(at>0);
 const probe=`window.drawCount=0;const nativeRender=renderScene;
 renderScene=function(...args){window.drawCount++;return nativeRender(...args);};`;
 const {t,sandbox}=require(path.join(root,'tests/game-harness.cjs'))({gameSource:original.slice(0,at)+probe+original.slice(at)});
 const doc=sandbox.document;doc.body.dataset.booting='false';doc.pointerLockElement=t.canvas;
 t.applyPreferences({physicsHz:hz,disassemblyMode:'instant',quality:'custom',shadows:'soft',style:'clean',fps:60,
  markers:true,markerMotion:true,music:false,guideVoice:false,footsteps:false,joinSounds:false});
 const fixture=setupFixture(t,doc,(type,fields)=>doc.dispatchEvent({type,...fields}));
 fixture.setup();fixture.release();fixture.placeAtRest();
 if(mode==='clear'){t.setSelected(null);t.setMultiSelection([]);}else assert(t.getSelected());
 let index=0;t.setRunning(true);
 function frame(){
  if(mode==='pan')t.setLook({yaw:Math.sin(index*.035)*.8});
  t.frame(index++*(1000/60));
 }
 for(let i=0;i<warmup;i++)frame();
 const ticks=t.getTickState(),draws=sandbox.drawCount,times=[],cpu=process.cpuUsage();
 for(let i=0;i<frames;i++){const start=performance.now();frame();times.push(performance.now()-start);}
 const used=process.cpuUsage(cpu),end=t.getTickState(),activity=fixture.activity();
 assert.equal(end.physics-ticks.physics,frames*hz/60);assert.equal(end.droppedSeconds,ticks.droppedSeconds);
 assert.equal(activity.sleeping,2000);assert.equal(activity.pieces,2000);
 if(mode!=='clear')assert.equal(sandbox.drawCount-draws,frames);
 times.sort((a,b)=>a-b);
 return {gameSha256:hash(original),graphicsSha256:hash(fs.readFileSync(path.join(root,'assets/js/graphics.js'))),
  cannonSha256:hash(fs.readFileSync(path.join(root,'assets/js/cannon.min.js'))),mode,
  rendered:sandbox.drawCount-draws,physicsSteps:end.physics-ticks.physics,sleeping:activity.sleeping,
  cpuMsPerFrame:(used.user+used.system)/1000/frames,p95WallMs:times[Math.ceil(frames*.95)-1]};
}
if(options.case){
 console.log(JSON.stringify(capture(options.case)));
}else{
 assert(options.base,'Pass --base=path/to/reference');
 const roots={base:path.resolve(options.base),candidate:root},modes=['marker','clear','pan'],runs=[];
 for(let repetition=1;repetition<=3;repetition++){
  const scenarios=repetition%2?modes:[...modes].reverse();
  for(const mode of scenarios)for(const label of (repetition+modes.indexOf(mode))%2?['base','candidate']:['candidate','base']){
   const text=execFileSync(process.execPath,[__filename,'--root='+roots[label],'--case='+mode,'--hz='+hz],{encoding:'utf8'});
   runs.push({repetition,label,...JSON.parse(text)});
  }
 }
 const summary={};
 for(const mode of modes){
  const cost=label=>runs.filter(r=>r.mode===mode&&r.label===label).map(r=>r.cpuMsPerFrame).sort((a,b)=>a-b)[1];
  const base=cost('base'),candidate=cost('candidate');
  summary[mode]={baseCpuMsPerFrame:base,candidateCpuMsPerFrame:candidate,speedup:base/candidate};
 }
 const report={node:process.version,cpu:os.cpus()[0].model,warmup,frames,hz,
  method:'Proceso Node, Cannon real, DOM/WebGL simulados sin instancing. La CPU se divide por todos los RAF; cada ventana conserva tres segundos de física a la frecuencia elegida. Medianas de tres pares alternados.',
  fixture:'Seis acopladores de catálogo desarmados por gesto, 1.524 piezas liberadas y 476 cubos adicionales. Reposo controlado con todas las piezas apoyadas y separadas. Sombras suaves, estilo clean. marker mantiene la última selección, clear la deselecciona y pan gira la cámara con la selección animada.',
  fixtureSha256:hash(fs.readFileSync(require.resolve('./assembler-stress-fixture.cjs'))),summary,runs};
 const json=JSON.stringify(report,null,2)+'\n';
 if(options.output)fs.writeFileSync(options.output,json);else process.stdout.write(json);
}
