// Real mission adapter, native blueprints, family inventory and Cannon bodies.
// DOM/GPU stubs do not certify visual playability.
const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const {firstMineralTrade}=require('./automation-mission-fixture.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));
const familyParts=t=>t.families.flatMap(f=>f.items.flatMap(item=>item.groups.flatMap(group=>group.parts)));

function inventory(t){
 const m=t.getMission();
 return [...t.groups.flatMap(g=>g.parts),...familyParts(t),...m.supplyQueue,...(m.shopStock||[]),...m.production]
  .filter(p=>p.mood?.automation?.mission===m.id)
  .map(p=>({id:p.id,shape:p.shape,weight:p.weight,role:p.mood.automation.role,origin:p.mood.automation.origin,name:p.mood.name,joules:p.mood.energy*t.gameBatteryCapacity(p)}))
  .sort((a,b)=>a.id-b.id);
}
function conserved(t,before){
 const after=inventory(t);
 assert.equal(new Set(after.map(p=>p.id)).size,after.length,'every material identity has exactly one physical or stored owner');
 assert.deepEqual(after.map(({joules,...p})=>p),before.map(({joules,...p})=>p),'all original IDs, shapes, weight, origin and names survive');
 for(let i=0;i<before.length;i++)assert.ok(Math.abs(before[i].joules-after[i].joules)<1e-7,'charge is conserved for part '+before[i].id);
 return after;
}
function start(){
 const h=createGame(),{t}=h;t.missionInitUI();t.story.ready=true;h.sandbox.document.body.dataset.booting='false';h.sandbox.document.pointerLockElement=t.canvas;assert.equal(t.enterAutomationMission('A',{fresh:true}),true);
 for(const [i,p]of [...t.getMission().supplyQueue,...t.getMission().production].entries()){p.mood.energy=.17+(i%9)*.05;p.mood.name='Materia de prueba '+p.id;}
 return h;
}
function placeDesk(t){
 const result=t.missionPrepare('workshop');assert.equal(result.ok,true);
 const preview={missionToken:t.getMissionPending().token,entry:{action:'workshop'},point:t.V(-1,0,1),q:t.Q()};
 assert.ok(t.missionConfirmPlacement(preview));assert.ok(t.getWorkshopBench());return preview;
}
function supplied(){
 const h=start(),{t}=h;placeDesk(t);const reward=firstMineralTrade(h);
 assert.equal(t.getMission().supplyQueue.length,0);assert.equal(t.missionInventory().length,280+reward);return h;
}
function prepare(t,id,point=t.V(.58,0,.99)){
 const reservation=t.missionPrepare(id);assert.equal(reservation.ok,true,id+' must be available');
 const native=t.getCreationPreview();assert.ok(native,id+' must open an actual native placement preview');
 assert.equal(native.missionToken,reservation.token);return {reservation,preview:{...native,point,q:t.Q()}};
}

test('A provides one finite stock of real construction IDs after placing its included desk',()=>{
 const {t}=start(),before=inventory(t),m=t.getMission();assert.equal(before.length,300);assert.equal(m.initialConstruction,280);assert.equal(m.production.length,20);assert.equal(t.missionInventory().length,0);
 assert.equal(t.missionRequestMaterial(),false);assert.equal(m.supplyRequested,false);const preview=placeDesk(t);conserved(t,before);assert.equal(t.missionConfirmPlacement(preview),null,'the same desk placement cannot confirm twice');
 const reward=firstMineralTrade({t,navigationUntilIdle:()=>{while(t.navigationJobs.size)t.runNavigationJobs();}});
 assert.equal(t.families.length,0);assert.equal(m.shopStock.length,280+reward);
 assert.equal(t.missionInventory().filter(p=>p.shape==='coupler').length,72);assert.equal(t.missionRequestMaterial(),false);
 const after=inventory(t),originalIds=new Set(before.map(p=>p.id));
 assert.deepEqual(after.filter(p=>originalIds.has(p.id)),before);
 assert.equal(new Set(after.map(p=>p.id)).size,before.length+reward);
 assert.equal(m.shopStock.filter(p=>p.mood.automation.grant==='mineral').length,reward);

});

for(const [kind,count,cubes,couplers]of [['straight',30,18,12],['left',41,29,12],['right',41,29,12]])test('mission '+kind+' blueprint uses its exact reserved family pieces and preserves charge',()=>{
 const {t}=supplied(),before=inventory(t),{reservation,preview}=prepare(t,'conveyor-'+kind);
 assert.equal(reservation.matter,count);assert.equal(reservation.ids.length,count);assert.equal(reservation.assignments.filter(p=>p.shape==='cube').length,cubes);assert.equal(reservation.assignments.filter(p=>p.shape==='coupler').length,couplers);assert.equal(t.getMissionShop().snapshot().reservedMatter,count);conserved(t,before);
 const available=t.missionInventory().length,made=t.missionConfirmPlacement(preview);assert.ok(made);
 assert.equal(t.missionInventory().length,available-count);assert.equal(t.blueprints.length,0);assert.equal(t.conveyors.length,1);
 assert.equal(t.conveyors[0].kind,kind);assert.equal(t.rotors.length,3);assert.ok(t.rotors.every(r=>!r.enabled));assert.equal(t.getMissionShop().snapshot().reservedMatter,0);conserved(t,before);
 const built=t.groups.flatMap(g=>g.parts).filter(p=>p.mood?.automation?.role==='construction');assert.deepEqual(plain(built.map(p=>p.id).sort((a,b)=>a-b)),plain(reservation.ids.slice().sort((a,b)=>a-b)));assert.equal(t.missionConfirmPlacement(preview),null);assert.equal(t.conveyors.length,1);conserved(t,before);
});

test('Escape and choosing another blueprint release reservations without touching stored material',()=>{
 const {t}=supplied(),before=inventory(t),first=prepare(t,'conveyor-straight');
 t.hideStoryDialogue();t.handleKey({code:'Escape',repeat:false,preventDefault(){}});assert.equal(t.getMissionPending(),null);assert.equal(t.getCreationPreview(),null);assert.equal(t.getMissionShop().snapshot().reservedMatter,0);assert.equal(t.missionInventory().length,before.length-20);assert.equal(t.blueprints.length,0);conserved(t,before);
 assert.equal(t.missionConfirmPlacement(first.preview),null);const second=prepare(t,'conveyor-left'),third=prepare(t,'conveyor-right');assert.notEqual(second.reservation.token,third.reservation.token);assert.equal(t.getMissionShop().snapshot().reservedMatter,41);assert.equal(t.missionConfirmPlacement(second.preview),null);conserved(t,before);
});

test('a rejected destination keeps the original reservation usable and consumes no material',()=>{
 const {t}=supplied(),before=inventory(t),{reservation,preview}=prepare(t,'conveyor-straight',t.V(100,0,100));
 assert.equal(t.missionConfirmPlacement(preview),null);assert.equal(t.blueprints.length,0);assert.equal(t.getMissionPending().token,reservation.token);assert.equal(t.getMissionShop().snapshot().reservedMatter,30);conserved(t,before);
 preview.point=t.V(.58,0,.99);assert.ok(t.missionConfirmPlacement(preview));t.missionCompleteBuilds(.9);assert.equal(t.conveyors.length,1);conserved(t,before);
});

test('a material weight changed after reservation cannot fabricate the old recipe',()=>{
 const {t}=supplied(),{reservation,preview}=prepare(t,'conveyor-straight'),id=reservation.ids[0];
 t.getMission().shopStock.find(p=>p.id===id).weight=.5;const before=inventory(t);assert.equal(t.missionConfirmPlacement(preview),null);assert.equal(t.blueprints.length,0);assert.equal(t.conveyors.length,0);assert.equal(t.getMissionShop().snapshot().reservedMatter,0);conserved(t,before);
});

test('a mismatched native recipe is rejected before withdrawing any reserved family material',()=>{
 const {t}=supplied(),before=inventory(t),{preview}=prepare(t,'conveyor-straight');
 preview.plan=t.mechanismBlueprintShape(t.conveyorBlueprintTemplate('left'));
 assert.equal(t.missionConfirmPlacement(preview),null);conserved(t,before);assert.equal(t.missionInventory().length,before.length-20);assert.equal(t.blueprints.length,0,'a rejected purchase leaves no partial blueprint');assert.equal(t.conveyors.length,0);
});

test('a physical creation exception rolls back withdrawn material and leaves no partial machine',()=>{
 const {t}=supplied(),before=inventory(t),{preview}=prepare(t,'conveyor-straight'),addBody=t.world.addBody;let calls=0,failed=false;
 t.world.addBody=function(body){if(++calls===2){failed=true;throw new Error('injected Cannon body insertion failure');}return addBody.call(this,body);};
 try{assert.equal(t.missionConfirmPlacement(preview),null);}finally{t.world.addBody=addBody;}
 assert.equal(failed,true,'the exception occurred inside physical construction');conserved(t,before);assert.equal(t.missionInventory().length,before.length-20);assert.equal(t.blueprints.length,0);assert.equal(t.conveyors.length,0);
});

test('a construction cube reaches the real desk and becomes a battery without new IDs or free energy',()=>{
 const {t}=supplied(),before=inventory(t),point=t.getWorkshopBench().p.clone(),{reservation,preview}=prepare(t,'construction-cube',point);assert.equal(reservation.ids.length,1);
 assert.ok(t.missionConfirmPlacement(preview));t.missionCompleteBuilds(.9);const id=reservation.ids[0],hit=t.rotorPart(id);assert.ok(hit);assert.equal(t.workshopTarget()?.part.id,id);conserved(t,before);
 assert.equal(t.createExternalBattery(id,1),true);assert.equal(t.isExternalBattery(t.rotorPart(id).part),true);assert.equal(t.externalBatteryState(t.rotorPart(id).part).enabled,false);conserved(t,before);assert.equal(t.missionInventory().some(p=>p.id===id),false,'adapted cells are not loose construction stock');
});

test('sensor preparation opens a real placement and uses one real construction piece',()=>{
 const {t}=supplied(),before=inventory(t),{reservation,preview}=prepare(t,'sensor',t.V(2,0,2));assert.equal(reservation.ids.length,1);assert.ok(t.missionConfirmPlacement(preview));t.missionCompleteBuilds(.9);assert.equal(t.rotorPart(reservation.ids[0])?.part.mood.workshop?.sensor,true);assert.equal(t.missionInventory().some(p=>p.id===reservation.ids[0]),false,'sensor adaptation is not available as raw construction stock');conserved(t,before);
});

test('pending construction cannot overwrite a save and a completed mechanism round-trips with its stock',()=>{
 const {t}=supplied(),before=inventory(t),{preview}=prepare(t,'conveyor-straight');assert.equal(t.missionSave().deferred,true,'pending material reservations are not saved as purchases');assert.ok(t.missionConfirmPlacement(preview));assert.equal(t.missionSave().ok,true,'the complete machine can be saved immediately');t.missionCompleteBuilds(.9);assert.equal(t.missionSave().ok,true);
 const snapshot=t.missionSnapshot();assert.equal(t.missionRestoreSnapshot(snapshot),true);assert.equal(t.getMissionPending(),null);assert.equal(t.blueprints.length,0);assert.equal(t.conveyors.length,1);assert.equal(t.missionInventory().length,before.length-50);assert.equal(t.getMissionShop().snapshot().reservedMatter,0);conserved(t,before);
 assert.equal(t.missionConfirmPlacement(preview),null,'old preview cannot confirm after scene restoration');conserved(t,before);
});

test('a save duplicating a live ID in the production reserve is rejected before changing the room',()=>{
 const {t}=supplied(),before=inventory(t),{preview}=prepare(t,'conveyor-straight');assert.ok(t.missionConfirmPlacement(preview));t.missionCompleteBuilds(.9);const snapshot=t.missionSnapshot(),construction=snapshot.world.groups.flatMap(g=>g.parts).find(p=>p.mood?.automation?.role==='construction');snapshot.state.production[0].id=construction.id;
 assert.throws(()=>t.missionRestoreSnapshot(snapshot),/repetidas|inválidas/);assert.equal(t.conveyors.length,1);assert.equal(t.missionInventory().length,before.length-50);conserved(t,before);
});
