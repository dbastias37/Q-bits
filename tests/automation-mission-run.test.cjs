'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {mission,node,acknowledge,census,runUntil,runningMission}=require('./automation-mission-fixture.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));
const products=t=>t.groups.flatMap(g=>g.parts).filter(p=>p.mood.automation?.role==='product');
const constructionIds=t=>census(t).filter(id=>!t.getMission().production.some(p=>p.id===id)&&!products(t).some(p=>p.id===id));
function emissionState(t){
 const m=t.getMission();return {phase:m.phase,delivered:m.delivered,issued:m.issued,queue:m.production.map(p=>p.id),done:t.hubTrays[0].done};
}
function switches(t){
 return plain({belts:t.conveyors.map(c=>({id:c.id,running:c.running,direction:c.direction,rpm:c.rpm})),
  rotors:t.rotors.map(r=>({id:r.id,enabled:r.enabled,rpm:r.rpm,maxTorque:r.maxTorque})),
  cells:t.groups.flatMap(g=>g.parts).filter(t.isExternalBattery).map(p=>({id:p.id,energy:p.mood.energy,enabled:t.externalBatteryState(p).enabled})),
  physics:{...t.settings,gravity:t.world.gravity.y,friction:t.world.defaultContactMaterial.friction,bounce:t.world.defaultContactMaterial.restitution}});
}
function key(game,code){
 game.sandbox.document.dispatchEvent({type:'keydown',code,repeat:false,target:game.t.canvas});
 game.sandbox.document.dispatchEvent({type:'keyup',code,target:game.t.canvas});
}
test('A delivers all four physical batches; reload between the first two preserves stock, IDs, receipts and the one completion reward',()=>{
 let game=runningMission(),t=game.t;
 const initialIds=census(t),stockIds=t.getMission().production.map(p=>p.id),baseIds=constructionIds(t),credits=t.getWorkshopProfile().credits;
 assert.equal(stockIds.length,20);assert.equal(new Set(stockIds).size,20);
 runUntil(t,()=>t.hubTrays[0].done===1,90);
 assert.equal(t.getMission().production.length,15);assert.equal(products(t).length,0);
 assert.equal(t.getMission().delivered,1);assert.equal(t.getWorkshopProfile().credits,credits+5);
 assert.equal(t.missionSave().ok,true);const beforeReload=emissionState(t),beforeIds=census(t),stored=game.stored;
 const firstReceipt=plain(t.getWorkshopProfile().deliveries);
 game=mission({stored,fresh:false});t=game.t;
 assert.deepEqual(plain(emissionState(t)),plain(beforeReload));assert.deepEqual(census(t),beforeIds);
 assert.deepEqual(plain(t.getWorkshopProfile().deliveries),firstReceipt);assert.equal(t.getWorkshopProfile().credits,credits+5);
 assert.deepEqual(constructionIds(t),baseIds);assert.equal(t.getMission().firstDelivery===null,false);
 acknowledge(game);
 for(let ordinal=2;ordinal<=4;ordinal++){
  runUntil(t,()=>t.hubTrays[0].done===ordinal,90);
  assert.equal(t.getMission().delivered,ordinal);assert.equal(t.getMission().production.length,20-ordinal*5);
  assert.equal(products(t).length,0);assert.equal(t.getMission().issued,0);
  assert.equal(t.getMission().invalidated,false);assert.deepEqual(constructionIds(t),baseIds);
  const remaining=stockIds.slice(ordinal*5).sort((a,b)=>a-b);
  assert.deepEqual(Array.from(t.getMission().production,p=>p.id).sort((a,b)=>a-b),Array.from(remaining));
  assert.equal(census(t).length,initialIds.length-ordinal*5);assert.equal(new Set(census(t)).size,census(t).length);
  assert.equal(t.getWorkshopProfile().credits,credits+ordinal*5+(ordinal===4?12:0));
  acknowledge(game);
 }
 assert.equal(t.getMission().completed,true);assert.equal(t.getMission().phase,'complete');
 assert(t.ceilingFeeders.every(f=>!f.enabled));assert.equal(t.getMission().production.length,0);
 const finished=plain(t.getWorkshopProfile()),finalIds=census(t);
 for(let frame=0;frame<1200;frame++)t.stepSimulation(1/120);
 assert.deepEqual(census(t),finalIds);assert.deepEqual(plain(t.getWorkshopProfile()),finished);
 assert.equal(t.missionSave().ok,true);
 const saved=JSON.parse(stored.get('qbits.automation.v1')).slots.A;
 assert.equal(saved.state.completed,true);assert.equal(saved.state.production.length,0);assert.equal(saved.state.delivered,4);
 const progress=JSON.parse(stored.get('qbits.automation.v1'));assert.equal(progress.unlockedC,true);assert(progress.completedAMentor.facts.soloDelivery);
 assert(t.enterAutomationMission('A',{fresh:true}));assert.equal(t.getMission().completed,false);
 assert(t.enterAutomationMission('C',{fresh:true}),'completed A permanently unlocks C even after starting A again');assert.equal(t.getMission().id,'C');assert.notEqual(t.getMentor().view().stepId,'welcome');assert.equal(t.getMentor().view().solo,false);assert.equal(t.getMission().firstDelivery,null);assert.equal(t.getWorkshopProfile().credits,finished.credits);
});

test('inspection and help preserve autonomy; blocked manual controls change nothing, and replaying the first physical delivery cannot pay twice',()=>{
 const game=runningMission(),{t}=game,initialIds=census(t),initialCredits=t.getWorkshopProfile().credits;
 const base=t.rotorPart(t.conveyors[0].baseId);t.setSelected(base);t.setLook({camera:[10,2,10],yaw:0,pitch:0});
 const before=switches(t),beforeEmission=emissionState(t);
 node(game,'mission-error').textContent='';key(game,'KeyE');
 assert.match(node(game,'mission-error').textContent,/Detener y editar/);assert.deepEqual(switches(t),before);
 assert.equal(t.configureConveyor(t.conveyors[0],{direction:-1}),false);
 assert.equal(t.conveyorPanelAction('toggle',{enabled:false}),false);
 assert.equal(t.toggleExternalBattery(game.cellOne,false),false);
 assert.equal(t.setMechanismPower(base.g,false),false);
 for(const name of ['mass','gravity','bounce','force','friction','damping','speed']){
  const input=node(game,name);input.value=Number(t.settings[name])+3;input.dispatchEvent({type:'input'});
 }
 assert.deepEqual(switches(t),before);assert.deepEqual(plain(emissionState(t)),plain(beforeEmission));
 assert.equal(t.getMission().invalidated,false);assert.deepEqual(census(t),initialIds);
 assert(t.selectConveyorLine(t.conveyors[0]));assert(t.conveyors.every(c=>t.conveyorWholeLineSelected(c)));
 t.conveyorPanelSnapshot();assert.equal(t.getMission().invalidated,false);
 const help=t.getMission().helpRequests;node(game,'mission-call').click();
 assert.equal(t.getMission().helpRequests,help+1);assert.equal(t.getMission().phase,'running');
 assert.equal(t.getMission().invalidated,false);acknowledge(game);node(game,'resume').click();
 assert.equal(t.getMission().invalidated,false);
 runUntil(t,()=>products(t).length>0,12);
 const cargo=products(t)[0],hit=t.rotorPart(cargo.id);t.setSelected(hit);t.missionObserve();
 assert.equal(cargo.mood.automation.touched,false);assert(!cargo.mood.hubManual);assert.equal(t.getMission().invalidated,false);
 t.grabQubit({...hit,point:hit.p.clone(),distance:1});assert.equal(t.getHeld(),null);
 assert.equal(cargo.mood.automation.touched,false);assert.equal(t.getMission().invalidated,false);
 runUntil(t,()=>t.hubTrays[0].done===1,90);
 assert.equal(t.getWorkshopProfile().credits,initialCredits+5);const ledger=plain(t.getWorkshopProfile().deliveries);const historic={firstDelivery:t.getMission().firstDelivery,materialUsed:t.getMission().materialUsed,ids:plain(t.getMission().materialIds),firstActive:t.getMission().ledger.telemetry.firstDeliverySeconds};
 assert(t.missionRestoreCheckpoint('Prueba independiente'));
 assert.equal(t.getMission().phase,'building');assert.equal(t.getMission().delivered,0);assert.equal(t.hubTrays[0].done,0);
 assert.equal(t.getMission().production.length,20);assert.deepEqual(census(t),initialIds);
 assert.equal(t.getMission().firstDelivery,historic.firstDelivery);assert.equal(t.getMission().materialUsed,historic.materialUsed);assert.deepEqual(plain(t.getMission().materialIds),historic.ids);assert.equal(t.getMission().ledger.telemetry.firstDeliverySeconds,historic.firstActive);
 assert.equal(game.sandbox.document.body.dataset.missionCurrency,'true','restoring a checkpoint immediately keeps previously earned currency visible');
 assert(node(game,'mission-telemetry').textContent.includes(historic.firstDelivery.toFixed(1)+' s'),'historical timing is visible before another simulation step');
 assert.equal(t.getMentor().snapshot().facts.soloDelivery,null,'the restored mentor still requires a new observed delivery even though its historical timestamp is retained');
 assert.equal(t.getWorkshopProfile().credits,initialCredits+5);assert.deepEqual(plain(t.getWorkshopProfile().deliveries),ledger);
 acknowledge(game);assert(t.missionStartAttempt());runUntil(t,()=>t.hubTrays[0].done===1,90);
 assert.equal(t.getMission().production.length,15);assert.equal(t.getMission().delivered,1);
 assert(t.getMentor().snapshot().facts.soloDelivery,'the repeated physical dispatch provides new teaching evidence without creating a new currency receipt');
 assert.equal(t.getMission().firstDelivery,historic.firstDelivery,'new teaching evidence does not replace the original first-delivery metric');
 assert.equal(t.getWorkshopProfile().credits,initialCredits+5);assert.deepEqual(plain(t.getWorkshopProfile().deliveries),ledger);
 assert.equal(t.missionSave().ok,true);
});
