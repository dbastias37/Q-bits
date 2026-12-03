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
  assert.equal(s.station,i);assert.ok(t.farmLocked(s.g));assert.ok(Math.abs(p.x-f.x-d[0]*rules.radius)<.005);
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
  assert.equal(c.color,rules.ores[c.mineral].color);assert.ok(t.farmPick(c));assert.ok(t.farmDrop());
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
test('the first sale enables direct hauling, rolling into the ramp and condensing the next crop',()=>{
 const g=mission(),{t}=g;acknowledge(g);place(g,'workshop',-2,0,-1);acknowledge(g);
 const reward=firstMineralTrade(g),f=t.getFarm();
 assert.equal(t.getMission().shopStock.length,280+reward);assert.ok(t.farmChooseOrder('ramp'));
 advance(g,()=>{const w=t.getFarmWork();return w?.stage==='push'&&w.leg&&Math.abs(w.cargo.body.quaternion.x)+Math.abs(w.cargo.body.quaternion.z)>.15&&w.cargo.body.position.y>.048;});
 const mid=plain(t.missionSnapshot());assert.ok(t.missionRestoreSnapshot(mid,{}));
 assert.equal(t.getFarm().order,'ramp');assert.equal(t.getFarm().round,f.round);
 // Use a known second vein to exercise autonomous matching and credit.
 advance(g,()=>{
  const farm=t.getFarm();
  if(farm.round===1&&(farm.phase==='forming'||farm.phase==='charging'))farm.rolls.fill('silver');
  return Object.values(farm.sold).reduce((a,b)=>a+b,0)>1;
 },3*(rules.duration+40));
 assert.ok(t.getFarm().round>=2);
 const expected=rules.kinds.reduce((n,k)=>n+t.getFarm().sold[k]*rules.ores[k].reward,0);
 assert.equal(t.getMission().shopStock.filter(p=>p.mood.automation.grant==='mineral').length,expected);
});
function cropForTray(rolls){
 const game=planted(),{t}=game;
 t.getFarm().rolls=rolls.slice();
 advance(game,()=>t.getFarm().phase==='harvest');
 return game;
}
function deposit(t,c){
 c.body.position.copy(t.farmTrayPoint());
 return t.farmDeposit(c);
}
test('one transporter can leave all five ores at the edge before the player takes any',()=>{
 const game=cropForTray(['silver','silver','silver','silver','copper']),{t}=game,f=t.getFarm();
 assert.ok(t.farmChooseOrder('edge'));
 advance(game,()=>!t.getFarmWork()&&t.cargos.every(c=>Math.hypot(c.body.position.x-f.x,c.body.position.z-f.z)>.64),45);
 assert.equal(t.cargos.length,5);assert.deepEqual(Array.from(f.tray.slots),[null,null,null,null]);
});
test('all six rewards require four occupied matching sockets and one completed dissolve',()=>{
 const prices={copper:1,silver:5,gold:15,ruby:25,emerald:35,diamond:50};
 for(const [kind,amount]of Object.entries(prices)){
  const game=cropForTray(Array(5).fill(kind)),{t}=game,f=t.getFarm(),cargo=[...t.cargos];
  for(const c of cargo.slice(0,3))assert.ok(deposit(t,c));
  assert.equal(t.farmSell(kind),false);assert.equal(t.getMission().shopStock.length,0);
  assert.ok(deposit(t,cargo[3]));assert.equal(f.tray.phase,'match');
  assert.equal(deposit(t,cargo[4]),false);assert.equal(t.farmSell(kind),false);
  assert.deepEqual(Array.from(f.tray.slots),Array(4).fill(kind));
  advance(game,()=>f.tray.time>=2.5,3);assert.equal(f.sold[kind],0);
  advance(game,()=>f.sold[kind]===1,1);
  assert.equal(f.tray.phase,'issue');assert.equal(t.getMission().shopStock.length,280+amount);
  assert.equal(t.getMission().shopStock.filter(p=>p.mood.automation.grant==='mineral').length,amount);
  assert.equal(new Set(t.getMission().shopStock.map(p=>p.id)).size,280+amount);
  assert.equal(t.farmSell(kind),false);assert.ok(t.cargos.includes(cargo[4]));assert.ok(t.missionSave().ok);
 }
});
test('a minority delivered first dissolves in its own slot, the three stay lit and save/resume never double pays',()=>{
 const game=cropForTray(['copper','ruby','ruby','ruby','ruby']),{t}=game;
 const cargo=[...t.cargos];for(const c of cargo.slice(0,4))assert.ok(deposit(t,c));
 let f=t.getFarm();assert.equal(f.tray.phase,'reject');assert.equal(f.tray.kind,'ruby');
 for(let i=0;i<55;i++)t.advanceSimulation(1/60);
 assert.ok(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));f=t.getFarm();
 assert.equal(f.tray.phase,'reject');
 const pausedAt=f.tray.time;t.story.mode='pause';t.advanceSimulation(15);t.story.mode='playing';
 assert.equal(f.tray.time,pausedAt);
 advance(game,()=>f.tray.phase==='loading',2);
 assert.deepEqual(Array.from(f.tray.slots),[null,'ruby','ruby','ruby']);assert.equal(f.rejected,1);
 assert.equal(f.sold.ruby,0);assert.equal(t.getMission().shopStock.length,0);assert.equal(t.cargos.length,1);
 assert.ok(deposit(t,t.cargos[0]));advance(game,()=>f.tray.time>=1.8,2);
 assert.ok(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));f=t.getFarm();assert.equal(f.tray.phase,'match');
 advance(game,()=>f.tray.phase==='issue',2);assert.equal(f.sold.ruby,1);
 const ids=Array.from(t.getMission().shopStock,p=>p.id);assert.equal(ids.length,305);
 assert.ok(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));f=t.getFarm();
 advance(game,()=>f.tray.phase==='loading',10);
 assert.equal(f.sold.ruby,1);assert.deepEqual(Array.from(t.getMission().shopStock,p=>p.id),ids);
});
test('ties retain the earliest tied socket and a legacy bin is never silently discarded on load',()=>{
 for(const [ores,winner]of [[['ruby','gold','gold','ruby'],'ruby'],[['copper','silver','ruby','gold'],'copper'],[['ruby','emerald','silver','silver'],'silver']]){
  const tray=rules.newTray();for(const k of ores)assert.ok(rules.dock(tray,k));
  assert.equal(tray.phase,'reject');assert.equal(tray.kind,winner);assert.equal(rules.dock(tray,winner),false);
 }
 const game=planted(),{t}=game,save=plain(t.missionSnapshot()),old=save.world.mineralFarm;
 old.version=2;old.round=2;old.bins.silver=7;old.bins.ruby=2;delete old.tray;delete old.rejected;delete old.lastSale;
 assert.ok(t.missionRestoreSnapshot(save,{}));const f=t.getFarm();
 assert.deepEqual(Array.from(f.tray.slots),Array(4).fill('silver'));assert.equal(f.bins.silver,3);
 advance(game,()=>f.tray.phase==='loading',8);
 assert.deepEqual(Array.from(f.tray.slots),['silver','silver','silver',null]);assert.equal(f.bins.ruby,2);assert.equal(f.rejected,0);
 const broken=plain(t.missionSnapshot());broken.world.mineralFarm.tray.phase='issue';
 assert.throws(()=>t.missionRestoreSnapshot(broken,{}));assert.equal(t.getFarm().sold.silver,1);
});
test('a full shop holds the four intact and resumes the same payment once space is available',()=>{
 const game=cropForTray(Array(5).fill('diamond')),{t}=game,f=t.getFarm();
 const original=t.room.partLimit;t.room.partLimit=299;
 for(const c of [...t.cargos].slice(0,4))assert.ok(deposit(t,c));
 for(let i=0;i<65;i++)t.advanceSimulation(.1);
 assert.equal(f.tray.time,rules.trayTiming.matchHold);assert.equal(f.sold.diamond,0);
 assert.deepEqual(Array.from(f.tray.slots),Array(4).fill('diamond'));
 t.room.partLimit=original;advance(game,()=>f.tray.phase==='issue',3);
 assert.equal(f.sold.diamond,1);assert.equal(t.getMission().shopStock.length,330);
});
test('ordinary draws are independent, guided draws contain a quartet, and the edge roll lifts each face',()=>{
 const seq=[.01,.18,.35,.52,.69],random=()=>seq.shift();
 assert.deepEqual(rules.harvest(false,random),['copper','silver','gold','ruby','emerald']);
 assert.deepEqual(rules.harvest(true,()=>.99),Array(5).fill('diamond'));
 assert.ok(rules.kinds.filter(k=>rules.ores[k].glass).length===3);
 const first=rules.roll(0,1),half=rules.roll(.5,1),one=rules.roll(1,1);
 assert.equal(first.height,.5);assert.ok(half.height>.7);assert.equal(one.height,.5);
 assert.equal(one.angle,Math.PI/2);assert.ok(Math.abs(half.along-.5)<1e-9);
});
test('the perimeter closes, the bed fills, then a spinning seed grows into the central ore',()=>{
 const stages=[['perimeter',0,10],['fill',10,27],['spark',35,36.5],['facets',43,56],['oreColor',51,58],['collapse',52,60]];
 for(const [stage,start,end] of stages){
  assert.equal(rules.phases(start)[stage],0);
  assert.ok(Math.abs(rules.phases((start+end)/2)[stage]-.5)<1e-10);
  assert.equal(rules.phases(end)[stage],1);
 }
 assert.equal(rules.phases(27).field,0,'the fully blue floor can be seen before the torus rises');
 assert.ok(rules.phases(32).field>0 && rules.phases(32).spark===0);
 const seed=rules.phases(36),crystal=rules.phases(60);
 assert.ok(seed.diameter<.08 && seed.facets===0);
 for(let t=36;t<59;t++)assert.ok(rules.phases(t+1).diameter>rules.phases(t).diameter);
 for(let t=52;t<60;t++)assert.ok(rules.phases(t+1).field<rules.phases(t).field);
 assert.equal(crystal.field,0);assert.equal(crystal.orbitRadius,0);assert.equal(crystal.diameter,1);
 assert.equal(crystal.facets,1);assert.equal(crystal.oreColor,1);
 assert.ok(Math.abs(crystal.height-.17)<1e-9 && Number.isInteger(crystal.spinTurns));
 assert.deepEqual(rules.phases(90),crystal,'a harvest waiting for space holds its finished crystal');
});
test('the working bed assigns a quarter to each station and the growing mesh has flat and bevelled faces',()=>{
 const meshes=rules.geometry();
 assert.deepEqual(Object.keys(meshes).sort(),['bed','grain','torus']);
 const {bed,grain}=meshes,counts=[0,0,0,0];
 for(let i=0;i<bed.length;i+=18){
  const station=bed[i+4],d=rules.directions[station];counts[station]++;
  assert.equal(bed[i],0);assert.equal(bed[i+2],0);
  assert.equal(bed[i+10],station);assert.equal(bed[i+16],station);
  assert.ok(bed[i+12]*d[0]+bed[i+14]*d[1]>.706,'sector is centred on the correct worker');
  assert.ok(bed[i+8]*bed[i+12]-bed[i+6]*bed[i+14]>0,'bed faces up');
 }
 assert.ok(counts[0]>0 && counts.every(n=>n===counts[0]));
 let flat=0,bevel=0;
 for(let i=0;i<grain.length;i+=6){
  const p=grain.subarray(i,i+3),n=grain.subarray(i+3,i+6);
  assert.ok(p.every(x=>Math.abs(x)<=.5) && Math.abs(Math.hypot(...n)-1)<1e-6);
  if(n.some(x=>Math.abs(x)===1))flat++;else bevel++;
 }
 assert.ok(flat>0 && bevel>0);
});
test('the hollow torus rolls outward every two seconds while its nucleus orbits slowly and spins quickly',()=>{
 const {majorRadius:R,tubeRadius:r,halfHeight:h}=rules.torus;
 assert.ok(R>r && (R-r)/(R+r)<.16 && h>r,'the field has a narrow open throat and rounded sides');
 const mesh=rules.geometry().torus,seams=new Set();
 for(let i=0;i<mesh.length;i+=6){
  const u=mesh[i+2],v=mesh[i+5],tau=2*Math.PI;
  assert.ok(Math.abs(mesh[i]-Math.cos(tau*u))<1e-5 && Math.abs(mesh[i+1]-Math.sin(tau*u))<1e-5);
  assert.ok(Math.abs(mesh[i+3]-Math.cos(tau*v))<1e-5 && Math.abs(mesh[i+4]-Math.sin(tau*v))<1e-5);
  if((u===0||u===1)&&(v===0||v===1))seams.add(u+','+v);
 }
 assert.equal(seams.size,4,'both seams meet physically and retain both sides of the UV grid');
 assert.equal(rules.phases(28).turns,0);
 for(const second of [35,43,49,58]){
  const a=rules.phases(second),b=rules.phases(second+1);
  assert.equal(b.turns-a.turns,.5);
  assert.ok(Math.abs((b.orbitTurns-a.orbitTurns)-1/14)<1e-9);
  assert.ok(Math.abs((b.spinTurns-a.spinTurns)-1.2)<1e-9);
 }
 const normal=rules.phases(54),quiet=rules.phases(54,true);
 for(const prop of ['turns','orbitTurns','spinTurns','flow'])assert.ok(Math.abs(quiet[prop]-.2*normal[prop])<1e-9);
 for(const prop of ['perimeter','fill','spark','field','facets','oreColor','diameter','collapse'])assert.equal(quiet[prop],normal[prop]);
});
test('the first crop keeps the player in control and the close view opens only on request',()=>{
 const g=planted(),{t,sandbox}=g,f=t.getFarm();
 advance(g,()=>f.phase==='charging');
 for(let i=0;i<30;i++)t.advanceSimulation(.1);
 assert.equal(t.farmCameraView(),null);
 function choose(label){
  assert.ok(t.farmMenu());
  const button=sandbox.document.querySelector('#command-actions').children.find(b=>b.textContent===label);
  assert.ok(button&&!button.disabled,label);button.click();
 }
 choose('Llevar al borde · recogida manual');
 assert.equal(f.order,'edge');assert.equal(t.farmCameraView(),null);
 choose('Ver condensación de cerca');assert.ok(t.farmCameraView());
 choose('Volver a mi vista');assert.equal(t.farmCameraView(),null);
 assert.equal(f.phase,'charging');assert.equal(f.round,0);
});
for(const hz of [60,120,240])test('five ores arrive after a full minute of active charge at '+hz+' Hz',()=>{
 const g=planted(),{t,sandbox}=g;
 t.applyPreferences({physicsHz:hz});
 advance(g,()=>t.getFarm().phase==='charging');
 sandbox.document.hidden=true;
 for(let i=0;i<4*hz;i++)t.advanceSimulation(1/hz);
 assert.equal(t.getFarm().time,0);
 sandbox.document.hidden=false;
 for(let i=1;i<60*hz;i++)t.advanceSimulation(1/hz);
 assert.equal(t.getFarm().round,0);assert.equal(t.cargos.length,0);
 assert.equal(t.getMentor().view().dialogue,null,'an idle hint must not interrupt a working farm');
 assert.ok(Math.abs(t.getFarm().time-(60-1/hz))<1e-7);
 t.advanceSimulation(1/hz);
 assert.equal(t.getFarm().round,1);assert.equal(t.cargos.length,5);
});
test('a ten-FPS display still harvests in one active minute and respects pause and the fixed physics budget',()=>{
 const g=planted(),{t,sandbox}=g,f=t.getFarm();
 t.applyPreferences({physicsHz:60});
 t.advanceSimulation(2);
 assert.equal(f.time,0,'a slow frame cannot charge a crew that is still walking');
 advance(g,()=>f.phase==='charging');
 const before=t.world.stepnumber;
 for(let i=0;i<300;i++)t.advanceSimulation(.1);
 assert.ok(Math.abs(f.time-30)<1e-7);
 t.story.mode='pause';t.advanceSimulation(90);t.story.mode='playing';
 sandbox.document.hidden=true;t.advanceSimulation(90);sandbox.document.hidden=false;
 assert.ok(Math.abs(f.time-30)<1e-7);
 for(let i=0;i<299;i++)t.advanceSimulation(.1);
 assert.ok(Math.abs(f.time-59.9)<1e-7);assert.equal(t.cargos.length,0);
 t.advanceSimulation(.1);
 assert.equal(t.world.stepnumber-before,1800,'each slow frame still gives Cannon only three fixed steps');
 assert.equal(f.round,1);assert.equal(t.cargos.length,5);
});
test('a saved eight-second cycle keeps its fraction and draw, and a ready crop still releases only once',()=>{
 const g=planted(),{t}=g;
 advance(g,()=>t.getFarm().phase==='charging');
 const s=plain(t.missionSnapshot()),f=s.world.mineralFarm;
 f.version=1;f.time=4;
 assert.ok(t.missionRestoreSnapshot(s,{}));assert.equal(t.getFarm().time,30);
 assert.deepEqual(plain(t.getFarm().rolls),f.rolls);
 const modern=plain(t.missionSnapshot());
 assert.equal(modern.world.mineralFarm.version,rules.version);
 assert.ok(t.missionRestoreSnapshot(modern,{}));assert.equal(t.getFarm().time,30);
 f.time=8.1;assert.throws(()=>t.missionRestoreSnapshot(s,{}));
 f.time=8;f.phase='waiting';assert.ok(t.missionRestoreSnapshot(s,{}));
 assert.equal(t.getFarm().time,60);advance(g,()=>t.getFarm().phase==='harvest',1);
 for(let i=0;i<60;i++)t.stepSimulation(1/60);
 assert.equal(t.getFarm().round,1);assert.equal(t.cargos.length,5);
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
 assert.equal(t.groups.length,5);advance(g,()=>t.groups.length===6,2);
 assert.equal(t.getFarm().available,4);assert.equal(t.farmWithdraw(),false);
 const atOutlet=t.groups.at(-1);for(let i=0;i<50;i++)t.stepSimulation(1/60);
 assert.equal(t.groups.length,6,'the occupied outlet holds the remaining four');
 atOutlet.body.position.z+=.4;atOutlet.body.aabbNeedsUpdate=true;
 advance(g,()=>t.groups.length===7,2);assert.equal(t.getFarm().available,3);
 assert.equal(t.puzzle.stage,0);assert.ok(portals.every(id=>t.cargos.some(c=>c.id===id)));
 t.leavePuzzle();assert.equal(t.getFarm(),null);
});

function mineralLab(){
 const game=require('./game-harness.cjs')({graphics:false}),{t,sandbox}=game;
 t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,mode:'playing',scene:'lab',phase:'idle'});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;
 t.canvas.requestPointerLock=()=>{sandbox.document.pointerLockElement=t.canvas;sandbox.document.dispatchEvent({type:'pointerlockchange'});};
 t.missionInitUI();return game;
}
function reserveZone(game,p,length,turn=false){
 const {t,sandbox}=game;
 sandbox.document.getElementById('farm-zone-width').value='2.15';
 sandbox.document.getElementById('farm-zone-length').value=String(length);
 assert.ok(t.farmBeginZone());
 if(turn)t.handleKey({code:'KeyQ',shiftKey:true,preventDefault(){}});
 assert.ok(t.farmDesignate(p));
}
test('a rotated empty reservation persists, blocks building, and fits four independent crews sharing one intake',()=>{
 const game=mineralLab(),{t}=game,p=t.V(-3,0,1);
 reserveZone(game,p,6.4,true);
 const zone=plain(t.getFarmZone());assert.equal(zone.turns,1);
 const saved=plain(t.saveLab());assert.ok(rules.valid(null,saved));assert.deepEqual(saved.mineralZone,zone);
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(saved);t.enterLab(false);
 assert.deepEqual(plain(t.getFarmZone()),zone);assert.equal(t.getFarm(),null);
 const normal=t.V(0,1,0);
 assert.ok(t.beginCreationPlacement('cube'));assert.equal(t.updateCreationPlacement({point:t.V(-1,0,.3),normal}),false);
 assert.ok(t.updateCreationPlacement({point:t.V(-1,0,3),normal}));
 const cap=t.room.cargoLimit;t.room.cargoLimit=32;
 for(let i=0;i<4;i++){
  const center=rules.transform(zone,0,i*rules.stationPitch);
  for(const [x,z] of rules.directions.slice(0,4))t.addQubit([center.x+x*rules.radius,.045,center.z+z*rules.radius]);
 }
 t.addQubit([-3,.045,2.5]);
 for(let i=0;i<4;i++){
  assert.ok(t.farmBeginStation());if(i===2)t.handleKey({code:'KeyE',shiftKey:true,preventDefault(){}});
  assert.ok(t.farmDesignate(p));const bed=t.farmBeds()[i];
  assert.equal(bed.turns,i===2?0:1);
  bed.rolls.fill('copper');assert.ok(t.farmChooseOrder('ramp',bed));
 }
 assert.ok(t.farmBeginStation());assert.equal(t.farmDesignate(p),false,'a fifth floor station cannot fit in the reserved zone');
 assert.equal(new Set(t.farmBeds().flatMap(b=>b.crew)).size,16);
 assert.ok(t.farmUpgrade());assert.ok(t.farmUpgrade());assert.equal(t.farmUpgrade(),false);
 advance(game,()=>t.farmBeds().every(f=>f.phase==='charging'),15);
 advance(game,()=>t.farmBeds().every(f=>f.round===1),65);
 assert.equal(t.cargos.length,20);
 const harvests=plain(t.saveLab());assert.ok(rules.valid(harvests.mineralFarm,harvests));
 const served=new Set();let active=0;
 advance(game,()=>{
  const work=t.getFarmWork();
  if(work&&work.stage==='dock'){
   active++;served.add(work.cargo.farmBed);
   const worker=work.worker.body.position,local=rules.transform({x:0,z:0,turns:3},worker.x-zone.x,worker.z-zone.z);
   assert.ok(local.x<.94,'the worker stays in front of the sockets');
  }
  return served.size===4&&t.getFarm().sold.copper>=2;
 },160);
 assert.ok(active>0);assert.equal(t.getFarm().tray.slots.length,8);
 t.room.cargoLimit=cap;
});
test('six and eight sockets pay only a quartet, retain other minerals through reload, and reject one competing ore when full',()=>{
 for(const size of [6,8]){
  const g=cropForTray(['ruby','gold','ruby','ruby','ruby']),{t}=g,f=t.getFarm();
  while(f.tray.slots.length<size)assert.ok(t.farmUpgrade());
  for(const c of [...t.cargos])assert.ok(deposit(t,c));
  assert.equal(f.tray.phase,'match');assert.deepEqual(Array.from(rules.affectedSlots(f.tray)),[0,2,3,4]);
  advance(g,()=>f.tray.phase==='issue',4);const save=plain(t.missionSnapshot());
  assert.ok(t.missionRestoreSnapshot(save,{}));const loaded=t.getFarm();assert.equal(loaded.sold.ruby,1);
  advance(g,()=>loaded.tray.phase==='loading',10);assert.equal(loaded.tray.slots[1],'gold');assert.equal(loaded.tray.slots.length,size);
  const tray=rules.newTray(size);
  for(const k of ['gold','copper','ruby','gold','ruby','silver','emerald','gold'].slice(0,size))assert.ok(rules.dock(tray,k));
  assert.equal(tray.phase,'reject');assert.deepEqual(rules.affectedSlots(tray),[1]);
 }
});
test('loose mineral selection, shelf contents and blocked batch withdrawal preserve identity across a bank save',()=>{
 const g=mineralLab(),{t}=g,p=t.V(0,0,-2);
 for(const [x,z]of rules.directions)t.addQubit([p.x+x*rules.radius,.045,p.z+z*rules.radius]);
 assert.ok(t.farmBegin());assert.ok(t.farmDesignate(p));const farm=t.getFarm();farm.rolls=['ruby','emerald','gold','ruby','silver'];
 advance(g,()=>farm.phase==='harvest');
 const shelf=t.createShelf({p:t.V(0,.4,-13.996),q:t.Q(),wall:'north'});assert.ok(shelf);
 const ore=t.cargos.slice(0,3);for(const [i,c]of ore.entries()){c.body.position.set(1+i*.18,.05,1);assert.ok(t.farmSelectOre(c));}
 assert.ok(t.storeShelfSelection(shelf));assert.equal(t.cargos.length,2);
 const saved=plain(t.saveLab());assert.ok(rules.valid(saved.mineralFarm,saved));
 const invalid=plain(saved);invalid.shelves[0].cells[0].minerals[0].id=invalid.cargos[0].id;assert.equal(rules.valid(invalid.mineralFarm,invalid),false);
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(saved);t.enterLab(false);
 const cell=t.shelves[0].cells[0],records=plain(cell.minerals);
 assert.deepEqual(records.map(o=>o.id),Array.from(ore,c=>c.id));
 t.room.cargoLimit=4;assert.equal(t.withdrawShelf(t.shelves[0],0,3),false);assert.deepEqual(plain(cell.minerals),records);
 t.room.cargoLimit=12;assert.ok(t.withdrawShelf(t.shelves[0],0,3));assert.equal(cell.minerals.length,0);
 for(const o of records){const c=t.cargos.find(c=>c.id===o.id);assert.equal(c.mineral,o.kind);assert.equal(c.farmBed,o.bed);}
});

test('the hand cannot sweep a loose crystal through an occupied socket',()=>{
 const g=cropForTray(Array(5).fill('emerald')),{t}=g,f=t.getFarm();
 assert.ok(deposit(t,t.cargos[0]));
 const c=t.cargos[0],slot=rules.socket(0),p=c.body.position;
 c.body.quaternion.set(0,0,0,1);p.set(f.x+slot.x,.12,f.z+slot.z-.24);c.body.aabbNeedsUpdate=true;
 assert.ok(t.farmPick(c));const target=t.farmHandMove(c,t.V(p.x,p.y,f.z+slot.z+.18));
 assert.ok(target.z>p.z+.08&&target.z<=f.z+slot.z-.085,'the hand can approach but cannot pass the occupied socket');
});
test('a marked stockpile receives a whole crop on separate floor spots and keeps the shared tray free',()=>{
 const g=cropForTray(['ruby','emerald','gold','diamond','silver']),{t,sandbox}=g;
 assert.ok(t.farmMenu());sandbox.document.querySelector('#command-actions').children.find(b=>b.textContent==='Marcar acopio en el suelo').click();
 assert.ok(t.farmDesignate(t.V(-1,0,.25)));
 advance(g,()=>t.cargos.length===5&&t.cargos.every(c=>c.stocked),90);
 assert.deepEqual(Array.from(t.getFarm().tray.slots),[null,null,null,null]);
 const coords=t.cargos.map(c=>c.body.position);
 for(const [i,a]of coords.entries())for(const b of coords.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.09);
 assert.ok(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));
 assert.deepEqual(plain(t.getFarm().stockPoint),{x:-1,z:.25});assert.ok(t.cargos.every(c=>c.stocked));
});

test('a version four bank with four floor stations keeps their crews and still has space for four wall cabinets',()=>{
 const game=mineralLab(),{t,sandbox}=game,p=t.V(-3,0,-3);
 function catalogButton(id){
  t.openTabletStore();
  sandbox.document.querySelector('#catalog-filters').children.find(b=>b.textContent==='Equipo').click();
  return sandbox.document.querySelector('#catalog-entries').children.flatMap(tile=>tile.children).find(b=>b.dataset.creation===id);
 }
 assert.ok(catalogButton('quick-mineral-shelf'));
 const supplied=t.addQubit([-2.8,.048,-3]);
 const slots=[0,-1,1,2];
 for(let i=0;i<4;i++){
  catalogButton('quick-condenser').click();
  if(!i)t.handleKey({code:'KeyQ',shiftKey:true,preventDefault(){}});
  const target=rules.transform({...p,turns:1},0,slots[i]*rules.stationPitch);
  assert.ok(t.farmDesignate(t.V(target.x+.03,0,target.z+.02)));
  assert.equal(t.getFarmZone().length,(i+1)*rules.stationPitch);
  assert.equal(t.groups.length,4*(i+1));
 }
 assert.ok(t.getFarm().crew.includes(supplied.parts[0].id));
 const crew=Array.from(t.farmBeds().flatMap(b=>b.crew));assert.equal(new Set(crew).size,16);
 const previous=plain(t.saveLab());previous.mineralFarm.version=4;
 assert.ok(rules.valid(previous.mineralFarm,previous));
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(previous);t.enterLab(false);
 for(let i=0;i<4;i++){
  assert.ok(t.startCreationTool('quick-condenser'));
  const preview=t.farmWallPreview({mount:'north',point:t.V((i-1.5)*rules.cabinet.width,1.15,-t.room.length/2)});
  assert.ok(preview.valid,preview.reason);assert.ok(t.farmDesignateWall(preview.fixture));
 }
 assert.equal(t.startCreationTool('quick-condenser'),false);
 const mixed=plain(t.saveLab());assert.ok(rules.valid(mixed.mineralFarm,mixed));
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(mixed);t.enterLab(false);
 assert.equal(t.farmBeds().length,8);
 assert.deepEqual(Array.from(t.farmBeds().filter(b=>!b.wall).flatMap(b=>b.crew)),crew);
 assert.ok(t.farmBeds().filter(b=>b.wall).every(b=>b.wall==='north'&&b.crew.every(id=>id===null)));
});

test('the corner stockpile clears its approach for two consecutive crops and manual pickup yields the reserved ore',()=>{
 const game=planted(),{t,sandbox}=game,bed=t.getFarm(),claimants=new Set();
 t.farmMenu();sandbox.document.querySelector('#command-actions').children.find(b=>b.textContent==='Marcar acopio en el suelo').click();
 assert.ok(t.farmDesignate(t.V(3.87,0,3.87)));
 advance(game,()=>t.getFarmWork()?.stage==='push',110);
 const w=t.getFarmWork(),ore=w.cargo,first=ore.id,body=ore.body;
 assert.ok(t.farmPick(ore));assert.equal(t.getFarmWork(),null);
 assert.equal(t.getFarmHand(),ore);assert.equal(body.type,sandbox.CANNON.Body.DYNAMIC);
 assert.equal(body.mass,.25);assert.ok(t.world.constraints.some(j=>j.bodyA===body||j.bodyB===body));
 assert.ok(t.farmDrop());assert.ok(!t.world.constraints.some(j=>j.bodyA===body||j.bodyB===body));
 // A dropped crystal falls onto the floor under Cannon, then the original
 // order resumes at its real position. No teleport or helper is required.
 body.position.set(-.6,1.1,-.95);body.velocity.setZero();body.aabbNeedsUpdate=true;
 for(let frame=0;frame<15;frame++)t.stepSimulation(1/60);
 assert.ok(body.position.y<.96&&body.velocity.y<0);
 advance(game,()=>{
  if(bed.phase==='charging')bed.time=Math.max(bed.time,59);
  const job=t.getFarmWork();if(job)claimants.add(job.worker.parts[0].id);
  return t.cargos.filter(c=>c.stocked).length>=10;
 },320);
 assert.equal(claimants.size,1);
 assert.equal(t.cargos.filter(c=>c.id===first).length,1);
 const stocked=t.cargos.filter(c=>c.stocked);
 for(const [i,a]of stocked.entries())for(const b of stocked.slice(i+1))assert.ok(a.body.position.distanceTo(b.body.position)>.13);
});

test('a free mineral shelf takes real cargo from four adjacent beds and keeps the stock destination on reload',()=>{
 const game=mineralLab(),{t,sandbox}=game,p=t.V(-2,0,-1);t.room.cargoLimit=32;
 for(let i=0;i<4;i++){
  assert.ok(t.startCreationTool('quick-condenser'));
  assert.ok(t.farmDesignate(t.V(p.x,0,p.z+i*rules.stationPitch)));
 }
 assert.ok(t.startCreationTool('quick-mineral-shelf'));
 assert.ok(t.updateShelfPlacement({p:t.V(-1,.5,-t.room.length/2),q:t.Q(),normal:t.V(0,0,1),wall:'north'}));
 const shelf=t.confirmShelfPlacement();assert.ok(shelf.mineralOnly);
 const index=7;
 assert.ok(t.openShelfMenu(shelf,index));sandbox.document.querySelector('#command-actions').children.find(b=>b.textContent==='Usar compartimento como acopio común').click();
 for(const bed of t.farmBeds())assert.ok(t.farmChooseOrder('stock',bed));
 const cell=shelf.cells[index];
 advance(game,()=>{
  for(const bed of t.farmBeds())if(bed.phase==='charging'&&bed.round===0)bed.time=Math.max(bed.time,59);
  return t.farmBeds().every(b=>b.round===1);
 },80);
 const firstCrop=new Set(t.cargos.filter(c=>c.mineral).map(c=>c.id));assert.equal(firstCrop.size,20);
 advance(game,()=>[...firstCrop].every(id=>cell.minerals?.some(c=>c.id===id)),1800);
 assert.equal(new Set(cell.minerals.map(c=>c.bed)).size,4);
 const ids=cell.minerals.map(c=>c.id);assert.equal(new Set(ids).size,ids.length);
 const saved=plain(t.saveLab());assert.ok(rules.valid(saved.mineralFarm,saved));assert.equal(saved.shelves[0].mineralOnly,true);
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(saved);t.enterLab(false);
 assert.equal(t.getFarm().stockPoint.cell,index);assert.ok(t.shelves[0].mineralOnly);
 assert.deepEqual(Array.from(t.shelves[0].cells[index].minerals,c=>c.id),Array.from(ids));
});

test('mission equipment uses finite construction stock, and a mineral shelf never completes the mission shelf objective',()=>{
 const game=mission(),{t}=game;acknowledge(game);place(game,'workshop',-2,0,-1);acknowledge(game);
 assert.ok(t.missionRequestMaterial());assert.ok(t.farmDesignate(t.V(1.65,0,-2.85)));
 const m=t.getMission(),wallet=plain(t.getWorkshopProfile());
 const existing=Array.from(t.groups,g=>g.parts[0].id);
 assert.ok(t.startCreationTool('quick-condenser'),'an empty wall cabinet can be planned before the first sale');
 assert.deepEqual(Array.from(t.groups,g=>g.parts[0].id),existing);assert.equal(m.shopStock.length,0);
 assert.ok(t.startCreationTool('quick-mineral-shelf'));
 const hit={p:t.V(.6,.5,-t.room.length/2),q:t.Q(),normal:t.V(0,0,1),wall:'north'};
 assert.ok(t.updateShelfPlacement(hit));const shelf=t.confirmShelfPlacement();assert.ok(shelf.mineralOnly);
 assert.equal(m.equipment?.shelf,undefined);assert.deepEqual(plain(t.getWorkshopProfile()),wallet);
 assert.ok(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));assert.ok(t.shelves[0].mineralOnly);
 const f=t.getFarm();f.time=59;f.rolls=Array(5).fill('copper');advance(game,()=>f.phase==='harvest',70);
 for(const c of [...t.cargos].slice(0,4))assert.ok(deposit(t,c));advance(game,()=>f.sold.copper===1,6);
 const old=t.getMission().shopStock,keys=new Set(old.map(p=>p.id)),count=old.length;
 assert.ok(t.startCreationTool('quick-condenser'));assert.ok(t.farmDesignate(t.V(f.x,0,f.z+rules.stationPitch)));
 const crew=t.farmBeds()[1].crew;assert.equal(crew.filter(id=>keys.has(id)).length,3);
 assert.equal(t.getMission().shopStock.length,count-3);assert.ok(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));
});

test('the primary button lifts and rotates a physical crystal, the wheel changes reach and releasing drops it',()=>{
 const {t}=cropForTray(Array(5).fill('emerald'));
 const c=t.cargos[4];c.body.position.set(.1,.05,-.65);c.body.velocity.setZero();c.body.angularVelocity.setZero();
 const eye=[.1,.66,-.35];t.setLook({camera:eye,yaw:0,pitch:Math.atan2(-.61,.30)});
 t.onCanvasMouseDown({button:0,preventDefault(){}});assert.equal(t.getFarmHand(),c);
 t.setLook({camera:eye,yaw:0,pitch:.55});
 for(let i=0;i<80;i++)t.stepSimulation(1/60);
 assert.ok(c.body.position.y>.65);
 const z=c.body.position.z;t.handleWheel({deltaY:-120,preventDefault(){}});
 for(let i=0;i<45;i++)t.stepSimulation(1/60);
 assert.ok(c.body.position.z<z-.025);
 t.handleKey({code:'ShiftLeft',preventDefault(){}});t.handleKey({code:'KeyQ',shiftKey:true,preventDefault(){}});
 const prev=c.body.quaternion.clone();
 for(let i=0;i<90;i++)t.stepSimulation(1/60);
 const q=c.body.quaternion;assert.ok(Math.abs(prev.x*q.x+prev.y*q.y+prev.z*q.z+prev.w*q.w)<.96);
 t.onCanvasMouseUp({button:0,preventDefault(){}});assert.equal(t.getFarmHand(),null);
 const height=c.body.position.y;for(let i=0;i<60;i++)t.stepSimulation(1/60);
 assert.ok(c.body.position.y<height-.3&&c.body.position.y>=.04);
});

test('an existing condenser works during an autonomous attempt without supplying its contract',()=>{
 const {completePractice,buildIndependentLine}=require('./automation-mission-fixture.cjs');
 const game=buildIndependentLine(completePractice()),{t}=game,f=t.getFarm();
 assert.ok(t.farmChooseOrder('ramp'));
 assert.ok(t.missionStartAttempt());const attempt=t.getMission().ledger.attempt;
 assert.equal(t.startCreationTool('quick-condenser'),false);assert.equal(t.startCreationTool('quick-mineral-shelf'),false);
 const round=f.round;
 // Isolate the farm clock from the unrelated conveyor during this observation.
 for(let i=0;i<90*60&&f.round===round;i++){
  if(t.navigationJobs.size)game.navigationUntilIdle();
  t.farmTick(1/60);
  if(f.phase==='charging')f.time=Math.max(f.time,59);
 }
 assert.ok(f.round>round);assert.equal(attempt.acceptedProducts,0);assert.equal(attempt.batches.length,0);
});
