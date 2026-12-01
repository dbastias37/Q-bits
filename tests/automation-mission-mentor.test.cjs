'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const plain=value=>JSON.parse(JSON.stringify(value));
const markup=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const walletIds=['dodeca-wallet','tablet-dodeca'];

const {mission,node,acknowledge,place,readyForBattery,createCell,twoCells,joinCells,connectCells,census,disconnectAndReconnect,extendLine,runUntil}=require('./automation-mission-fixture.cjs');

test('A starts with a physical Primordial and finite reserved stock; reading and elapsed time do not complete actions',()=>{
 const game=mission(),{t}=game,m=t.getMission(),ids=census(t);
 assert.equal(t.story.scene,'lab');assert.equal(t.puzzle.active,false);assert.equal(t.getWorkshopBench(),null);
 assert.equal(t.groups.length,1);assert.equal(t.groups[0].parts[0].id,m.guideId);assert.equal(t.groups[0].parts[0].mood.name,'Primordial');
 assert.equal(m.supplyQueue.length,280);assert.equal(m.production.length,20);assert.equal(ids.length,301);assert.equal(new Set(ids).size,ids.length);
 assert.equal(t.getMentor().view().stepId,'welcome');assert.equal(t.getMentor().view().canSolo,false);
 assert.equal(t.missionRepeatSolo(),false);assert.equal(t.missionRequestMaterial(),false);assert.equal(m.supplyRequested,false);
 for(let i=0;i<200;i++)t.missionTick(.25);
 assert.equal(t.getMentor().view().stepId,'welcome');assert.equal(m.elapsed,0);
 acknowledge(game);assert.equal(t.getMentor().view().stepId,'place_table');assert.equal(t.story.dialogue,null);
 const elapsed=m.elapsed;t.missionTick(.25);assert.equal(m.elapsed,elapsed+.25);
 assert.equal(node(game,'mission-talk').disabled,true);node(game,'mission-talk').click();
 assert.equal(t.getMentor().view().stepId,'place_table');assert.deepEqual(census(t),ids);
 for(const id of walletIds){assert(markup.includes('id="'+id+'"'),'wallet selector must exist in the real page');assert.equal(node(game,id).getAttribute('data-locked'),'true');}
 assert(!t.getMentor().view().manual.some(entry=>entry.id==='currency'));
});

test('natural dialogue continuation reveals and advances each line, then releases the hold until a physical action completes',()=>{
 const game=mission(),{t}=game;let lines=0;
 while(t.getMentor().view().canContinue){
  assert(++lines<=4);assert.equal(t.story.dialogue.text,t.getMentor().view().dialogue.text);
  t.advanceDialogue();t.advanceDialogue();
 }
 assert.equal(lines,4);assert.equal(t.getMentor().view().stepId,'place_table');assert.equal(t.story.dialogue,null);
 const elapsed=t.getMission().elapsed;t.missionTick(.25);assert.equal(t.getMission().elapsed,elapsed+.25);
 place(game,'workshop',-2,0,-1);assert.equal(t.getMentor().view().stepId,'receive_material');
 assert.equal(t.story.dialogue.text,t.getMentor().view().dialogue.text,'a real completed action presents the next spoken instruction');
 t.advanceDialogue();t.advanceDialogue();assert.equal(t.story.dialogue,null);
 assert.equal(t.getMentor().view().stepId,'receive_material');assert.equal(t.getMission().supplyRequested,false);
});

test('placing the desk, requesting its one finite lot and completing a real conveyor blueprint advance the corresponding steps',()=>{
 const game=mission(),{t}=game,initial=census(t);acknowledge(game);
 assert.equal(t.missionPrepare('conveyor-straight').ok,false);
 const prepared=t.missionPrepare('workshop');assert(prepared.ok);
 assert.equal(t.getMentor().view().stepId,'place_table');assert.equal(t.getWorkshopBench(),null);
 assert(t.updateCreationPlacement({point:t.V(-2,0,-1),normal:t.V(0,1,0)}));
 assert(t.missionConfirmPlacement(t.getCreationPreview()));assert(t.getWorkshopBench());
 assert.equal(t.getMentor().view().stepId,'receive_material');acknowledge(game);
 assert(t.missionRequestMaterial());assert.equal(t.missionRequestMaterial(),false);
 t.missionTick(.6);assert.equal(t.getMission().supplyQueue.length,230);assert.equal(t.getMentor().view().stepId,'receive_material');
 for(let i=0;i<5;i++)t.missionTick(.6);
 assert.equal(t.missionInventory().length,280);assert.equal(t.getMentor().view().stepId,'first_conveyor');acknowledge(game);
 const recipe=t.missionPrepare('conveyor-straight');assert(recipe.ok);assert.equal(t.conveyors.length,0);
 assert(t.updateCreationPlacement({point:t.V(.58,0,.99),normal:t.V(0,1,0)}));assert(t.missionConfirmPlacement(t.getCreationPreview()));
 assert.equal(t.getMentor().view().stepId,'first_conveyor');assert.equal(t.conveyors.length,0);
 t.missionCompleteBuilds(.4);assert.equal(t.conveyors.length,0);
 t.missionCompleteBuilds(.4);assert.equal(t.conveyors.length,1);assert.equal(t.getMentor().view().stepId,'battery_one');
 assert.equal(t.missionInventory().length,280-recipe.ids.length);
 assert(recipe.ids.every(id=>t.rotorPart(id)));assert.deepEqual(census(t),initial);
 assert.equal(t.getMentor().snapshot().facts.firstBelt,t.conveyors[0].id);
});

test('battery progress requires two different actually converted pieces and a real weld, preserving their IDs and joules',()=>{
 const game=readyForBattery(),{t}=game,initial=census(t),beforeCredits=t.getWorkshopProfile().credits;
 game.cellOne=createCell(game,-.12);assert.equal(t.getMentor().view().stepId,'battery_two');
 const first=t.rotorPart(game.cellOne),energy=first.part.mood.energy*t.externalBatteryCapacity(first.part);
 assert.equal(t.createExternalBattery(game.cellOne,1),false);
 for(let i=0;i<30;i++)t.missionObserve();
 assert.equal(t.getMentor().view().stepId,'battery_two');assert.deepEqual(plain(t.getMentor().snapshot().facts.batteryTwo),[]);
 game.cellTwo=createCell(game,.12);assert.notEqual(game.cellOne,game.cellTwo);
 assert.equal(t.getMentor().view().stepId,'join_batteries');
 const ids=[game.cellOne,game.cellTwo].sort((a,b)=>a-b),pack=joinCells(game);
 assert.deepEqual(Array.from(pack.parts,p=>p.id).sort((a,b)=>a-b),ids);
 assert.equal(t.getMentor().view().stepId,'connect_power');
 assert.equal(t.rotorPart(game.cellOne).part.mood.energy*t.externalBatteryCapacity(t.rotorPart(game.cellOne).part),energy);
 assert.equal(t.getWorkshopProfile().credits,beforeCredits);assert.deepEqual(census(t),initial);
 connectCells(game,pack);assert.equal(t.getMentor().view().stepId,'disconnect_power');
 assert.equal(t.getMentor().snapshot().facts.powerTarget,t.conveyors[0].id);
});

test('disconnecting only half of the learned battery pack does not certify disconnection; both IDs must leave the belt network',()=>{
 const game=twoCells(),{t}=game;connectCells(game,joinCells(game));
 t.detachPart(t.rotorPart(game.cellOne));t.missionObserve();
 const base=t.rotorPart(t.conveyors[0].baseId),component=t.rotorConnectedGroups([base.g]);
 assert(!component.includes(t.rotorPart(game.cellOne).g));assert(component.includes(t.rotorPart(game.cellTwo).g));
 assert.equal(t.getMentor().view().stepId,'disconnect_power');
 t.detachPart(t.rotorPart(game.cellTwo));t.missionObserve();acknowledge(game);
 assert.equal(t.getMentor().view().stepId,'reconnect_power');
 const one=t.rotorPart(game.cellOne),two=t.rotorPart(game.cellTwo);
 const pack=t.weld({source:one.g,target:two.g,position:one.g.body.position.clone(),quaternion:one.g.body.quaternion.clone()});assert(pack);
 connectCells(game,pack);assert.equal(t.getMentor().view().stepId,'left_conveyor');
});

test('a mentor checkpoint restores the matching physical batteries, supply and instructions without overwriting campaign data',()=>{
 const game=twoCells(),{t,stored}=game,m=t.getMission();
 assert(m.checkpoints.batteries_ready);const saved=plain(m.checkpoints.batteries_ready),ids=census(t);
 const campaign='{"level4":true}',lab='existing-bank-slot';stored.set('qbits.campaign.v1',campaign);stored.set('qbits.test-bank-sentinel',lab);
 connectCells(game,joinCells(game));assert.equal(t.getMentor().view().stepId,'disconnect_power');
 m.elapsed=17;m.helpRequests=2;assert(t.missionRestoreCheckpoint('batteries_ready'));
 assert.equal(t.getMentor().view().stepId,saved.state.mentor.stepId);assert.equal(t.getMentor().view().stepId,'join_batteries');
 assert.notEqual(t.rotorPart(game.cellOne).g,t.rotorPart(game.cellTwo).g);
 assert(t.isExternalBattery(t.rotorPart(game.cellOne).part));assert(t.isExternalBattery(t.rotorPart(game.cellTwo).part));
 assert.deepEqual(census(t),ids);assert.equal(t.getMission().elapsed,17);assert.equal(t.getMission().helpRequests,2);assert.equal(t.getMission().retries,1);
 assert.equal(stored.get('qbits.campaign.v1'),campaign);assert.equal(stored.get('qbits.test-bank-sentinel'),lab);
 const persisted=JSON.parse(stored.get('qbits.automation.v1')).slots.A;
 assert.equal(persisted.state.mentor.stepId,'join_batteries');assert.equal(persisted.state.retries,1);
 assert.equal(t.getMentor().view().canSolo,false);
});

test('busy hands suppress idle hints; available help never completes the missing physical task',()=>{
 const game=mission(),{t}=game;acknowledge(game);
 const guide=t.groups[0];t.setHeld({g:guide,part:guide.parts[0],items:[{g:guide}]});
 for(let i=0;i<180;i++)t.missionTick(.25);
 assert.equal(t.getMentor().view().hintLevel,0);assert.equal(t.getMentor().view().stepId,'place_table');
 t.setHeld(null);for(let i=0;i<140;i++)t.missionTick(.25);
 assert.equal(t.getMentor().view().hintLevel,1);assert.equal(t.getMentor().view().stepId,'place_table');
 assert.equal(t.getMentor().view().helpVisible,true);assert.equal(t.getMentor().view().dialogue.source,'hint');
 acknowledge(game);assert.equal(t.getMentor().view().stepId,'place_table');assert.equal(t.getMentor().view().canSolo,false);
});

test('a corrupt mentor checkpoint is rejected before replacing any live physical object or mission state',()=>{
 const game=readyForBattery(),{t}=game;
 const invalid=plain(t.getMission().checkpoints.Inicio);invalid.state.mentor.stepId='invented-step';
 const before=t.missionSnapshot(),m=t.getMission(),groups=[...t.groups],bench=t.getWorkshopBench(),mentor=t.getMentor();
 assert.throws(()=>t.missionRestoreSnapshot(invalid,m.checkpoints),/válid|mentor/i);
 assert.equal(t.getMission(),m);assert.equal(t.getMentor(),mentor);assert.equal(t.getWorkshopBench(),bench);
 assert.deepEqual([...t.groups],groups);assert.deepEqual(plain(t.missionSnapshot()),plain(before));
});

test('real line, HUB demonstrations and independent production unlock currency only on the first accepted delivery',()=>{
 const game=twoCells(),{t}=game,initial=census(t),credits=t.getWorkshopProfile().credits;
 connectCells(game,joinCells(game));disconnectAndReconnect(game);
 assert.equal(t.getMentor().view().stepId,'left_conveyor');extendLine(game,'left');
 assert.equal(t.getMentor().view().stepId,'right_conveyor');extendLine(game,'right');
 assert.equal(t.getMentor().view().stepId,'select_line');
 t.setMultiSelection([]);t.setSelected(null);t.missionObserve();assert.equal(t.getMentor().view().stepId,'select_line');
 assert(t.selectConveyorLine(t.conveyors[0]));acknowledge(game);assert.equal(t.getMentor().view().stepId,'open_hub');
 assert(t.conveyors.every(c=>t.conveyorWholeLineSelected(c)));
 const tray=t.hubTrays[0];t.toggleHubTray(tray);t.missionObserve();assert.equal(tray.phase,'opening');
 assert.equal(t.getMentor().view().stepId,'open_hub');t.tickDeliveryHub(1);t.missionObserve();acknowledge(game);
 assert.equal(t.getMentor().view().stepId,'bad_demo');
 for(const step of ['bad_demo','good_demo','autonomy_demo']){
  assert.equal(t.getMentor().view().stepId,step);assert(t.missionStartDemo());
  runUntil(t,()=>!t.getMission().demo);acknowledge(game);
  assert.equal(t.getWorkshopProfile().credits,credits,'demonstrations cannot pay');
  assert.equal(t.getMission().firstDelivery,null);assert.equal(t.getMission().production.length,20);
  assert.deepEqual(census(t),initial,'demonstrations restore the same physical and reserved IDs');
  for(const id of walletIds)assert.equal(node(game,id).getAttribute('data-locked'),'true');
  assert(!t.getMentor().view().manual.some(entry=>entry.id==='currency'));
 }
 assert.equal(t.getMentor().view().stepId,'independent_delivery');assert.equal(t.getMentor().view().canSolo,true);
 assert(t.missionRepeatSolo());assert.equal(t.getWorkshopBench(),null);assert.equal(t.conveyors.length,0);
 assert.equal(t.getMission().supplyQueue.length,280);assert.equal(t.getMentor().view().stepId,'independent_delivery');
 assert.equal(t.missionStartAttempt(),false,'independent attempt still needs a physical installation');acknowledge(game);
 place(game,'workshop',-2,0,-1);assert(t.missionRequestMaterial());for(let i=0;i<6;i++)t.missionTick(.6);
 place(game,'conveyor-straight',.58,0,.99);game.cellOne=createCell(game,-.12);game.cellTwo=createCell(game,.12);
 connectCells(game,joinCells(game));extendLine(game,'left');extendLine(game,'right');
 for(const id of [game.cellOne,game.cellTwo])assert(t.toggleExternalBattery(id,true));
 assert(t.setMechanismPower(t.rotorPart(t.conveyors[0].baseId).g,true));assert(t.conveyors.every(c=>c.running));
 t.toggleHubTray(t.hubTrays[0]);t.tickDeliveryHub(1);assert(t.missionStartAttempt());
 runUntil(t,()=>t.hubTrays[0].phase==='pulse',150);
 assert.equal(t.hubInspect(t.hubTrays[0]),'');assert.equal(t.hubLoad(t.hubTrays[0]).items.length,5);
 assert.equal(t.getMission().firstDelivery,null);assert.equal(t.getMentor().view().stepId,'independent_delivery');
 // A valid receipt at clock zero is a delivery, not an absent timestamp.
 t.getMission().elapsed=0;t.tickDeliveryHub(1);
 assert.equal(t.hubTrays[0].done,1);assert.equal(t.getMission().firstDelivery,0);
 assert.equal(t.getMentor().view().stepId,'currency');assert.equal(t.getWorkshopProfile().credits,credits+5);
 for(const id of walletIds)assert.equal(node(game,id).getAttribute('data-locked'),'false');
 assert(t.getMentor().view().manual.some(entry=>entry.id==='currency'));
 assert(t.getMentor().snapshot().facts.soloDelivery.autonomous);
 assert.equal(t.getMission().production.length,15);assert.equal(t.getMission().delivered,1);
 assert.equal(t.missionSave().ok,true,'a receipt must leave a serializable checkpoint');
 const saved=JSON.parse(game.stored.get('qbits.automation.v1')).slots.A;
 assert.equal(saved.state.firstDelivery,0);assert.equal(saved.state.mentor.stepId,'currency');
});
