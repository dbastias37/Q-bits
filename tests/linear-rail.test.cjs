'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const S=.09,plain=x=>JSON.parse(JSON.stringify(x));
const near=(a,b,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,`${a} / ${b}`);
function bank(){
 const game=createGame({graphics:false}),{t,sandbox}=game;
 t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,mode:'playing',scene:'lab',phase:'idle'});sandbox.document.body.dataset.booting='false';
 const model=sandbox.QBitsLinearRail;
 function unit(kind,n,x=0,z=0){const g=t.spawnSavedMechanism(model.recipe(kind,S,n),t.V(x,0,z));assert.ok(g);return g;}
 function steps(n,hz=60){for(let i=0;i<n;i++)t.stepPhysics(1/hz);}
 return {t,model,unit,steps,sandbox};
}
function rig(game,n=6,vertical=true){
 const {t,unit}=game,guide=unit('guide',n),car=unit('car',1,0,.38),id=car.parts[0].id;
 assert(t.railStand(guide,vertical));assert(t.railDock(guide,t.rotorPart(id)));
 return {guide,id,car:()=>t.rotorPart(id)};
}
function tray(game,rig){
 const {t}=game,cs=[];
 for(const x of [-1,0,1])for(const z of [0,1,2])cs.push({id:t.allocateUnitId(),weight:1,p:t.V(x*S,.048,.5+z*S),q:t.Q(),shape:'cube'});
 const g=t.makeGroup(cs),mount=t.railMountCandidates(rig.car()).find(c=>c.source===g);
 assert(mount);assert(t.weld(mount,{sound:false}));return rig.car().g;
}
test('workshop makes separate parts or a complete kit from actual stock, limited by the table',()=>{
 const {t,sandbox}=bank();t.setupWorkshop();const p=t.getWorkshopBench().p;
 function stock(n){return t.makeGroup(Array.from({length:n},(_,i)=>({id:t.allocateUnitId(),shape:'cube',weight:1,p:t.V(p.x+(i%3-1)*S,p.y+.049+Math.floor(i/6)*S,p.z+(Math.floor(i/3)%2)*S),q:t.Q()})));}
 const source=stock(7),ids=plain(source.parts.map(p=>p.id)),energy=source.parts[0].mood.energy;
 t.setSelected({g:source,part:source.parts[0]});assert(t.openWorkshopPanel('rails'));
 const panel=t.getWorkshopPanel();panel.choose('guide');assert(!panel.model.allowed);panel.choose('kit');assert(panel.model.allowed);
 sandbox.document.querySelector('#workshop-apply').click();
 assert.equal(t.railGuides.size,1);assert.equal(t.railCars.size,1);const [guide]=t.railGuides,car=t.railCarFor(guide);
 assert.equal(guide.railCells.length,6);assert(car);assert.equal(car.part.mood.energy,energy);
 assert.deepEqual([...guide.parts,car.part].map(p=>p.id).sort((a,b)=>a-b),ids);assert(t.railUndock(car));
 for(const g of [...t.groups])t.removeGroup(g);
 for(const [n,kind] of [[3,'guide'],[1,'car']]){
  const bar=stock(n);assert(t.railWorkshopMake(bar.parts[0].id,kind));for(const g of [...t.groups])t.removeGroup(g);
 }
 const oversize=stock(18);assert(!t.railWorkshopMake(oversize.parts[0].id,'guide'));assert(t.groups.includes(oversize));
});
test('bank store, family packaging, recipes and mission prices share the two rail products',()=>{
 const {t,model,sandbox}=bank();
 for(const [sku,kind,n,price] of [['linear-rail','guide',3,3],['rail-carriage','car',1,1]]){
  const recipe=model.recipe(kind,S,n);assert(t.savedMechanismValid(recipe));
  const offer=t.storeSnapshot('Mecanismos').items.find(o=>o.key===sku);assert.equal(offer.price,0);assert.equal(offer.count,n);
  const bad=plain(recipe);bad.groups[0].parts[0].rail='other';assert(!t.savedMechanismValid(bad));
  assert.equal(sandbox.QBitsWorkshop.purchaseProduct({},sku,'test42').ok,false);
  assert.equal(sandbox.QBitsWorkshop.UNLOCKS.find(u=>u.plan===sku).unitCost,price);
  const parts=new Map(recipe.groups[0].parts.map(p=>[p.key,{id:30+p.key,shape:'cube',weight:1,mood:{name:'Pieza de prueba',energy:.6,blend:[1,0,0]}}]));
  const packed=t.storePackedItem(offer,parts);assert(sandbox.QBitsOrganizers.validItem(packed));
  assert(packed.groups[0].parts.every(p=>p.mood.rail.kind===kind));
 }
 assert(!t.savedMechanismValid(model.recipe('guide',S,2)));
});
test('joins only whole sections, splits at a three-cell boundary, and preserves the occupied side and all identities',()=>{
 const game=bank(),{t,unit,steps}=game,first=unit('guide',3),second=unit('guide',3,.35,.1),extra=unit('guide',3,.7,.15);
 let guide=t.railExtend(first,second);assert(guide);guide=t.railExtend(guide,extra);assert(guide);
 const ids=Array.from(guide.railCells,p=>p.id),car=t.rotorPart(unit('car',1,-.05,.4).parts[0].id);
 assert(t.railDock(guide,car));assert(!t.railDock(guide,t.rotorPart(unit('car',1,0,.48).parts[0].id)));
 t.railSet(car,{speed:60});t.railCommand(car,'out');steps(100);
 assert.equal(car.part.mood.rail.phase,'idle');const p=car.g.body.position.clone();
 assert(!t.railSplit(guide,2));const [a,b]=t.railSplit(guide,3);
 assert.deepEqual([...a.railCells,...b.railCells].map(p=>p.id),ids);assert.equal(t.railGuideFor(car),b);assert.equal(t.railCarFor(a),null);
 steps(1);near(car.g.body.position.distanceTo(p),0);
 assert(!t.railExtend(a,b));assert(t.railUndock(car));assert(t.railExtend(a,b));
});
for(const hz of [60,120,240])test('vertical lift carries a sleeping load and returns only after unloading at '+hz+' Hz',()=>{
 const game=bank(),{t,steps}=game,r=rig(game);tray(game,r);
 const load=t.addQubit([0,.145,.268],2),id=load.parts[0].id,state=r.car().part.mood.rail;
 steps(hz*1.2,hz);const initial=load.body.position.y;near(t.railLoad(r.car()).total,11);
 assert(t.railSet(r.car(),{capacity:10,action:'empty',speed:24}));t.railCommand(r.car(),'out');steps(hz/2,hz);
 near(state.travel,0);assert.match(r.car().g.railStatus,/Sobrecarga/);
 t.railSet(r.car(),{capacity:11});steps(hz*3,hz);
 near(state.travel,.45);near(load.body.position.y-initial,.45,.004);assert.equal(state.phase,'wait');assert.equal(load.parts[0].id,id);
 steps(hz*1.2,hz);assert.equal(state.phase,'wait');t.removeGroup(load);steps(hz*3,hz);near(state.travel,0);assert.equal(state.phase,'idle');
});
test('two matching parallel tracks move one heavy platform together and have independent capacities',()=>{
 const {t,model,unit,steps}=bank(),a=unit('guide',6),b=unit('guide',6,0,.36);
 // A horizontal guide opens along +Z. Offset the second track laterally
 // along Y instead to keep the platform and both guide slots clear.
 b.body.position.set(a.body.position.x,a.body.position.y+.27,a.body.position.z);b.body.aabbNeedsUpdate=true;assert(t.railStand(b,false));
 const g=t.makeGroup([0,1,2,3].map((y,i)=>({id:t.allocateUnitId(),weight:1,p:t.V(-.225,.048+.09*y,.48),q:t.Q(),mood:i===0||i===3?{rail:model.defaults()}:undefined})));
 function stateOf(i){return t.rotorPart(g.parts[i].id);}
 assert(t.railDock(a,stateOf(0)));t.railSet(stateOf(0),{capacity:1,speed:24});
 t.railCommand(stateOf(0),'out');steps(10);near(stateOf(0).part.mood.rail.travel,0);t.railCommand(stateOf(0),'idle');
 b.body.position.z+=.025;b.body.aabbNeedsUpdate=true;
 assert(t.railDock(b,stateOf(3)));t.railSet(stateOf(3),{capacity:1});
 t.railCommand(stateOf(3),'out');steps(135);near(stateOf(0).part.mood.rail.travel,.45);near(stateOf(3).part.mood.rail.travel,.45);
 near(stateOf(0).p.x,stateOf(3).p.x);near(stateOf(3).p.y-stateOf(0).p.y,.27);assert.equal(t.railLoad(stateOf(0)).total,2);
});
test('the catalogue robot travels on its base with all four working hinges and keeps its own gripper capacity',()=>{
 const game=bank(),{t,steps}=game,r=rig(game,9);t.spawnSavedMechanism(t.robotArmBlueprintTemplate(),t.V(0,0,.63));
 const arm=t.robotArms[0],grip=t.rotorPart(arm.gripperId),capacity=grip.part.mood.gripper.capacity;
 const mount=t.railMountCandidates(r.car()).find(c=>c.label.includes('brazo'));assert(mount);assert(t.weld(mount,{sound:false}));
 t.railSet(r.car(),{capacity:32,speed:24});const before=t.rotorPart(arm.gripperId).p.y;
 assert(t.railCommand(r.car(),'out'));steps(480,120);near(r.car().part.mood.rail.travel,.72);
 assert.equal(t.robotArms.length,1);assert.equal(t.robotArmRotors(arm).filter(r=>r.constraint).length,4);
 near(t.rotorPart(arm.gripperId).p.y-before,.72,.05);assert.equal(grip.part.mood.gripper.capacity,capacity);
});
test('mid-stroke saves resume at the same position, direction and end condition without sharing state',()=>{
 const game=bank(),{t,steps}=game,r=rig(game);t.railSet(r.car(),{action:'back',loop:true,speed:12,capacity:8});t.railCommand(r.car(),'out');steps(40);
 const saved=plain(t.saveLab()),before=r.car().part.mood.rail.travel,u=bank().t,snap=u.hydrateLabSnapshot(saved);
 for(const g of snap.groups)u.makeGroup(g.parts,g.q,g.v,g.w);
 const car=u.rotorPart(r.id);near(car.part.mood.rail.travel,before);assert(u.railGuideFor(car));
 for(let i=0;i<220;i++)u.stepPhysics(1/60);
 assert.equal(car.part.mood.rail.phase,'back');assert.equal(car.part.mood.rail.loop,true);
 near(saved.groups.flatMap(g=>g.parts).find(p=>p.id===r.id).mood.rail.travel,before);
});

test('Shift uses the real guide end and carriage socket without welding them together',()=>{
 const {t,unit}=bank(),track=unit('guide',3),extra=unit('guide',3,.273);
 t.keys.add('ShiftLeft');t.setHeld({g:extra,part:extra.parts[0]});
 const snap=t.findSnap();assert.equal(snap?.railOp,'extend');t.setHeld(null);
 const guide=t.weld(snap,{sound:false});assert.equal(guide.railCells.length,6);
 const origin=t.railFrame(guide).origin,car=unit('car',1,origin.x,origin.z+.004);
 t.setHeld({g:car,part:car.parts[0]});const dock=t.findSnap();assert.equal(dock?.railOp,'dock');
 t.setHeld(null);assert(t.weld(dock,{sound:false}));assert.equal(t.railCarFor(guide).g,car);assert.equal(guide.parts.length,6);
});
test('weight loss can return a partly loaded tray while a named pair waits for both the Q-bit and the mineral',()=>{
 for(const action of ['lighter','piece']){
  const game=bank(),{t,steps}=game,r=rig(game);tray(game,r);
  const cube=t.addQubit([-.08,.145,.268],2),ore=t.restoreLabCargo({id:101,p:t.V(.08,.145,.268),q:t.Q(),side:1,required:1,color:'#da204b',mineral:'ruby',farmBed:0,robotPhysical:true,stocked:true});
  const watched=[cube.parts[0].id,-ore.id],s=r.car().part.mood.rail;
  steps(45);assert.deepEqual(Array.from(t.railLoad(r.car()).ids).sort((a,b)=>a-b),watched.slice().sort((a,b)=>a-b));
  assert(t.railSet(r.car(),{pieces:watched,action,speed:60}));t.railCommand(r.car(),'out');steps(105);
  assert.equal(s.phase,'wait');assert.equal(s.arrival,3);
  t.removeGroup(cube);steps(20);assert.equal(s.phase,action==='lighter'?'back':'wait');
  if(action==='piece'){t.deleteCargo(ore,true);const save=t.hydrateLabSnapshot(plain(t.saveLab()));assert(save.groups.length);}
  steps(100);assert.equal(s.phase,'idle');near(s.travel,0);
 }
});
test('a chosen laser can release the waiting carriage on a short signal',()=>{
 const game=bank(),{t,steps}=game,r=rig(game);
 const sensor=t.addQubit([1,.045,1]),p=sensor.parts[0];
 p.mood.workshop={version:1,ownerId:p.id,sensor:true,battery:1,lightweight:1,movement:1,baseWeight:1,ballast:0};
 p.mood.sensorConfig={mode:'laser',range:50};
 t.railSet(r.car(),{action:'signal',watch:p.id,speed:60});t.railCommand(r.car(),'out');steps(90);
 assert.equal(r.car().part.mood.rail.phase,'wait');
 const target=t.addQubit([1.35,.045,1]);steps(4);t.removeGroup(target);steps(70);near(r.car().part.mood.rail.travel,0);
});
test('an arm cycle after arrival releases the carriage even if the chosen sequence restarts',()=>{
 const game=bank(),{t,steps}=game,r=rig(game);
 t.spawnSavedMechanism(t.robotArmBlueprintTemplate(),t.V(2,0,1));const arm=t.robotArms[0];arm.cycles=4;
 t.railSet(r.car(),{action:'robot',watch:arm.gripperId,speed:60});t.railCommand(r.car(),'out');steps(100);
 assert.equal(r.car().part.mood.rail.phase,'wait');arm.cycles=0;steps(1);
 assert.equal(r.car().part.mood.rail.phase,'wait');arm.cycles=1;steps(90);near(r.car().part.mood.rail.travel,0);
});
test('obstructions and exhausted power stop travel and allow it to resume when cleared',()=>{
 const game=bank(),{t,steps}=game,r=rig(game);
 const cap=t.addQubit([0,.39,.09]);cap.body.type=4;cap.body.updateMassProperties();
 const s=r.car().part.mood.rail;r.car().part.mood.energy=0;t.railSet(r.car(),{speed:60});t.railCommand(r.car(),'out');t.railTick(1/60);
 near(s.travel,0);assert.match(r.car().g.railStatus,/energía/);
 r.car().part.mood.energy=1;steps(80);assert(s.travel>.1&&s.travel<.35);assert.match(r.car().g.railStatus,/obstruido/);
 t.removeGroup(cap);steps(80);near(s.travel,.45);
});
test('the save reader rejects missing or double-booked tracks before loading the bank',()=>{
 const game=bank(),{t,unit}=game,r=rig(game);const second=unit('car',1,.85,.5);
 const saved=plain(t.saveLab()),find=(v,id)=>v.groups.flatMap(g=>g.parts).find(p=>p.id===id),invalid=plain(saved);
 find(invalid,r.id).mood.rail.track=994324;assert.throws(()=>t.hydrateLabSnapshot(invalid));
 const duplicate=plain(saved);Object.assign(find(duplicate,second.parts[0].id).mood.rail,find(duplicate,r.id).mood.rail);
 assert.throws(()=>t.hydrateLabSnapshot(duplicate));assert(t.hydrateLabSnapshot(saved));
});
test('mission C bills three and one Dodecaedros, delivers existing material and keeps both orders through a reload',()=>{
 const {suppliedC}=require('./automation-mission-c-fixture.cjs'),{t}=suppliedC();
 const funds=t.getWorkshopProfile().credits,stock=t.missionInventory().length;
 for(const [sku,price] of [['linear-rail',3],['rail-carriage',1]]){
  t.openTabletStore('Mecanismos');const o=t.storeSnapshot('Mecanismos').items.find(o=>o.key===sku);assert.equal(o.price,price);
  const bought=t.buyStoreOffer(o.id,'pocket');assert(bought.ok,bought.message);
 }
 assert.equal(t.getWorkshopProfile().credits,funds-4);assert.equal(t.missionInventory().length,stock-4);
 assert(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));assert.equal(t.getWorkshopProfile().credits,funds-4);
 const packed=t.saveLab().families.flatMap(f=>f.items.flatMap(i=>i.groups.flatMap(g=>g.parts))).filter(p=>p.mood.rail);
 assert.equal(packed.filter(p=>p.mood.rail.kind==='guide').length,3);assert.equal(packed.filter(p=>p.mood.rail.kind==='car').length,1);
});
test('an external gripper takes the last cube at B and the empty tray returns underneath it',()=>{
 const game=bank(),{t,steps}=game,r=rig(game);tray(game,r);
 const cargo=t.addQubit([0,.145,.268],1),s=r.car().part.mood.rail;
 t.railSet(r.car(),{action:'empty',speed:40});steps(45);t.railCommand(r.car(),'out');steps(155);
 assert.equal(s.phase,'wait');assert.equal(t.railLoad(r.car()).count,1);
 const p=cargo.body.position,upper=t.addQubit([p.x,p.y+.094,p.z]),id=upper.parts[0].id;
 upper.parts[0].mood.gripper=t.copyGripperConfig();upper.body.type=4;upper.body.updateMassProperties();
 assert(t.configureGripper(id,{mode:'piece',targetId:cargo.parts[0].id}));assert(t.gripperGrab(id));assert.equal(t.robotGrips.get(id)?.g,cargo);
 const atB=p.y;steps(140);assert.equal(s.phase,'idle');near(s.travel,0);near(cargo.body.position.y,atB,.005);
});
test('a gripper mounted above the deck keeps the picked-up mass on its own rail exactly once',()=>{
 const game=bank(),{t,model,unit,steps}=game,guide=unit('guide',6);assert(t.railStand(guide,false));
 // Two rows joined by a column. The gripper faces down over the deck.
 const sites=[[0,0],[0,1],[0,2],[1,0],[2,0],[2,1],[2,2]];
 const parts=sites.map(([y,z],i)=>({id:t.allocateUnitId(),weight:1,shape:'cube',q:t.Q(),p:t.V(0,S/2+y*S,.6+z*S),
  mood:i===0?{rail:model.defaults()}:i===6?{gripper:t.copyGripperConfig()}:undefined}));
 t.makeGroup(parts);const car=t.rotorPart(parts[0].id);assert(t.railDock(guide,car));
 const tip=t.rotorPart(parts[6].id),loose=t.addQubit([tip.p.x,tip.p.y-S,tip.p.z],1);
 steps(60,120);assert.equal(t.railLoad(car).total,7);assert.equal(t.railLoad(car).count,1);
 assert(t.configureGripper(tip.part.id,{mode:'piece',targetId:loose.parts[0].id}));assert(t.gripperGrab(tip.part.id));
 assert.equal(t.railLoad(car).total,7);assert.equal(t.railLoad(car).count,0);
 t.railSet(car,{capacity:6,speed:24});t.railCommand(car,'out');steps(48);near(car.part.mood.rail.travel,0);assert.match(car.g.railStatus,/Sobrecarga/);
 t.railSet(car,{capacity:8});steps(120);near(car.part.mood.rail.travel,.45);assert.equal(t.railLoad(car).total,7);
});
