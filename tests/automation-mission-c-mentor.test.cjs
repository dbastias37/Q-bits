'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {plain,completedAMentor,gameWithHistory,cMission,node,acknowledge,place,suppliedC,placeShelf,material}=require('./automation-mission-c-fixture.cjs');

function connectReservoir(game,reservoir,belt){
 const {t}=game,family=t.families.find(f=>f.items.slice(0,3).length===3&&f.items.slice(0,3).every(i=>i.groups.length===1&&i.groups[0].parts.length===1&&i.groups[0].parts[0].shape==='cube'));
 assert(family);const ids=family.items.slice(0,3).flatMap(i=>i.groups.flatMap(g=>g.parts.map(p=>p.id)));
 assert(t.beginFamilyPlacement(family,'withdraw',3));assert(t.confirmFamilyPlacement({point:t.V(-2,0,-2.5),normal:t.V(0,1,0)}));
 assert(t.beginPowerCable(ids.map(id=>t.rotorPart(id).g)));t.getPowerDraft().from={kind:'reservoir',id:reservoir.id};
 assert(t.finishPowerCable({kind:'part',id:belt.baseId}),node(game,'notice').textContent);
 t.missionObserve();acknowledge(game);assert.equal(t.getMentor().view().stepId,'store_blueprint');return ids;
}

test('the public C entry requires completed A and cannot use the pre-boot fixture bypass',()=>{
 const game=gameWithHistory(),{t}=game;t.story.ready=true;
 const groups=[...t.groups];assert.equal(t.enterAutomationMission('C',{fresh:true}),false);
 assert.equal(t.getMission(),null);assert.deepEqual([...t.groups],groups);
 assert.equal(t.enterAutomationMission('C',{fresh:true,fixture:true,mentor:completedAMentor()}),false);
 assert.equal(t.getMission(),null);assert.match(node(game,'mission-error').textContent,/Completa.*entrega|primero en A/);
 assert.equal(game.stored.has('qbits.automation.v1'),false);
});

test('C resumes the completed A mentor and keeps earned currency known without inventing a first C delivery',()=>{
 const previous=completedAMentor(),game=cMission({mentor:previous}),{t}=game,m=t.getMission(),view=t.getMentor().view();
 assert.equal(previous.solo,true,'A ended with the independent practice');
 assert.equal(view.stepId,'enter_c');assert.equal(view.pendingEvidence,true);assert.equal(view.canSolo,true);assert.equal(view.solo,false,'new C tools restore guided help after independent A');
 assert.equal(m.firstDelivery,null);assert.equal(m.delivered,0);assert.equal(t.getWorkshopProfile().credits,32);
 assert.deepEqual(plain(t.getMentor().snapshot().facts.soloDelivery),previous.facts.soloDelivery);
 assert(view.manual.some(entry=>entry.id==='currency'));
 for(const id of ['dodeca-wallet','tablet-dodeca'])assert.equal(node(game,id).getAttribute('data-locked'),'false',id);
 assert.equal(m.supplyQueue.length,540);assert.equal(m.production.length,60);assert.equal(material(t).length,600);
 acknowledge(game);assert.equal(t.getMentor().view().stepId,'shelf');assert.equal(t.getMentor().view().learningComplete,false);
 for(let i=0;i<200;i++)t.missionTick(.25);
 assert.equal(t.getMentor().view().stepId,'shelf');assert.equal(m.firstDelivery,null);assert.equal(m.delivered,0);assert.equal(t.getMentor().view().hintLevel,1);
 const heldHint=plain(t.getMentor().snapshot());assert.equal(t.getMentor().view().dialogue.hold,true);
 for(let i=0;i<400;i++)t.missionTick(.25);
 assert.deepEqual(plain(t.getMentor().snapshot()),heldHint,'an unread hint is held, neither repeated nor replaced by elapsed time');
 assert(t.missionSave().ok);const restored=cMission({stored:game.stored,fresh:false});
 assert.deepEqual(plain(restored.t.getMentor().snapshot()),heldHint,'reload preserves the held explanation and its hint level');
 const help=m.helpRequests;node(game,'mission-call').click();assert.equal(m.helpRequests,help+1);
 assert.equal(t.getMentor().view().stepId,'shelf');assert.equal(t.getMentor().view().helpVisible,true);
});

test('C learns real shelf, electrical cable, stored design and deployed mechanism while conserving physical inventory',()=>{
 const game=suppliedC(),{t}=game,initial=material(t);
 assert.equal(t.getMentor().view().stepId,'shelf');assert.equal(t.missionPrepare('shelf').ok,true);
 assert.equal(t.getWorkshopProfile().credits,32);assert.equal(t.shelves.length,0);
 t.cancelShelfPlacement();assert.equal(t.getWorkshopProfile().credits,32);assert.deepEqual(material(t),initial);
 const shelf=placeShelf(game);assert.equal(t.getWorkshopProfile().credits,24);assert.equal(t.getMentor().view().stepId,'reservoir');
 assert.equal(t.shelves.length,1);assert.equal(t.missionPrepare('shelf').ok,false,'the included physical equipment is not duplicated by its permanent license');
 const reservoir=place(game,'power-reservoir',0,0,1.8).made;
 assert.equal(t.getWorkshopProfile().credits,0);assert.equal(t.powerReservoirs.length,1);
 t.missionObserve();assert.equal(t.getMentor().view().stepId,'reservoir','mere proximity is not an electrical connection');
 place(game,'conveyor-straight',1,0,0);const first=t.conveyors[0],wireIds=connectReservoir(game,reservoir,first);
 assert.equal(t.powerCables.length,1);assert.deepEqual(Array.from(t.powerCables[0].materials,p=>p.id),Array.from(wireIds));
 assert(!t.powerCables[0].blocked);assert.deepEqual(material(t),initial);
 t.setSelected(t.rotorPart(first.baseId));assert(t.missionStorePlan());acknowledge(game);
 assert.equal(t.getMentor().view().stepId,'deploy_blueprint');assert.equal(t.getMission().plans.length,1);
 const plan=t.getMission().plans[0],physicalBefore=material(t),available=t.missionInventory().length;
 assert.equal(t.getMentor().snapshot().facts.blueprintId,plan.id);assert.deepEqual(material(t),physicalBefore);
 const prepared=t.missionPrepare(plan.id);assert(prepared.ok);assert.equal(prepared.ids.length,30);
 assert.equal(t.conveyors.length,1);assert.equal(t.getMentor().view().stepId,'deploy_blueprint');
 assert(t.updateCreationPlacement({point:t.V(1,0,2.8),normal:t.V(0,1,0)}));assert(t.missionConfirmPlacement(t.getCreationPreview()));
 t.missionCompleteBuilds(.4);assert.equal(t.conveyors.length,1);assert.equal(t.getMentor().view().stepId,'deploy_blueprint');
 t.missionCompleteBuilds(.4);acknowledge(game);
 assert.equal(t.conveyors.length,2);assert.equal(t.missionInventory().length,available-30);
 assert.equal(t.getMentor().view().stepId,'challenge_1');assert.equal(t.getMentor().view().learningComplete,true);
 assert.equal(t.getMentor().view().optional,true);assert.equal(t.getMission().ledger.mode,'contract');
 assert.equal(t.missionStartChallenge(1),false,'optional challenges require completing the main C contracts');
 assert.deepEqual(material(t),initial);assert.equal(t.getWorkshopProfile().credits,0);
 assert(t.missionSave().ok);const saved=JSON.parse(game.stored.get('qbits.automation.v1')).slots.C;
 assert.equal(saved.state.mentor.stepId,'challenge_1');assert.equal(saved.state.mentor.graduated,true);
 const loaded=cMission({stored:game.stored,fresh:false});
 assert.equal(loaded.t.getMentor().view().stepId,'challenge_1');assert.deepEqual(material(loaded.t),initial);
 assert.equal(loaded.t.shelves.length,1);assert.equal(loaded.t.powerReservoirs.length,1);assert.equal(loaded.t.powerCables.length,1);
 assert.equal(loaded.t.getWorkshopProfile().credits,0);assert.equal(loaded.t.getMission().plans[0].id,plan.id);
 assert.equal(loaded.t.missionPrepare('power-reservoir').ok,false);assert.equal(loaded.t.getMission().firstDelivery,null);
 assert(shelf.id>0);
});

test('buying knowledge changes the durable license, never creates an assembler or spends its construction pieces',()=>{
 const game=suppliedC(),{t}=game,before=material(t),available=t.missionInventory().length;
 const purchase=t.missionPrepare('blueprint-assembler');assert(purchase.ok,purchase.error||purchase.message);
 assert.equal(t.getWorkshopProfile().credits,20);assert(t.getWorkshopProfile().unlocks.includes('mission-assembler-plan'));
 assert.equal(t.assemblerStations().length,0);assert.equal(t.blueprints.length,0);assert.equal(t.missionInventory().length,available);
 assert.deepEqual(material(t),before);assert.equal(t.getMentor().view().stepId,'shelf');
 assert.equal(t.missionPrepare('blueprint-assembler').ok,false);assert.equal(t.getWorkshopProfile().credits,20);
 const recipe=t.missionPrepare('assembler');assert(recipe.ok,recipe.message||recipe.error);assert.equal(recipe.ids.length,254);
 assert.equal(t.assemblerStations().length,0);assert.deepEqual(material(t),before,'preparing the physical design reserves existing IDs');
});

test('an invalid C ledger is rejected before changing the current world, mentor or stock',()=>{
 const game=suppliedC(),{t}=game,baseline=material(t),mission=t.getMission(),mentor=t.getMentor(),groups=[...t.groups];
 const broken=t.missionSnapshot();broken.state.ledger.stock.productionAuthorized++;
 assert.throws(()=>t.missionRestoreSnapshot(broken,mission.checkpoints),/válid|contrat|ledger|misión/i);
 assert.equal(t.getMission(),mission);assert.equal(t.getMentor(),mentor);assert.deepEqual([...t.groups],groups);assert.deepEqual(material(t),baseline);
 const missing=t.missionSnapshot();delete missing.state.ledger;
 assert.throws(()=>t.missionRestoreSnapshot(missing,mission.checkpoints),/válid|contrat|ledger|misión/i);
 assert.equal(t.getMission(),mission);assert.deepEqual(material(t),baseline);
});
