'use strict';
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const minerals=require('../assets/js/mineral-farm.js');
// Integration fixtures use the same placement validator, finite inventory,
// workshop conversion and welding functions as play. No mentor action is
// completed by emitting a fabricated tutorial event.
function mission(options={}){
 const stored=options.stored||new Map();
 const game=createGame({graphics:false,storage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,String(value))}});
 const {t,sandbox}=game;
 t.story.ready=true;sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;
 t.missionInitUI();assert(t.enterAutomationMission('A',{fresh:options.fresh!==false}));
 return {...game,stored};
}
function node(game,id){return game.sandbox.document.getElementById(id);}
function acknowledge(game){
 let guard=0;
 while(game.t.getMentor().view().canContinue){assert(++guard<40,'dialogue must reach a real action');node(game,'mission-talk').click();}
}
function place(game,id,x,y,z){
 const {t}=game,result=t.missionPrepare(id);assert(result.ok,result.error||result.reason);
 assert(t.updateCreationPlacement({point:t.V(x,y,z),normal:t.V(0,1,0)}),t.getCreationPreview()?.reason);
 const preview=t.getCreationPreview(),made=t.missionConfirmPlacement(preview);assert(made,id+' must place');
 t.missionCompleteBuilds(1);return {made,ids:[...result.ids]};
}
function firstMineralTrade(game){
 const {t}=game;
 assert(t.missionRequestMaterial());assert(t.farmDesignate(t.V(0,0,-1.55)));
 const f=t.getFarm();
 for(let frame=0;frame<(minerals.duration+65)*60;frame++){
  if(t.navigationJobs.size)game.navigationUntilIdle();
  t.stepSimulation(1/60);
  if(f.phase!=='harvest')continue;
  if(f.order==='manual')assert(t.farmChooseOrder('edge'));
  for(const c of [...t.cargos])if(c.mineral&&Math.hypot(c.body.position.x-f.x,c.body.position.z-f.z)>.70&&t.getFarmWork()?.cargo!==c){
   assert(t.farmPick(c));assert(t.farmDeposit(c));
  }
  const kind=Object.keys(f.bins).find(k=>f.bins[k]>=4);
  if(kind){assert(t.farmSell(kind));return minerals.ores[kind].reward;}
 }
 assert.fail('the first physical harvest did not reach the handoff');
}
function readyForBattery(){
 const game=mission(),{t}=game;acknowledge(game);
 place(game,'workshop',-2,0,-1);acknowledge(game);
 firstMineralTrade(game);acknowledge(game);
 const belt=place(game,'conveyor-straight',.58,0,.99);acknowledge(game);
 assert.equal(t.getMentor().view().stepId,'battery_one');return {...game,belt};
}
function createCell(game,offset){
 const {t}=game,p=t.getWorkshopBench().p;
 const {made}=place(game,'construction-cube',p.x+offset,p.y,p.z),id=made.parts[0].id;
 assert.equal(t.batteryWorkshopCheck(id,1),'');assert(t.createExternalBattery(id,1));acknowledge(game);return id;
}
function twoCells(){
 const game=readyForBattery();game.cellOne=createCell(game,-.12);game.cellTwo=createCell(game,.12);
 assert.equal(game.t.getMentor().view().stepId,'join_batteries');return game;
}
function joinCells(game){
 const {t}=game,one=t.rotorPart(game.cellOne),two=t.rotorPart(game.cellTwo);
 const joined=t.weld({source:two.g,target:one.g,position:one.g.body.position.vadd(t.V(.09,0,0)),quaternion:two.g.body.quaternion.clone()});
 assert(joined,'the two physical batteries must weld');t.missionObserve();acknowledge(game);return joined;
}
function connectCells(game,pack){
 const {t}=game,base=t.rotorPart(t.conveyors[0].baseId);
 const joined=t.weld({source:pack,target:base.g,position:base.p.vadd(t.V(.045,0,-.09)),quaternion:pack.body.quaternion.clone()});
 assert(joined,'the same physical pack must weld to the belt');t.missionObserve();acknowledge(game);return joined;
}
function census(t){
 const m=t.getMission();
 return [...t.groups.flatMap(g=>g.parts),...t.families.flatMap(f=>f.items.flatMap(item=>item.groups.flatMap(g=>g.parts))),...m.production,...m.supplyQueue,...(m.shopStock||[])]
  .map(p=>p.id).sort((a,b)=>a-b);
}
function disconnectAndReconnect(game){
 const {t}=game;t.detachPart(t.rotorPart(game.cellOne));t.detachPart(t.rotorPart(game.cellTwo));t.missionObserve();acknowledge(game);
 const one=t.rotorPart(game.cellOne),two=t.rotorPart(game.cellTwo);
 const pack=t.weld({source:one.g,target:two.g,position:one.g.body.position.clone(),quaternion:one.g.body.quaternion.clone()});assert(pack);
 connectCells(game,pack);
}
function extendLine(game,kind){
 const {t}=game,previous=t.conveyors.at(-1),port=t.conveyorPortWorld(previous,'exit');
 assert(t.missionPrepare('conveyor-'+kind).ok);t.keys.add('ShiftLeft');
 try{assert(t.updateCreationPlacement({point:port.p.clone(),normal:t.V(0,1,0)}),t.getCreationPreview()?.reason);}
 finally{t.keys.delete('ShiftLeft');}
 assert.equal(t.getCreationPreview().link,previous.baseId);
 assert(t.missionConfirmPlacement(t.getCreationPreview()));t.missionCompleteBuilds(1);
 acknowledge(game);t.missionObserve();acknowledge(game);return t.conveyors.at(-1);
}
function runUntil(t,condition,seconds=60){
 for(let frame=0;frame<seconds*120&&!condition();frame++)t.stepSimulation(1/120);
 assert(condition(),'the real simulation did not reach its expected state in '+seconds+' seconds');
}

function completePractice(){
 const game=twoCells(),{t}=game;connectCells(game,joinCells(game));disconnectAndReconnect(game);
 extendLine(game,'left');extendLine(game,'right');assert(t.selectConveyorLine(t.conveyors[0]));acknowledge(game);
 t.toggleHubTray(t.hubTrays[0]);t.tickDeliveryHub(1);t.missionObserve();acknowledge(game);
 for(const step of ['bad_demo','good_demo','autonomy_demo']){
  assert.equal(t.getMentor().view().stepId,step);assert(t.missionStartDemo());
  runUntil(t,()=>!t.getMission().demo);acknowledge(game);
 }
 assert.equal(t.getMentor().view().stepId,'independent_delivery');assert(t.missionRepeatSolo());acknowledge(game);return game;
}
function buildIndependentLine(game){
 const {t}=game;place(game,'workshop',-2,0,-1);assert(t.missionRequestMaterial());
 for(let i=0;i<6;i++)t.missionTick(.6);
 place(game,'conveyor-straight',.58,0,.99);game.cellOne=createCell(game,-.12);game.cellTwo=createCell(game,.12);
 connectCells(game,joinCells(game));extendLine(game,'left');extendLine(game,'right');
 for(const id of [game.cellOne,game.cellTwo])assert(t.toggleExternalBattery(id,true));
 assert(t.setMechanismPower(t.rotorPart(t.conveyors[0].baseId).g,true));assert(t.conveyors.every(c=>c.running));
 t.toggleHubTray(t.hubTrays[0]);t.tickDeliveryHub(1);t.missionObserve();acknowledge(game);return game;
}
function runningMission(){
 const game=buildIndependentLine(completePractice());assert(game.t.missionStartAttempt());return game;
}
module.exports={mission,node,acknowledge,place,firstMineralTrade,readyForBattery,createCell,twoCells,joinCells,connectCells,census,disconnectAndReconnect,extendLine,runUntil,completePractice,buildIndependentLine,runningMission};
