'use strict';
// The entire C supply travels through the native mission adapter and Cannon.
// Only construction placement/setup is directed here; products are never moved
// by the test, and no mission receipt or ledger transition is fabricated.
const test=require('node:test');
const assert=require('node:assert/strict');
const {completeC1,cMission,acknowledge,place,material,plain}=require('./automation-mission-c-fixture.cjs');

const ids=parts=>Array.from(parts,p=>p.id).sort((a,b)=>a-b);
function owned(t){return material(t);}
function physicalProducts(t){return t.groups.flatMap(g=>g.parts).filter(p=>p.mood.automation?.role==='product');}
function capture(game,label,extra={}){
 if(!process.env.QBITS_C_VISUAL_SNAPSHOT)return;
 const fs=require('node:fs'),path=require('node:path'),filename=process.env.QBITS_C_VISUAL_SNAPSHOT.replace(/\.json$/,'-'+label+'.json');
 fs.mkdirSync(path.dirname(filename),{recursive:true});
 fs.writeFileSync(filename,JSON.stringify({mission:game.t.missionSnapshot(),workshopProfile:plain(game.t.getWorkshopProfile()),alphaSettings:plain(game.t.alphaSettings),physicsHz:1/game.t.getPhysicsStep(),...extra},null,2));
}
function settleSupply(t){for(let i=0;i<12&&t.getMission().supplyQueue.length;i++)t.missionTick(.61);assert.equal(t.getMission().supplyQueue.length,0);}
function keepIdentity(t,before){
 assert.deepEqual(owned(t),before,'construction operations retain every material identity, shape, role and mass');
 assert.equal(new Set(owned(t).map(p=>p.id)).size,before.length);
}
function groupParts(game,input,row=0){
 const {t}=game,before=owned(t);
 assert(t.startFamilyGrouping(input,{disassemble:true,byType:true}));
 let result;
 for(let i=0;i<1000&&t.getFamilyGroupingJob();i++)result=t.advanceFamilyGrouping()||result;
 assert.equal(t.getFamilyGroupingJob(),null,'native family grouping finishes');
 assert(result&&result.length,'native grouping must commit: '+game.sandbox.document.getElementById('notice').textContent);
 // Native disassembly retains reusable two-ended rotors as their own family.
 // Let that operation determine its categories, then relocate every resulting
 // container with the ordinary placement validator to free the build floor.
 for(const [index,family]of result.entries()){
  assert(t.beginFamilyPlacement(family,'move'));
  assert(t.confirmFamilyPlacement({point:t.V(-3.25+row*.25,0,.5+index*.24),normal:t.V(0,1,0)}));
 }
 t.hideStoryDialogue();keepIdentity(t,before);return result;
}
function extend(game,kind,previous){
 const {t}=game,before=owned(t),quote=t.missionPrepare('conveyor-'+kind);assert(quote.ok,quote.error||quote.message);
 const port=t.conveyorPortWorld(previous,'exit');assert(port);
 t.keys.add('ShiftLeft');
 try{assert(t.updateCreationPlacement({point:port.p.clone(),normal:t.V(0,1,0)}),t.getCreationPreview()?.reason);}
 finally{t.keys.delete('ShiftLeft');}
 assert.equal(t.getCreationPreview().link,previous.baseId);
 assert(t.missionConfirmPlacement(t.getCreationPreview()));t.missionCompleteBuilds(1);
 const made=t.conveyors.at(-1);assert.equal(made.kind,kind);keepIdentity(t,before);return made;
}
function start(game){
 const {t}=game,tray=t.hubTrays.find(tray=>tray.id===t.getMission().activeTrayId);
 assert(t.setMechanismPower(t.rotorPart(t.assemblerStations()[0].A.baseId).g,true));
 assert(t.conveyors.every(c=>c.running));
 t.toggleHubTray(tray);t.tickDeliveryHub(1);assert.equal(tray.phase,'open');
 acknowledge(game);assert(t.missionStartAttempt(),game.sandbox.document.getElementById('mission-error').textContent);
 assert.equal(t.getMission().invalidated,false);return tray;
}
function connectReservoir(game,baseId){
 const {t,sandbox}=game,doc=sandbox.document,before=owned(t),cost=t.missionPrice('power-reservoir'),credits=t.getWorkshopProfile().credits;
 const reservoir=place(game,'power-reservoir',-2.5,0,-2.4).made;
 assert.equal(t.getWorkshopProfile().credits,credits-cost);assert.equal(reservoir.cell.mood.energy*reservoir.capacity,180000);
 const cubes=[place(game,'construction-cube',-2.9,0,-1.3).made,place(game,'construction-cube',-2.7,0,-1.3).made];
 const conductorIds=ids(cubes.flatMap(g=>g.parts));assert(t.beginPowerCable(cubes));
 t.getPowerDraft().from={kind:'reservoir',id:reservoir.id};
 assert(t.finishPowerCable({kind:'part',id:baseId}),doc.getElementById('notice').textContent);
 assert.deepEqual(ids(t.powerCables[0].materials),conductorIds);assert(conductorIds.every(id=>!t.rotorPart(id)));
 t.canvas.requestPointerLock=()=>{doc.pointerLockElement=t.canvas;doc.dispatchEvent({type:'pointerlockchange'});};
 t.openPowerReservoirMenu(reservoir);
 const buttons=()=>doc.getElementById('command-actions').children;
 const enable=buttons().find(button=>button.textContent==='Encender salida');assert(enable);enable.click();
 assert.equal(reservoir.enabled,true);buttons().find(button=>button.textContent==='Cerrar').click();
 keepIdentity(t,before);return {reservoir,cost};
}
function deliver(game,{seconds,batches}){
 const {t}=game,m=t.getMission(),goal=t.missionGoal(),tray=t.hubTrays.find(tray=>tray.id===m.activeTrayId);
 const expectedIds=ids(m.production.slice(0,goal.cubeUnits)),seen=new Map(),loads=new Map(),dt=t.getPhysicsStep();
 const errors=new Set();let elapsed=0;
 for(let frame=0;frame<seconds/dt&&m.phase==='running';frame++){
  t.stepSimulation(dt);elapsed+=dt;
  for(const [g,drop]of t.feederDrops)for(const p of g.parts){
   if(p.mood.automation?.role==='product'&&!seen.has(p.id))seen.set(p.id,drop.source);
  }
  if(tray.phase==='error')errors.add(tray.message);
  if(tray.phase==='verify'&&!t.hubInspect(tray)){
   const load=t.hubLoad(tray);
   assert.equal(load.items.length,10);
   const products=load.items.map(item=>item.members.flatMap(g=>g.parts));
   assert(products.every(pieces=>pieces.length===2),'the HUB physically receives pairs, not individual cubes');
   assert(products.flat().every(p=>p.mood.automation?.touched===false&&!p.mood.hubManual));
   loads.set(tray.done,{time:elapsed,ids:ids(products.flat())});
  }
 }
 if(tray.done!==batches)capture(game,goal.id+'-blocked');
 assert.equal(tray.done,batches,'all physical batches dispatch: '+JSON.stringify({phase:tray.phase,message:tray.message,mission:m.phase,emitted:seen.size,load:t.hubLoad(tray).items.length,errors:[...errors],
  batteries:t.groups.flatMap(g=>g.parts).filter(t.isExternalBattery).map(p=>({id:p.id,energy:p.mood.energy})),
  belts:t.conveyors.map(c=>({id:c.id,kind:c.kind,running:c.running,status:c.status,entry:t.conveyorPortWorld(c,'entry')?.p.toArray(),exit:t.conveyorPortWorld(c,'exit')?.p.toArray()})),
  products:t.groups.filter(g=>g.parts.some(p=>p.mood.automation?.role==='product')).map(g=>({ids:g.parts.map(p=>p.id),p:g.body.position.toArray()}))}));
 assert.equal(loads.size,batches,'each dispatched batch was observed supported in the real HUB');
 const accepted=[...loads.values()].flatMap(receipt=>receipt.ids).sort((a,b)=>a-b);
 assert.deepEqual(accepted,expectedIds);assert.deepEqual([...seen.keys()].sort((a,b)=>a-b),expectedIds);
 assert.equal(new Set(accepted).size,accepted.length,'no identity is accepted twice');
 assert.equal(physicalProducts(t).length,0);assert(t.ceilingFeeders.every(f=>!f.enabled));
 assert.equal(m.invalidated,false);assert.equal(m.ledger.attempt.emittedCubes,goal.cubeUnits);
 assert.equal(m.ledger.attempt.acceptedProducts,goal.products);assert.equal(m.ledger.attempt.batches.length,batches);
 assert(t.conveyors.every(c=>c.running),'the final product did not depend on a stalled or unpowered line');
 const productionSources=Array.from(m.sourceIds);
 assert([...seen.values()].every(id=>productionSources.includes(id)),'supply fixtures cannot mint mission products');
 return {elapsed,loads:[...loads.values()],emitted:seen.size,perSource:productionSources.map(source=>[...seen.values()].filter(id=>id===source).length)};
}

test('C1 is recovered into the native C2/C3 line, then a real repeated challenge cannot farm material rewards',()=>{
 const game=completeC1({physicsHz:60}),{t}=game;
 assert.equal(t.missionGoal().id,'C1');assert.equal(t.getMission().ledger.phase,'contract_complete');
 assert.equal(t.getMission().ledger.completed[0].cubeUnits,20);
 const originalCellId=game.cellId,cell=t.rotorPart(originalCellId);assert(cell&&t.isExternalBattery(cell.part));
 const afterC1=owned(t),cellCharge=cell.part.mood.energy,credits=t.getWorkshopProfile().credits;
 assert.equal(afterC1.length,630,'600 starting pieces + 50 earned - 20 delivered');
 assert(t.setMechanismPower(cell.g,false));
 const belt=t.conveyors[0],component=t.rotorConnectedGroups([t.rotorPart(belt.baseId).g]);
 assert.equal(component.reduce((sum,g)=>sum+g.parts.length,0),233);
 const recovered=groupParts(game,component);
 const batteryFamily=recovered.find(f=>f.items.some(item=>item.groups.some(group=>group.parts.some(p=>p.id===originalCellId))));
 assert(batteryFamily,'the same battery is stored separately from raw construction pieces');
 assert.equal(t.conveyors.length,0);keepIdentity(t,afterC1);
 assert(t.missionNextContract());assert.equal(t.missionGoal().id,'C2');settleSupply(t);
 const assembled=place(game,'assembler',-.095,0,-2.34);assert.equal(assembled.quote.ids.length,254);
 const station=t.assemblerStations()[0];assert(station,'the finite blueprint creates the native three-lane acoplador');
 assert(t.beginFamilyPlacement(batteryFamily,'withdraw',1));
 assert(t.confirmFamilyPlacement({point:t.V(-2.9,0,.3),normal:t.V(0,1,0)}),'the stored battery is withdrawn through its native placement');
 const base=t.rotorPart(station.A.baseId),battery=t.rotorPart(originalCellId),charge=battery.part.mood.energy;
 assert.equal(charge,cellCharge);
 assert(t.weld({source:battery.g,target:base.g,position:base.p.vadd(t.V(0,0,-.09)),quaternion:base.g.body.quaternion.clone()}));
 assert.equal(t.rotorPart(originalCellId).part.mood.energy,charge,'moving the same battery cannot recharge it');
 const right=extend(game,'right',station.C),left=extend(game,'left',right);
 keepIdentity(t,afterC1);assert.equal(t.conveyors.length,5);
 start(game);const c2=deliver(game,{seconds:270,batches:2});
 assert.deepEqual(c2.perSource,[20,20]);assert.equal(t.getMission().ledger.phase,'contract_complete');
 assert.deepEqual(plain(t.getMission().ledger.grantedStock),['C1-stock','C2-stock']);
 assert.equal(t.getMission().production.length,60);assert.equal(t.getWorkshopProfile().credits,credits+40);
 assert.equal(owned(t).length,690,'the second award is 40 construction pieces + 60 reserved product cubes');
 assert(t.missionSave().ok,'the accepted C2 ledger and its physical stock can be saved');

 assert(t.setMechanismPower(t.rotorPart(originalCellId).g,false));
 assert(t.detachConveyorModule(left),'the last curve separates through its native module boundary');
 const lastComponent=t.rotorConnectedGroups([t.rotorPart(left.baseId).g]);
 assert.equal(lastComponent.reduce((sum,g)=>sum+g.parts.length,0),41);
 groupParts(game,lastComponent,1);
 assert(t.missionNextContract());assert.equal(t.missionGoal().id,'C3');settleSupply(t);
 let previous=right;for(let i=0;i<5;i++)previous=extend(game,'straight',previous);
 extend(game,'left',previous);assert.equal(t.conveyors.length,10);
 const {reservoir,cost:reservoirCost}=connectReservoir(game,station.A.baseId);
 const energy=()=>reservoir.cell.mood.energy*reservoir.capacity+t.rotorPart(originalCellId).part.mood.energy*t.externalBatteryCapacity(t.rotorPart(originalCellId).part);
 const beforeC3Energy=energy();
 const beforeC3=owned(t),reserveIds=ids(t.getMission().production);
 assert.equal(t.getMission().activeTrayId,2);assert.equal(t.hubTrays.find(tray=>tray.id===1).phase,'closed');
 capture(game,'C3-prepared',{cellId:originalCellId,credits});
 start(game);const c3=deliver(game,{seconds:390,batches:3});
 assert.deepEqual(c3.perSource,[30,30]);assert.equal(t.getMission().ledger.phase,'complete');
 assert.equal(t.getMission().completed,true);assert.equal(t.getMission().production.length,0);
 assert.deepEqual(plain(t.getMission().ledger.completed.map(contract=>contract.contractId)),['C1','C2','C3']);
 assert.equal(t.getWorkshopProfile().credits,credits+40+60+12-reservoirCost);
 assert.equal(owned(t).length,630);
 const installed=t.groups.flatMap(g=>g.parts).filter(p=>p.mood.automation?.role==='construction');
 assert.equal(installed.length,487);assert.equal(t.powerCables[0].materials.length,2);
 assert.equal(630-installed.length-2,141,'unused matter remains in recoverable stock, including intact rotor pairs');
 assert.deepEqual(owned(t),beforeC3.filter(p=>!reserveIds.includes(p.id)));
 const finalCell=t.rotorPart(originalCellId).part;assert(finalCell.mood.energy>0);
 assert(energy()>0&&energy()<beforeC3Energy,'the larger reserve supplies real work without creating energy');
 assert(t.missionSave().ok);
 const saved=JSON.parse(game.stored.get('qbits.automation.v1')).slots.C;
 assert.equal(saved.state.completed,true);assert.equal(saved.state.ledger.completed.length,3);
 assert.deepEqual(plain(saved.state.ledger.grantedStock),['C1-stock','C2-stock']);
 if(process.env.QBITS_C_VISUAL_SNAPSHOT){
  const fs=require('node:fs'),path=require('node:path'),filename=process.env.QBITS_C_VISUAL_SNAPSHOT;
  fs.mkdirSync(path.dirname(filename),{recursive:true});
  fs.writeFileSync(filename,JSON.stringify({mission:t.missionSnapshot(),workshopProfile:plain(t.getWorkshopProfile()),alphaSettings:plain(t.alphaSettings),physicsHz:1/t.getPhysicsStep(),receipts:{C2:c2,C3:c3}},null,2));
 }
 const construction=owned(t),completedCredits=t.getWorkshopProfile().credits;let firstLoan;
 for(let repeat=0;repeat<2;repeat++){
  assert(t.missionStartChallenge(1));assert.equal(t.missionGoal().cubeUnits,20);
  const loan=ids(t.getMission().production);
  if(firstLoan)assert.deepEqual(loan,firstLoan,'repeating the finite loan reuses its authorized identities');else firstLoan=loan;
  assert(t.getMission().production.every(p=>p.mood.automation.loanId===t.missionGoal().loanId));
  assert.equal(owned(t).length,650,'the challenge lends exactly twenty product cubes');
  const beforeEnergy=energy();
  start(game);const challenge=deliver(game,{seconds:150,batches:1});
  assert.deepEqual(challenge.perSource,[10,10]);assert.deepEqual(owned(t),construction);
  assert.equal(t.getWorkshopProfile().credits,completedCredits+12,'only the first win earns twelve; loan matter and repeats earn zero');
  assert(energy()>0&&energy()<beforeEnergy);
  assert.equal(t.getMission().ledger.completed.length,3);assert.equal(t.getMission().ledger.mode,'challenge');
  assert(t.missionSave().ok);
 }
 assert(t.missionLeaveChallenge());const mainStock=plain(t.getMission().ledger.stock);
 let trial=game;
 for(const level of [2,3]){
  let engine=trial.t;assert(engine.missionStartChallenge(level));
  const loan=ids(engine.getMission().production);
  assert.equal(loan.length,level===2?40:60);
  assert(loan.every(id=>!construction.some(p=>p.id===id)));
  assert.equal(owned(engine).length,construction.length+loan.length);
  assert(engine.missionSave().ok);
  trial=cMission({stored:trial.stored,fresh:false});engine=trial.t;
  assert.deepEqual(ids(engine.getMission().production),loan);
  assert.equal(engine.missionGoal().challengeLevel,level);
  assert.deepEqual(plain(engine.getMission().ledger.stock),mainStock);
  assert.equal(engine.getWorkshopProfile().credits,completedCredits+12);
  assert(engine.missionLeaveChallenge());assert.deepEqual(owned(engine),construction);
  assert(engine.missionStartChallenge(level));assert.deepEqual(ids(engine.getMission().production),loan);
  assert(engine.missionLeaveChallenge());assert.deepEqual(owned(engine),construction);
  assert.equal(engine.getWorkshopProfile().credits,completedCredits+12);
  assert.equal(engine.getMission().ledger.completed.length,3);
 }
});
