'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const rules=require('../assets/js/mineral-farm.js');
const workshop=require('../assets/js/mission-workshop.js');
const {mission,acknowledge,place,firstMineralTrade}=require('./automation-mission-fixture.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));

function planted(){
 const g=mission();acknowledge(g);place(g,'workshop',-2,0,-1);acknowledge(g);
 assert.ok(g.t.missionRequestMaterial());assert.ok(g.t.farmDesignate(g.t.V(0,0,-1.55)));return g;
}
function advance(g,done,limit=75){
 for(let i=0;i<limit*60&&!done();i++){
  if(g.t.navigationJobs.size)g.navigationUntilIdle();
  g.t.stepSimulation(1/60);
 }
 assert.ok(done(),'the real farm must reach its next state');
}
test('five workers, four inward-facing stations and a protected, physical five-cube eruption',()=>{
 const g=planted(),{t}=g,f=t.getFarm();
 assert.equal(t.groups.length,6);assert.equal(f.crew.length,4);
 assert.ok(!f.crew.includes(t.getMission().guideId));
 const before=t.world.bodies.length;advance(g,()=>f.phase==='charging');
 const slots=t.getFarmFormation();
 assert.equal(slots.length,4);
 for(let i=0;i<4;i++){
  const s=slots[i],d=rules.directions[i],p=s.g.body.position,facing=s.g.body.quaternion.vmult(t.V(0,0,1));
  assert.ok(t.farmLocked(s.g));assert.ok(Math.abs(p.x-f.x-d[0]*rules.radius)<.005);
  assert.ok(Math.abs(p.z-f.z-d[1]*rules.radius)<.005);
  assert.ok(facing.x*(-d[0])+facing.z*(-d[1])>.99);
 }
 assert.equal(t.world.bodies.length,before,'the field and its particles add no physics bodies');
 assert.equal(t.farmChooseOrder('ramp'),false,'the first guided sale introduces manual exchange');
 advance(g,()=>f.phase==='harvest');
 assert.equal(t.cargos.length,5);assert.equal(t.world.bodies.length,before+5);
 assert.equal(new Set(t.cargos.map(c=>c.id)).size,5);
 assert.deepEqual(Array.from(t.cargos,c=>c.mineral),Array.from(f.rolls));
 for(let i=0;i<5;i++){
  const c=t.cargos[i],p=c.body.position;
  assert.equal(c.color,rules.ores[c.mineral].color);assert.equal(t.farmPick(c),false);
  assert.equal(t.farmDeposit(c),false);
  if(i===4)assert.ok(Math.hypot(p.x-f.x,p.z-f.z)<.01);
  else{const [x,z]=rules.directions[i];assert.ok((p.x-f.x)*x+(p.z-f.z)*z>.25);}
 }
});
test('an interrupted charge resumes with the same five results; a full room never emits a partial harvest',()=>{
 const g=planted(),{t}=g;
 advance(g,()=>t.getFarm().time>=3);
 const snapshot=plain(t.missionSnapshot()),time=t.getFarm().time,draw=plain(t.getFarm().rolls);
 assert.ok(t.missionRestoreSnapshot(snapshot,{}));assert.equal(t.getFarm().time,time);
 assert.deepEqual(plain(t.getFarm().rolls),draw);
 const max=t.room.cargoLimit;t.room.cargoLimit=4;
 advance(g,()=>t.getFarm().phase==='waiting');assert.equal(t.cargos.length,0);assert.equal(t.getFarm().round,0);
 t.room.cargoLimit=max;advance(g,()=>t.getFarm().phase==='harvest');
 assert.equal(t.cargos.length,5);assert.equal(t.getFarm().round,1);
 const invalid=plain(t.missionSnapshot());invalid.world.mineralFarm.sold.diamond=1;
 assert.throws(()=>t.missionRestoreSnapshot(invalid,{}));assert.equal(t.cargos.length,5);
 const valid=plain(t.missionSnapshot());assert.ok(t.missionRestoreSnapshot(valid,{}));
 assert.deepEqual(Array.from(t.cargos,c=>c.mineral),draw);
});
test('the first sale enables direct hauling, rolling into the ramp and repeating the invocation',()=>{
 const g=mission(),{t}=g;acknowledge(g);place(g,'workshop',-2,0,-1);acknowledge(g);
 const reward=firstMineralTrade(g),f=t.getFarm();
 assert.equal(t.getMission().shopStock.length,280+reward);assert.ok(t.farmChooseOrder('ramp'));
 advance(g,()=>{const w=t.getFarmWork();return w?.stage==='push'&&w.leg&&Math.abs(w.cargo.body.quaternion.x)+Math.abs(w.cargo.body.quaternion.z)>.15&&w.cargo.body.position.y>.048;});
 const mid=plain(t.missionSnapshot());assert.ok(t.missionRestoreSnapshot(mid,{}));
 assert.equal(t.getFarm().order,'ramp');assert.equal(t.getFarm().round,f.round);
 advance(g,()=>Object.values(t.getFarm().sold).reduce((a,b)=>a+b,0)>1,130);
 assert.ok(t.getFarm().round>=2);
 const expected=rules.kinds.reduce((n,k)=>n+t.getFarm().sold[k]*rules.ores[k].reward,0);
 assert.equal(t.getMission().shopStock.filter(p=>p.mood.automation.grant==='mineral').length,expected);
});
test('each tray consumes exactly four matching units and credits only its published Q-bit reward',()=>{
 const g=planted(),{t}=g;advance(g,()=>t.getFarm().phase==='harvest');
 const f=t.getFarm(),rewards={copper:1,silver:5,gold:15,ruby:25,emerald:35,diamond:50};
 // Represent six previously harvested batches so all prices can be checked in one transaction fixture.
 f.round+=6;for(const k of rules.kinds)f.bins[k]=3;
 for(const k of rules.kinds)assert.equal(t.farmSell(k),false);
 let total=280;
 for(const [kind,amount]of Object.entries(rewards)){
  f.bins[kind]++;assert.ok(t.farmSell(kind));assert.equal(f.bins[kind],0);assert.equal(f.sold[kind],1);
  total+=amount;assert.equal(t.getMission().shopStock.length,total);assert.equal(t.farmSell(kind),false);
 }
 assert.equal(new Set(t.getMission().shopStock.map(p=>p.id)).size,total);
 assert.equal(f.available,0);assert.ok(t.missionSave().ok);
});
test('ordinary draws are independent, guided draws contain a quartet, and the edge roll lifts each face',()=>{
 const seq=[.01,.18,.35,.52,.69],random=()=>seq.shift();
 assert.deepEqual(rules.harvest(false,random),['copper','silver','gold','ruby','emerald']);
 assert.deepEqual(rules.harvest(true,()=>.99),Array(5).fill('diamond'));
 assert.ok(rules.kinds.filter(k=>rules.ores[k].glass).length===3);
 const first=rules.roll(0,1),half=rules.roll(.5,1),one=rules.roll(1,1);
 assert.equal(first.height,.5);assert.ok(half.height>.7);assert.equal(one.height,.5);
 assert.equal(one.angle,Math.PI/2);assert.ok(Math.abs(half.along-.5)<1e-9);
 assert.equal(rules.phases(4).inner,0);assert.equal(rules.phases(5).field,0);assert.equal(rules.phases(8).flash,1);
});
test('only a whole earned store cube may be formed into a missing mechanism component of equal weight',()=>{
 const record={groups:[{parts:[{key:0,shape:'coupler',weight:1},{key:1,shape:'pyramid',weight:1}]}]};
 const earned=id=>({id,shape:'cube',weight:1,available:true,formToOrder:true,mood:{automation:{grant:'mineral'}}});
 const parts=[earned(14),earned(15)],plan=workshop.plan(record,parts);
 assert.ok(plan.ok);assert.deepEqual(plan.ids,[14,15]);assert.ok(workshop.validatePlan(plan,record,parts).ok);
 for(const change of [{formToOrder:false},{weight:.5},{mood:{}}]){
  const invalid=[{...parts[0],...change},parts[1]];assert.equal(workshop.plan(record,invalid).ok,false);
 }
});
test('an earlier mission without workers or a stored shop migrates to exactly five usable Q-bits once',()=>{
 const g=mission(),{t}=g,s=plain(t.missionSnapshot());
 delete s.state.shopStock;
 s.world.groups=s.world.groups.filter(group=>group.parts.some(p=>p.id===s.state.guideId));
 assert.ok(t.missionRestoreSnapshot(s,{}));assert.equal(t.groups.length,6);
 const ids=t.groups.map(group=>group.parts[0].id).sort((a,b)=>a-b);
 assert.ok(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));
 assert.deepEqual(t.groups.map(group=>group.parts[0].id).sort((a,b)=>a-b),ids);
});
test('Puzle 01 can work the farm and withdraw earned companions while keeping the three portal loads distinct',()=>{
 const g=require('./game-harness.cjs')({graphics:false}),{t,sandbox}=g;
 Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;
 t.startPuzzle();assert.equal(t.groups.length,5);
 const portals=Array.from(t.cargos,c=>c.id);
 assert.ok(t.farmBegin());assert.ok(t.farmDesignate(t.V(-1,0,-t.room.length/2+5)));
 t.getFarm().rolls=['silver','silver','silver','silver','ruby'];
 assert.ok(t.farmChooseOrder('ramp'));
 advance(g,()=>t.getFarm().sold.silver===1,120);assert.equal(t.getFarm().available,5);
 assert.ok(t.farmWithdraw());assert.equal(t.getFarm().available,4);assert.equal(t.groups.length,6);
 assert.equal(t.puzzle.stage,0);assert.ok(portals.every(id=>t.cargos.some(c=>c.id===id)));
 t.leavePuzzle();assert.equal(t.getFarm(),null);
});
