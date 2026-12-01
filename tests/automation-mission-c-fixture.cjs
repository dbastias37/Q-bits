'use strict';
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const Mentor=require('../assets/js/mentor-tutorial.js');
const Workshop=require('../assets/js/workshop.js');
const Missions=require('../assets/js/automation-missions.js');
const plain=value=>JSON.parse(JSON.stringify(value));

// Explicit prior-history fixture. This constructs a valid completed A mentor
// with the public pure model; every action tested AFTER entering C uses game
// operations. It is never installed in the user-facing application.
function completedAMentor(){
 const mentor=Mentor.create();
 const actions=[
  ['table_placed',{tableId:'workbench'}],['material_received',{count:280}],
  ['conveyor_placed',{moduleId:100,kind:'straight'}],['battery_created',{partIds:[1001]}],['battery_created',{partIds:[1002]}],
  ['batteries_joined',{partIds:[1001,1002]}],['battery_connected',{partIds:[1001,1002],targetId:100}],
  ['battery_disconnected',{partIds:[1001,1002],targetId:100}],['battery_connected',{partIds:[1001,1002],targetId:100}],
  ['conveyor_placed',{moduleId:200,kind:'left'}],['conveyors_connected',{moduleIds:[100,200]}],
  ['conveyor_placed',{moduleId:300,kind:'right'}],['conveyors_connected',{moduleIds:[200,300]}],
  ['line_selected',{moduleIds:[100,200,300],arrowsVisible:true}],['hub_opened',{trayId:'A-hub',open:true}],
  ['demo_manual_rejected',{reason:'manual',demo:true}],['demo_autonomous_accepted',{autonomous:true,demo:true}],
  ['autonomy_demonstrated',{autonomous:true,demo:true}],
  ['solo_delivery',{autonomous:true,demo:false,deliveryId:'A1:1',attemptId:'A-A1-attempt-1'}],
  ['order_completed',{missionId:'A',orderId:'automation-A',autonomous:true}]
 ];
 for(const [type,payload]of actions){if(type==='solo_delivery')assert(mentor.solo().ok);while(mentor.view().canContinue)assert(mentor.next().ok);assert(mentor.event(type,payload).matched,type);}
 const saved=mentor.snapshot();assert(Mentor.validState(saved));assert.equal(saved.stepId,'enter_c');assert.equal(saved.graduated,false);return saved;
}
function walletForCompletedA(extra=0){
 let profile=Workshop.awardDelivery(null,{key:'automation:A:contract:0',ordinal:4,matter:20}).profile;
 profile=Workshop.awardMission(profile,'automation:A:contract:0').profile;
 if(extra)profile=Workshop.awardDelivery(profile,{key:'fixture:prior-earned-material',ordinal:1,matter:extra}).profile;
 assert.equal(profile.credits,32+extra);return profile;
}
function gameWithHistory({extra=0,stored=new Map()}={}){
 if(!stored.has('qbits.workshop.v1'))stored.set('qbits.workshop.v1',JSON.stringify(walletForCompletedA(extra)));
 const game=createGame({graphics:false,storage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,String(value))}});
 game.sandbox.document.body.dataset.booting='false';game.sandbox.document.pointerLockElement=game.t.canvas;game.t.missionInitUI();
 return {...game,stored};
}
function cMission(options={}){
 const game=gameWithHistory(options),{t}=game;t.story.ready=false;
 assert(t.enterAutomationMission('C',{fresh:options.fresh!==false,fixture:true,mentor:options.mentor||completedAMentor()}));
 t.story.ready=true;return game;
}
function node(game,id){return game.sandbox.document.getElementById(id);}
function acknowledge(game){let guard=0;while(game.t.getMentor().view().canContinue){assert(++guard<40);node(game,'mission-talk').click();}}
function place(game,id,x,y,z){
 const {t}=game,quote=t.missionPrepare(id);assert(quote.ok,quote.message||quote.error||id);
 assert(t.updateCreationPlacement({point:t.V(x,y,z),normal:t.V(0,1,0)}),t.getCreationPreview()?.reason);
 const made=t.missionConfirmPlacement(t.getCreationPreview());assert(made,id);t.missionCompleteBuilds(1);return {made,quote};
}
function suppliedC(options={}){
 const game=cMission(options),{t}=game;acknowledge(game);place(game,'workshop',-2,0,0);
 assert(t.missionRequestMaterial());for(let i=0;i<11;i++)t.missionTick(.61);
 assert.equal(t.getMission().supplyQueue.length,0);assert.equal(t.missionInventory().length,540);return game;
}
function placeShelf(game){
 const {t}=game,quote=t.missionPrepare('shelf');assert(quote.ok,quote.message||quote.error);
 assert(t.updateShelfPlacement({p:t.V(0,1.5,-4),q:t.Q(),normal:t.V(0,0,1),wall:'north'}),t.getShelfPreview()?.reason);
 const shelf=t.confirmShelfPlacement();assert(shelf);acknowledge(game);return shelf;
}
function material(t){
 const m=t.getMission();
 return [...t.groups.flatMap(g=>g.parts),...t.families.flatMap(f=>f.items.flatMap(item=>item.groups.flatMap(g=>g.parts))),
  ...t.shelves.flatMap(s=>s.cells.flatMap(c=>c.items.flatMap(i=>i.groups.flatMap(g=>g.parts)))),...t.powerCables.flatMap(c=>c.materials),...m.supplyQueue,...(m.shopStock||[]),...m.production]
  .filter(p=>p.mood?.automation?.mission===m.id)
  .map(p=>({id:p.id,shape:p.shape,weight:p.weight,role:p.mood.automation.role,loanId:p.mood.automation.loanId||null}))
  .sort((a,b)=>a.id-b.id);
}
function modelEvent(state,type,payload={}){const result=Missions.event(state,type,payload);assert(result.ok,result.reason+' '+result.message);return result;}
function finishModelContract(state){
 state=modelEvent(state,'start_attempt').state;const goal=Missions.currentGoal(state),effects=[];
 state=modelEvent(state,'production_emitted',{attemptId:state.attempt.id,count:goal.cubeUnits}).state;
 for(let batch=1;batch<=goal.batches;batch++){
  const result=modelEvent(state,'batch_accepted',{attemptId:state.attempt.id,receiptId:goal.id+':'+batch,product:goal.product,products:goal.productsPerBatch,autonomous:true});
  state=result.state;effects.push(...result.effects);
 }
 return {state,effects};
}
function extendLine(game,kind){
 const {t}=game,previous=t.conveyors.at(-1),port=t.conveyorPortWorld(previous,'exit'),quote=t.missionPrepare('conveyor-'+kind);
 assert(quote.ok,quote.message||quote.error);t.keys.add('ShiftLeft');
 try{assert(t.updateCreationPlacement({point:port.p.clone(),normal:t.V(0,1,0)}),t.getCreationPreview()?.reason);}finally{t.keys.delete('ShiftLeft');}
 assert.equal(t.getCreationPreview().link,previous.baseId);assert(t.missionConfirmPlacement(t.getCreationPreview()));t.missionCompleteBuilds(1);return t.conveyors.at(-1);
}
function runUntil(t,condition,seconds=270){
 const dt=t.getPhysicsStep();for(let frame=0;frame<seconds/dt&&!condition();frame++)t.stepSimulation(dt);
 assert(condition(),'the real C pipeline did not reach the expected state in '+seconds+' seconds');
}
function startC1(options={}){
 const game=suppliedC(options),{t}=game;t.applyPreferences({physicsHz:60});
 const kinds=['straight','straight','straight','right','straight','left','straight'];
 place(game,'conveyor-'+kinds[0],-1.04,0,-2.97);
 for(const kind of kinds.slice(1))extendLine(game,kind);
 const first=t.conveyors[0],bench=t.getWorkshopBench().p,cell=place(game,'construction-cube',bench.x,bench.y,bench.z).made,id=cell.parts[0].id;
 assert(t.createExternalBattery(id,1));const base=t.rotorPart(first.baseId),destination=base.p.clone();destination.y+=.09;
 assert(t.weld({source:cell,target:base.g,position:destination,quaternion:cell.body.quaternion.clone()}));
 assert(t.toggleExternalBattery(id,true));assert(t.setMechanismPower(t.rotorPart(first.baseId).g,true));
 const tray=t.hubTrays.find(tray=>tray.id===t.getMission().activeTrayId);t.toggleHubTray(tray);t.tickDeliveryHub(1);acknowledge(game);
 assert(t.missionStartAttempt());assert(t.conveyors.every(c=>c.running));
 game.cellId=id;game.C1beltIds=t.conveyors.map(c=>c.id);return game;
}
function completeC1(options={}){
 let game=startC1(options),t=game.t;
 runUntil(t,()=>t.getMission().ledger.attempt.acceptedProducts===10);
 if(options.afterFirst){const next=options.afterFirst(game);if(next){game=next;t=next.t;}}
 runUntil(t,()=>t.getMission().ledger.phase==='contract_complete');
 assert.equal(t.getMission().ledger.completed[0].contractId,'C1');
 while(t.getMission().supplyQueue.length)t.missionTick(.61);
 assert.equal(material(t).length,630);return game;
}
module.exports={Mentor,Workshop,Missions,plain,completedAMentor,walletForCompletedA,gameWithHistory,cMission,node,acknowledge,place,suppliedC,placeShelf,material,modelEvent,finishModelContract,extendLine,runUntil,startC1,completeC1};
