'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {plain,cMission,acknowledge,material,completeC1,runUntil}=require('./automation-mission-c-fixture.cjs');

const construction=t=>material(t).filter(p=>p.role==='construction');
const products=t=>t.groups.flatMap(g=>g.parts).filter(p=>p.mood.automation?.role==='product');
function drainSupply(t){while(t.getMission().supplyQueue.length)t.missionTick(.61);}
function stateForReload(t){
 const m=t.getMission();return plain({phase:m.phase,ledger:m.ledger,issued:m.issued,sourceIssued:m.sourceIssued,
  reserve:m.production.map(p=>p.id),batchDelay:m.batchDelay,delivered:m.delivered,firstDelivery:m.firstDelivery,
  trays:t.hubTrays.map(tray=>({id:tray.id,done:tray.done})),mentor:t.getMentor().snapshot()});
}

test('C1 persists between actual batches, grants fifty physical pieces once, and rewinds without paying either delivery again',()=>{
 let initialConstruction,initialIds,productionIds,firstReceipts;
 let game=completeC1({afterFirst(current){
  const {t}=current,m=t.getMission();
  assert.equal(m.ledger.phase,'running');assert.equal(m.ledger.contractIndex,0);
  assert.equal(m.ledger.attempt.acceptedProducts,10);assert.equal(m.ledger.attempt.emittedCubes,10);
  assert.equal(m.production.length,50);assert.equal(products(t).length,0);assert.equal(material(t).length,590);
  assert.equal(t.getWorkshopProfile().credits,42,'first C batch pays ten matter and no completion bonus');
  assert.deepEqual(plain(m.ledger.grantedStock),[]);assert.equal(m.completed,false);
  const checkpoint=m.checkpoints['Prueba independiente'];
  initialIds=[...material(t).map(p=>p.id),...checkpoint.state.production.slice(0,10).map(p=>p.id)].sort((a,b)=>a-b);
  productionIds=checkpoint.state.production.map(p=>p.id);
  initialConstruction=construction(t);firstReceipts=plain(t.getWorkshopProfile());
  assert.equal(initialIds.length,600);assert.equal(new Set(initialIds).size,600);
  assert(t.missionSave().ok);const before=stateForReload(t),inventory=material(t);
  const restored=cMission({stored:current.stored,fresh:false});
  assert.deepEqual(stateForReload(restored.t),before);assert.deepEqual(material(restored.t),inventory);
  assert.equal(restored.t.hubTrays[0].phase,'open','the transient sending animation resumes open while the saved feed delay remains intact');
  assert.deepEqual(plain(restored.t.getWorkshopProfile()),firstReceipts);
  assert.equal(restored.t.getMentor().view().solo,false);assert.equal(restored.t.getMission().invalidated,false);
  acknowledge(restored);restored.cellId=current.cellId;restored.C1beltIds=current.C1beltIds;return restored;
 }}),t=game.t,m=t.getMission();
 assert.equal(m.ledger.contractIndex,0);assert.equal(m.ledger.phase,'contract_complete');assert.equal(m.completed,false);
 assert.deepEqual(plain(m.ledger.grantedStock),['C1-stock']);assert.equal(m.ledger.completed.length,1);
 assert.equal(m.ledger.attempt.emittedCubes,20);assert.equal(m.ledger.attempt.acceptedProducts,20);
 assert.equal(m.production.length,40);assert.equal(products(t).length,0);assert.equal(material(t).length,630);
 assert.deepEqual(Array.from(m.production,p=>p.id),Array.from(productionIds.slice(20)));
 assert.equal(construction(t).length,590);assert.equal(t.getWorkshopProfile().credits,52);
 assert.equal(m.plans.filter(p=>p.id==='saved-reward-assembler').length,1);
 assert.equal(t.assemblerStations().length,0,'the C1 reward is a design, not a free assembled machine');
 const rewarded=material(t),wallet=plain(t.getWorkshopProfile()),ledger=plain(m.ledger);
 const historicalMetrics=plain({firstDelivery:m.firstDelivery,materialUsed:m.materialUsed,materialIds:m.materialIds});
 assert.equal(new Set(rewarded.map(p=>p.id)).size,630);assert(t.ceilingFeeders.every(f=>!f.enabled));
 // A repeated notification of the already processed physical dispatch is
 // idempotent. No invented new batch is used to make progress in this test.
 t.missionDelivered(t.hubTrays.find(tray=>tray.id===m.activeTrayId),{});
 assert.deepEqual(plain(t.getMission().ledger),ledger);assert.deepEqual(material(t),rewarded);
 assert.deepEqual(plain(t.getWorkshopProfile()),wallet);
 assert(t.missionSave().ok);
 const completedReload=cMission({stored:game.stored,fresh:false});
 assert.deepEqual(material(completedReload.t),rewarded);assert.deepEqual(plain(completedReload.t.getMission().ledger),ledger);
 assert.equal(completedReload.t.getMission().ledger.contractIndex,0);assert.equal(completedReload.t.getWorkshopProfile().credits,52);
 assert.equal(completedReload.t.missionStartChallenge(1),false);
 assert(completedReload.t.getMission().checkpoints['Prueba independiente'],'the just-finished contract remains recoverable after reloading');
 game=completedReload;t=game.t;m=t.getMission();
 acknowledge(game);
 assert(t.missionRestoreCheckpoint('Prueba independiente'));
 assert.equal(t.getMission().ledger.phase,'building');assert.deepEqual(plain(t.getMission().ledger.grantedStock),[]);
 assert.deepEqual(material(t).map(p=>p.id),initialIds);assert.deepEqual(construction(t),initialConstruction);
 assert.equal(t.getMission().production.length,60);assert.equal(t.getMission().plans.length,0);
 assert.deepEqual(plain({firstDelivery:t.getMission().firstDelivery,materialUsed:t.getMission().materialUsed,materialIds:t.getMission().materialIds}),historicalMetrics,'recovering an attempt preserves the recorded first delivery and cumulative material use');
 assert.deepEqual(plain(t.getWorkshopProfile()),wallet,'rewind does not rewind earned currency receipts');
 acknowledge(game);assert(t.missionStartAttempt());
 runUntil(t,()=>t.getMission().ledger.phase==='contract_complete');drainSupply(t);
 assert.equal(material(t).length,630);assert.equal(construction(t).length,590);
 assert.deepEqual(plain(t.getMission().ledger.grantedStock),['C1-stock']);assert.equal(t.getMission().plans.length,1);
 assert.deepEqual(plain(t.getWorkshopProfile()),wallet,'both repeated physical batches have durable receipts');
 assert(t.missionNextContract());
 assert.equal(t.getMission().ledger.contractIndex,1);assert.equal(t.getMission().ledger.phase,'building');
 assert.equal(t.missionGoal().cubeUnits,40);assert.equal(t.missionGoal().product,'pair');assert.equal(t.getMission().production.length,40);
 assert(t.ceilingFeeders.every(f=>!f.enabled));assert.equal(t.missionNextContract(),false);
 assert(t.missionSave().ok);const ready=stateForReload(t),ids=material(t);
 const loaded=cMission({stored:game.stored,fresh:false});
 assert.deepEqual(stateForReload(loaded.t),ready);assert.deepEqual(material(loaded.t),ids);
 assert.deepEqual(plain(loaded.t.getWorkshopProfile()),wallet);
});
