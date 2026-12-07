'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('./game-harness.cjs');
const diagnostics=require('../assets/js/diagnostics.js');
const controls=require('../assets/js/controls.js');

function bench(){
  const result=game({graphics:false}),{t,sandbox}=result,doc=sandbox.document;
  t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
  doc.body.dataset.booting='false';doc.pointerLockElement=t.canvas;
  return result;
}
function press(t,code,options={}){
  const e={code,preventDefault(){this.defaultPrevented=true;},...options};t.onPhysicalKeyDown(e);return e;
}
function cache(){return {layouts:new WeakMap(),inventory:new WeakMap()};}
function source({t,sandbox}){return {shelves:t.shelves,cables:t.powerCables,groups:t.groups,families:t.families,jobs:t.disassemblyJobs,cargos:t.cargos,world:t.world,bodyTypes:sandbox.CANNON.Body,unit:.09};}
function readings(doc){return Object.fromEntries(doc.getElementById('matter-readings').children.map(row=>[row.dataset.metric,row.children.slice(1).map(n=>Number(n.textContent))]));}
function compound(t,parts){return t.makeGroup(parts.map(([x,y,z,shape='cube'])=>({id:t.allocateUnitId(),p:t.V(x,y,z),q:t.Q(),weight:1,shape})));}

test('F2 reads Cannon points on the owning cells of a merged box and deduplicates equations and pairs',()=>{
  const game=bench(),{t,sandbox}=game,src=source(game),memo=cache();
  const block=compound(t,[[0,.045,0],[0,.135,0]]),single=t.addQubit([.7,.045,0]),upper=t.addQubit([.7,.13,0]);
  t.addQubit([-1,2,1],2,'pyramid');assert.equal(block.body.shapes.length,1);
  for(let i=0;i<4;i++)t.stepPhysics(1/120);
  const m=diagnostics.readMatter(src,memo);
  assert.deepEqual(m.counts.deployed,[5,4]);assert.deepEqual(m.counts.contact,[3,3]);assert.equal(m.pairs,3);assert(m.points>m.pairs);
  assert.equal(m.weight,6);assert.equal(m.shapes.pyramid,1);
  const contacts=t.world.contacts.slice(),first=contacts[0];
  src.world={bodies:t.world.bodies,contacts:[...contacts,first,{...first,enabled:false}]};
  const again=diagnostics.readMatter(src,memo);assert.deepEqual(again.counts,m.counts);assert.equal(again.pairs,3);assert.equal(again.points,m.points+1);
  t.removeGroup(upper);assert.deepEqual(diagnostics.readMatter(src,memo).counts.contact,[2,2]);
  single.body.sleep();block.body.sleep();const dormant=diagnostics.readMatter(src,memo);
  assert.deepEqual(dormant.counts.sleep,[3,3]);assert.equal(single.body.sleepState,sandbox.CANNON.Body.SLEEPING);
});

test('material totals retain stored families and disassembly, and distinguish fixed, sleepy and proxy bodies',()=>{
  const game=bench(),{t,sandbox}=game,src=source(game),B=sandbox.CANNON.Body;
  const base=t.addQubit([0,0,0]),roller=t.addQubit([1,1,0],1,'coupler'),part=t.addQubit([2,1,0],1,'tetra');
  base.body.type=B.KINEMATIC;base.body.sleepState=B.SLEEPING;roller.virtualConveyor={baseGroup:base};part.body.sleepState=B.SLEEPY;
  src.families=[{items:[{groups:[{parts:[{shape:'cube'},{shape:'pyramid'}]}]}]}];
  src.jobs=[{cursor:1,parts:[{shape:'cube'},{shape:'coupler'},{shape:'cube'}]}];src.cargos=[{},{}];
  src.shelves=[{cells:[{items:[{groups:[{parts:[{shape:'cube'},{shape:'tetra'}]}]}]}]}];src.cables=[{materials:[{shape:'cube'}]}];
  const stats=diagnostics.readMatter(src,cache());
  assert.deepEqual(stats.counts.shelf,[2,1]);assert.deepEqual(stats.counts.cable,[1,1]);assert.equal(stats.used,7);
  assert.deepEqual(stats.counts.total,[10,5]);assert.deepEqual(stats.counts.deployed,[3,1]);assert.deepEqual(stats.counts.stored,[2,1]);
  assert.deepEqual(stats.counts.pending,[2,1]);assert.deepEqual(stats.counts.sleepy,[1,0]);assert.deepEqual(stats.counts.fixed,[2,1]);
  assert.deepEqual(stats.counts.sleep,[0,0]);assert.equal(stats.cargos,2);
});

test('F2 and F3 are independent, keep controls and pointer capture, and stop all scene sampling when closed',()=>{
  const {t,sandbox}=bench(),doc=sandbox.document,original=sandbox.QBitsDiagnostics.readMatter;let scans=0;
  sandbox.QBitsDiagnostics.readMatter=(...args)=>{scans++;return original(...args);};
  const time=performance.now();t.resetSimulationClock(time);const g=t.addQubit([0,1,0]);
  press(t,'KeyW');assert(t.keys.has('KeyW'));assert(press(t,'F3').defaultPrevented);t.frame(time+16);assert.equal(scans,0);
  assert(press(t,'F2').defaultPrevented);assert.equal(scans,1);assert.deepEqual(readings(doc).total,[1,1]);
  press(t,'F2',{repeat:true});press(t,'F3',{repeat:true});assert(!doc.getElementById('matter-monitor').hidden&&!doc.getElementById('process-monitor').hidden);
  t.frame(time+100);assert.equal(scans,1);t.frame(time+850);assert.equal(scans,2);assert(g.body.position.y<1);
  assert.equal(doc.pointerLockElement,t.canvas);assert(t.keys.has('KeyW'));assert.equal(t.story.mode,'playing');
  press(t,'F2');t.frame(time+1800);assert.equal(scans,2);assert(doc.getElementById('matter-monitor').hidden);assert(!doc.getElementById('process-monitor').hidden);
  press(t,'F3');t.frame(time+2500);assert.equal(scans,2);assert(doc.getElementById('process-monitor').hidden);
  for(const options of [{ctrlKey:true},{altKey:true},{metaKey:true},{target:{tagName:'INPUT'}},{defaultPrevented:true}])press(t,'F2',options);
  assert(doc.getElementById('matter-monitor').hidden);assert.equal(scans,2);
  const old=controls.defaults();old.keyboard.preset='custom';old.keyboard.bindings.forward='F2';
  assert.equal(controls.sanitize(old).keyboard.bindings.forward,'KeyW');old.keyboard.bindings.right='KeyW';
  assert.equal(controls.sanitize(old).keyboard.bindings.right,'KeyW');assert.equal(controls.sanitize(old).keyboard.bindings.forward,null);
  assert.equal(controls.validKey('F2'),false);assert.equal(controls.validKey('F3'),false);assert.equal(controls.validKey('F4'),true);
});

test('F3 shows actual invocations, a bounded event log, pause, and a fresh measurement after reopening',()=>{
  const {t,sandbox}=bench(),doc=sandbox.document;const time=performance.now();t.resetSimulationClock(time);press(t,'F3');
  for(let i=0;i<12;i++)t.stepSimulation(1/120);
  t.frame(time+650);
  const lines=()=>doc.getElementById('process-calls').textContent;
  assert.match(lines(),/world\.step\s+12\b/);assert.match(lines(),/stepLogic\s+1\b/);assert.match(lines(),/renderScene\s+0\b/);
  const first=doc.getElementById('process-page').textContent;press(t,'F3',{shiftKey:true,repeat:true});assert.equal(doc.getElementById('process-page').textContent,first);
  press(t,'F3',{shiftKey:true});assert.match(doc.getElementById('process-page').textContent,/Entrada/);
  press(t,'F3',{shiftKey:true});press(t,'F3',{shiftKey:true});
  const jolt=sandbox.QBitsPhysics?.active==='jolt';
  assert.match(doc.getElementById('process-page').textContent,jolt?/Contactos de Jolt/:/Contactos de Cannon/);
  const contacts=jolt?['JoltInterface.Step','constraints.sync','contacts.afterStep']:['broadphase.collisionPairs','narrowphase.getContacts','solver.solve'];
  for(const call of contacts)assert.match(lines().split('\n').find(line=>line.startsWith(call)),/\s12$/);
  for(let i=0;i<35;i++){t.dispatchControlAction('forward',true);t.dispatchControlAction('forward',false);}
  Object.assign(t.story,{mode:'pause'});t.frame(time+1300);t.frame(time+2100);
  assert.match(doc.getElementById('process-state').textContent,/pausa/);
  let attempts=0;while(!doc.getElementById('process-page').textContent.includes('Registro de eventos')&&attempts++<15)press(t,'F3',{shiftKey:true});
  const log=doc.getElementById('process-events').textContent;assert.match(log,/dispatchControlAction/);assert(log.split('\n').length<=12);
  press(t,'F3',{shiftKey:true});assert.match(lines(),/world\.step\s+0\b/);
  press(t,'F3');press(t,'F3');assert.match(doc.getElementById('process-period').textContent,/Recogiendo/);assert.doesNotMatch(doc.getElementById('process-events').textContent,/dispatchControlAction/);
});

for(const hz of [60,120,240])test('opening both monitors leaves trajectories and sleeping unchanged at '+hz+' Hz',()=>{
  function run(open){
    const {t,sandbox}=bench();const settled=t.addQubit([0,.045,0]),falling=t.addQubit([.5,1,0]);settled.body.sleep();falling.body.velocity.x=.45;
    const before=t.world.bodies.length;if(open){press(t,'F2');press(t,'F3');}
    for(let n=0;n<hz;n++)t.stepSimulation(1/hz);
    assert.equal(t.world.bodies.length,before);assert.equal(settled.body.sleepState,sandbox.CANNON.Body.SLEEPING);
    return [Array.from(falling.body.position.toArray()),Array.from(falling.body.velocity.toArray()),falling.body.sleepState,t.getTickState().physics,t.getTickState().logic];
  }
  assert.deepEqual(run(true),run(false));
});

test('F3 reports actual frame intervals independently of physics ticks and resets after visibility changes',()=>{
  const {t,sandbox}=bench(),doc=sandbox.document,base=performance.now(),label=doc.getElementById('process-cadence');
  press(t,'F3');
  for(let n=0;n<40;n++)t.frame(base+n*1000/60);
  assert.match(label.textContent,/60\.0 Hz · p95 16\.7 ms/);
  doc.dispatchEvent({type:'visibilitychange'});
  for(let n=0;n<40;n++)t.frame(base+5000+n*1000/30);
  assert.match(label.textContent,/30\.0 Hz · p95 33\.3 ms/);
  press(t,'F3');press(t,'F3');assert.match(label.textContent,/Midiendo/);
});
