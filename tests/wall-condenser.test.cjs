'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('./game-harness.cjs');
const {mission, acknowledge, place} = require('./automation-mission-fixture.cjs');
const rules = require('../assets/js/mineral-farm.js');
const plain = value => JSON.parse(JSON.stringify(value));

function bank() {
  const game = createGame({graphics:false}), {t,sandbox} = game;
  t.clearNarrativeScene();
  Object.assign(t.story, {ready:true, started:true, mode:'playing', scene:'lab', phase:'idle'});
  sandbox.document.body.dataset.booting = 'false';
  sandbox.document.pointerLockElement = t.canvas;
  t.missionInitUI();
  return game;
}
function north(t,x,y=1.15) {
  return {mount:'north',point:t.V(x,y,-t.room.length/2)};
}
function install(t, hit) {
  assert.ok(t.startCreationTool('quick-condenser'));
  const preview = t.farmWallPreview(hit);
  assert.ok(preview.valid, preview.reason);
  assert.ok(t.farmDesignateWall(preview.fixture));
  return t.farmBeds().at(-1);
}
function tick(t,seconds) {
  for(let i=0; i<Math.round(seconds*60); i++)t.farmTick(1/60);
}
function workers(t,bed) {
  return Array.from({length:4},(_,i)=>{
    const g=t.addQubit([i*.25,.05,-2]);
    assert.ok(t.farmWallInsertWorker(bed,i,g));
    return g;
  });
}
function reloadBank(t) {
  const save=plain(t.saveLab());
  assert.ok(rules.valid(save.mineralFarm,save), 'the generated snapshot must pass its own validator');
  t.clearNarrativeScene();
  t.story.scene='campaign';
  t.story.lab=t.hydrateLabSnapshot(save);
  t.enterLab(false);
  return t.farmBeds();
}
const ids=items=>Array.from(items,item=>item.id);
function collect(t,bed,all=false) {
  assert.ok(t.farmWallCollect(bed,all));
  return t.getFarm().pocket;
}

test('discharge passes behind the receiver, lands flat and keeps each slot through partial collection and save',()=>{
  const cab=rules.cabinet;
  for(let slot=0;slot<5;slot++){
    for(let i=0;i<=140;i++){
      const p=cab.dropPose(slot,i/100);
      assert.ok(p.y-p.side/2>=cab.outletFloor-1e-8);
      if(p.y<-.14&&p.y>-.47)assert.ok(p.z+p.side*.87<-.087,'the whole turning cube clears the receiver');
    }
    const end=cab.dropPose(slot,1.25),rest=cab.dropSlot(slot);
    for(const axis of ['x','y','z'])assert.ok(Math.abs(end[axis]-rest[axis])<1e-8);
    assert.equal(end.spin,0);assert.ok(Math.abs(end.y-end.side/2-cab.outletFloor)<1e-8);
  }
  const {t}=bank(),bed=install(t,north(t,0));workers(t,bed);
  tick(t,61.4);assert.ok(t.farmWallCollect(bed,false,2));
  const [saved]=reloadBank(t);
  assert.deepEqual(Array.from(saved.dispenser,ore=>ore.slot),[0,1,3,4]);
  const legacy=plain(t.saveLab());delete legacy.mineralFarm.autoCycle;
  for(const ore of legacy.mineralFarm.dispenser)delete ore.slot;
  assert.ok(rules.valid(legacy.mineralFarm,legacy));
  t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(legacy);t.enterLab(false);
  assert.equal(t.getFarm().autoCycle,false);
  assert.deepEqual(Array.from(t.getFarm().dispenser,ore=>ore.slot),[0,1,2,3]);
  const invalid=plain(t.saveLab());invalid.mineralFarm.dispenser[1].slot=0;
  assert.equal(rules.valid(invalid.mineralFarm,invalid),false);
});

test('automatic and single-batch neighbors keep independent modes, receipts and identities across a reload',()=>{
  const {t,sandbox}=bank(),receipt=()=>sandbox.document.getElementById('farm-pocket-receipt').textContent;
  let left=install(t,north(t,-2)),right=install(t,north(t,2));
  workers(t,left);workers(t,right);left.rolls.fill('gold');right.rolls.fill('copper');
  assert.equal(right.autoCycle,false);assert.ok(t.farmWallSetAutomatic(left,true));
  tick(t,60.5);const firstIds=ids(left.dispenser),manualIds=ids(right.dispenser);
  assert.equal(firstIds.length,5);assert.equal(t.getFarm().pocket?.ores.length||0,0);
  [left,right]=reloadBank(t);assert.equal(left.autoCycle,true);assert.equal(right.autoCycle,false);
  tick(t,1.2);assert.deepEqual(ids(left.pocket.ores),firstIds);
  assert.equal(left.phase,'charging');assert.equal(right.phase,'harvest');
  assert.deepEqual(ids(right.dispenser),manualIds);assert.match(receipt(),/Al inventario · \+5 Oro/);
  const firstSlot=sandbox.document.getElementById('farm-pocket-items').children[0];
  assert.equal(left.pocket.selected,'gold');assert.equal(firstSlot.children[2].textContent,'5');
  assert.equal(sandbox.document.getElementById('pocket-hand').hidden,false);
  for(let i=0;i<4;i++)assert.ok(t.farmWallDock(left,i));
  tick(t,4);const paid=ids(left.pocket.qbits);
  assert.equal(paid.length,15);assert.equal(new Set(paid).size,15);assert.equal(left.available,0);
  assert.match(receipt(),/\+15 Q-bits/);
  tick(t,60);assert.equal(left.round,2);assert.equal(left.pocket.ores.length,6);
  assert.equal(right.round,1);assert.deepEqual(ids(right.dispenser),manualIds);
  assert.ok(t.farmWallSetAutomatic(left,false));tick(t,62);
  assert.equal(left.round,3);assert.equal(left.phase,'harvest');assert.equal(left.dispenser.length,5);
  tick(t,61);assert.equal(left.round,3);assert.equal(right.round,1);
  assert.ok(t.farmWallCollect(right,true));assert.match(receipt(),/\+5 Cobre/);
  tick(t,3.2);assert.equal(receipt(),'');
  [left,right]=reloadBank(t);assert.equal(left.autoCycle,false);assert.deepEqual(ids(left.pocket.qbits),paid);
});

test('a full inventory holds automatic output in the chute and picks up only what fits until it can restart',()=>{
  const {t}=bank(),bed=install(t,north(t,0));workers(t,bed);bed.rolls.fill('silver');
  t.farmWallSetAutomatic(bed,true);tick(t,60.25);const batch=ids(bed.dispenser);
  for(let i=0;i<1998;i++)assert.ok(t.farmPocketReceiveOre({id:5000+i,kind:'silver',bed:0}));
  tick(t,2);assert.equal(bed.phase,'harvest');assert.deepEqual(ids(bed.dispenser),batch.slice(2));
  assert.deepEqual(ids(bed.pocket.ores.slice(-2)),batch.slice(0,2));assert.equal(bed.pocket.ores.length,2000);
  tick(t,62);assert.equal(bed.round,1);assert.deepEqual(ids(bed.dispenser),batch.slice(2));
  bed.pocket.ores.splice(0,3);tick(t,.3);
  assert.equal(bed.phase,'charging');assert.equal(bed.dispenser.length,0);
  assert.deepEqual(ids(bed.pocket.ores.slice(-5)),batch);
});

test('wall fixtures reject the floor and a second machine in the same space; each installed machine survives reload',()=>{
  const {t}=bank();
  assert.ok(t.startCreationTool('quick-condenser'));
  assert.equal(t.farmWallPreview({mount:'floor',point:t.V(0,0,0)}).valid,false);
  const first=t.farmWallPreview(north(t,-2));
  assert.ok(first.valid,first.reason);assert.ok(t.farmDesignateWall(first.fixture));
  assert.ok(t.startCreationTool('quick-condenser'));
  assert.equal(t.farmWallPreview(north(t,-2)).valid,false);
  const second=t.farmWallPreview(north(t,-2+rules.cabinet.width+.09,1.23));
  assert.equal(second.fixture.v,first.fixture.v);
  assert.equal(second.fixture.u,first.fixture.u+rules.cabinet.width);
  assert.ok(second.valid,second.reason);assert.ok(t.farmDesignateWall(second.fixture));
  install(t,{mount:'west',point:t.V(-t.room.width/2,1.15,2)});
  install(t,{mount:'south',point:t.V(0,1.15,t.room.length/2)});
  assert.equal(t.startCreationTool('quick-condenser'),false);
  assert.equal(t.getFarmZone(),null);
  assert.equal(t.farmBeds().length,4);
  const before=plain(t.farmBeds().map(b=>t.farmWallPoint(b,0,0,0)));
  assert.deepEqual(plain(reloadBank(t).map(b=>t.farmWallPoint(b,0,0,0))),before);
});

test('charging needs four distinct manually inserted Q-bits, stops while paused and resumes its original draw',()=>{
  const {t,sandbox}=bank();
  const left=install(t,north(t,-2)),right=install(t,north(t,2));
  const existing=Array.from({length:4},(_,i)=>t.addQubit([.3*i,.05,-2]));
  tick(t,2);
  assert.ok(left.crew.every(id=>id===null));
  assert.equal(left.time,0);
  for(let i=0;i<3;i++)assert.ok(t.farmWallInsertWorker(left,i,existing[i]));
  assert.equal(t.farmWallInsertWorker(right,0,existing[1]),false,'one physical Q-bit cannot drive two machines');
  assert.equal(t.farmWallInsertWorker(left,0,existing[3]),false);
  tick(t,1);assert.equal(left.time,0);
  assert.ok(t.farmWallInsertWorker(left,3,existing[3]));
  tick(t,12);const at=left.time;
  assert.ok(at>11.9 && at<=12.01);
  const draw=plain(left.rolls),crew=plain(left.crew);
  t.story.mode='pause';tick(t,2);t.story.mode='playing';
  sandbox.document.hidden=true;tick(t,2);sandbox.document.hidden=false;
  assert.equal(left.time,at);assert.equal(right.time,0);
  const [loaded,other]=reloadBank(t);
  assert.deepEqual(plain(loaded.crew),crew);assert.deepEqual(plain(loaded.rolls),draw);
  assert.ok(Math.abs(loaded.time-at)<1e-8);
  tick(t,47);assert.equal(loaded.dispenser.length,0);
  tick(t,1.1);assert.equal(loaded.round,1);assert.equal(other.round,0);
  assert.deepEqual(Array.from(loaded.dispenser,o=>o.kind),draw);
  assert.equal(new Set(ids(loaded.dispenser)).size,5);
  tick(t,2);assert.equal(loaded.dispenser.length,5);
  const after=reloadBank(t)[0];assert.equal(after.dispenser.length,5);assert.equal(after.round,1);
});

test('a mixed harvest goes through the hand, eight front sockets and one payout without leaking to the adjacent machine',()=>{
  const {t}=bank();let left=install(t,north(t,-2)),right=install(t,north(t,2));
  workers(t,left);left.rolls=['ruby','gold','ruby','ruby','ruby'];
  tick(t,61.4);
  const originals=ids(left.dispenser);assert.equal(originals.length,5);
  const pocket=collect(t,left,true);assert.equal(left.dispenser.length,0);
  assert.deepEqual(ids(pocket.ores).sort(),originals.sort());
  assert.equal(t.farmWallCollect(left),false);
  for(const [slot,kind] of [[0,'ruby'],[4,'gold'],[7,'ruby'],[3,'ruby']]){
    t.farmPocketSelect(kind);assert.ok(t.farmWallDock(left,slot));
  }
  assert.equal(left.tray.slots.length,8);assert.equal(left.tray.phase,'loading');
  assert.ok(right.tray.slots.every(k=>k===null));assert.equal(right.rewardQueue.length,0);
  t.farmPocketSelect('ruby');
  assert.equal(t.farmWallDock(left,4),false,'a rejected deposit keeps its inventory record');
  assert.equal(pocket.ores.length,1);
  assert.ok(t.farmWallDock(left,1));assert.equal(left.tray.phase,'match');
  tick(t,1);[left,right]=reloadBank(t);tick(t,3);
  assert.equal(left.sold.ruby,1);assert.equal(left.rewardQueue.length,25);assert.equal(right.rewardQueue.length,0);
  assert.equal(left.tray.slots[4],'gold');assert.equal(left.tray.slots.filter(Boolean).length,1);
  const rewards=ids(left.rewardQueue);assert.equal(new Set(rewards).size,25);
  [left]=reloadBank(t);tick(t,10);assert.deepEqual(ids(left.rewardQueue),rewards);
  assert.deepEqual(ids(collect(t,left).qbits),[rewards[0]]);
  [left]=reloadBank(t);
  assert.deepEqual(ids(left.rewardQueue),rewards.slice(1));assert.deepEqual(ids(left.pocket.qbits),rewards.slice(0,1));
  assert.deepEqual(ids(collect(t,left,true).qbits),rewards);
  assert.equal(t.farmWallCollect(left),false);
  const forged=plain(t.saveLab());
  forged.mineralFarm.rewardQueue.push(plain(left.pocket.qbits[0]));forged.mineralFarm.available++;
  assert.equal(rules.valid(forged.mineralFarm,forged),false,'an outlet and inventory cannot both own the same reward ID');
  t.setLook({camera:[2,1,2],yaw:0,pitch:-Math.PI/4});
  assert.ok(t.farmPocketPrepareMechanism('quick-battery-3'));
  t.cancelUnitCreation();assert.deepEqual(ids(left.pocket.qbits),rewards);
  assert.ok(t.farmPocketPrepareMechanism('quick-battery-3'));
  assert.ok(t.updateCreationPlacement());assert.ok(t.confirmCreationPlacement());
  assert.equal(left.pocket.qbits.length,22);
  const installed=rewards.filter(id=>t.rotorPart(id));
  assert.equal(installed.length,3);
  assert.ok(installed.every(id=>t.isExternalBattery(t.rotorPart(id).part)));
  assert.deepEqual(ids(left.pocket.qbits),rewards.filter(id=>!installed.includes(id)));
});

test('E previews pocket minerals and the brush stacks a finite batch on Q-bits and mineral faces',()=>{
  const game=bank(),{t}=game,bed=install(t,north(t,0));
  workers(t,bed);bed.rolls.fill('emerald');tick(t,61.4);
  const pocket=collect(t,bed),ore=pocket.ores[0];assert.ok(ore);
  t.farmPocketSelect(ore.kind);
  t.setLook({camera:[2,1,2],yaw:0,pitch:-Math.PI/4});
  press(game,'KeyE');assert.ok(t.getCreationPreview());
  press(game,'Escape');assert.deepEqual(ids(pocket.ores),[ore.id]);
  press(game,'KeyE');assert.ok(t.updateCreationPlacement({point:t.V(2,0,1),normal:t.V(0,1,0)}));
  clickWorld(game,0);
  assert.equal(pocket.ores.length,0);
  assert.deepEqual(Array.from(t.cargos,c=>[c.id,c.mineral]),[[ore.id,ore.kind]]);
  assert.equal(bed.dispenser.length,4);
  const remaining=ids(bed.dispenser);collect(t,bed,true);
  const base=t.addQubit([3,.045,1]);assert.ok(base);
  t.setLook({camera:[3,.045,2],yaw:0,pitch:0});
  press(game,'KeyE');
  game.sandbox.document.dispatchEvent({type:'keydown',code:'ControlLeft'});
  for(const z of [1.09,1.18]){
    assert.ok(t.updateCreationPlacement());
    assert.ok(t.getCreationPreview().poses[0].p.distanceTo(t.V(3,.045,z))<1e-6);
    clickWorld(game,0);
  }
  assert.deepEqual(ids(pocket.ores),remaining);
  game.sandbox.document.dispatchEvent({type:'keyup',code:'ControlLeft'});
  clickWorld(game,2);
  assert.deepEqual(ids(t.cargos),[ore.id,...remaining.slice(0,2)]);
  assert.deepEqual(ids(pocket.ores),remaining.slice(2));
  game.sandbox.document.dispatchEvent({type:'keydown',code:'ControlLeft'});
  assert.ok(t.updateCreationPlacement());
  assert.ok(t.getCreationPreview().poses[0].p.distanceTo(t.V(3,.045,1.27))<1e-6);
  clickWorld(game,0);clickWorld(game,2);
  assert.equal(t.cargos.at(-1).id,remaining[2]);
});

test('the first mural exchange in mission A opens construction stock while its reward stays in the outlet until collected',()=>{
  const game=mission(),{t}=game;acknowledge(game);place(game,'workshop',-2,0,-1);acknowledge(game);
  assert.ok(t.missionRequestMaterial());
  const preview=t.farmWallPreview(north(t,0));assert.ok(preview.valid,preview.reason);
  assert.ok(t.farmDesignateWall(preview.fixture));
  let bed=t.getFarm();const guide=t.getMission().guideId;
  const crew=t.groups.filter(g=>g.parts[0].id!==guide).slice(0,4);
  assert.equal(t.farmWallInsertWorker(bed,0,t.rotorPart(guide).g),false);
  for(const [slot,g] of crew.entries())assert.ok(t.farmWallInsertWorker(bed,slot,g));
  tick(t,61.4);const initial=Array.from(bed.dispenser,o=>o.kind);
  const kind=initial.find(k=>initial.filter(v=>v===k).length>=4);assert.ok(kind);
  collect(t,bed,true);
  for(let i=0;i<4;i++){t.farmPocketSelect(kind);assert.ok(t.farmWallDock(bed,i));}
  tick(t,3);
  assert.equal(t.getMission().shopStock.length,280);
  assert.equal(bed.rewardQueue.length,rules.ores[kind].reward);const reward=bed.rewardQueue[0].id;
  assert.ok(!t.missionInventory().some(p=>p.id===reward));
  const mid=plain(t.missionSnapshot());assert.ok(t.missionRestoreSnapshot(mid,{}));
  bed=t.getFarm();assert.deepEqual(ids(collect(t,bed).qbits),[reward]);
  assert.equal(t.missionInventory().filter(p=>p.id===reward).length,1);
  assert.equal(t.getMission().supplyQueue.length,0);
  assert.ok(t.missionPrepare('conveyor-straight').ok);
});


test('clicking a visible outlet picks the mineral under the crosshair; a nearer physical cube blocks the click',()=>{
  const {t}=bank();
  t.setLook({camera:[0,1.15,-t.room.length/2+1],yaw:0,pitch:0});
  assert.ok(t.startCreationTool('quick-condenser'));
  t.onCanvasMouseDown({button:0,preventDefault(){}});
  const bed=t.getFarm();assert.ok(bed);assert.equal(bed.wall,'north');
  const [x,y]=rules.cabinet.sockets[0],socket=t.farmWallPoint(bed,x,y,0);
  t.setLook({camera:[socket.x,socket.y,socket.z+1],yaw:0,pitch:0});
  const worker=t.addQubit([socket.x,socket.y,socket.z+.5]);
  const pickup=t.aimQubit(2);assert.equal(pickup.g,worker);
  t.grabQubit(pickup);
  assert.ok(t.getHeld());t.onCanvasMouseUp({button:0,preventDefault(){}});
  assert.equal(t.getHeld(),null);assert.equal(bed.crew[0],worker.parts[0].id);
  t.onCanvasMouseDown({button:0,preventDefault(){}});
  assert.ok(t.getHeld());assert.equal(bed.crew[0],null);
  t.onCanvasMouseUp({button:0,preventDefault(){}});assert.equal(bed.crew[0],worker.parts[0].id);
  for(let i=1;i<4;i++)assert.ok(t.farmWallInsertWorker(bed,i,t.addQubit([i*.25,.05,-2])));
  bed.rolls=['ruby','gold','silver','copper','emerald'];tick(t,61.4);
  const slot=rules.cabinet.dropSlot(3),target=t.farmWallPoint(bed,slot.x,slot.y,0);
  t.setLook({camera:[target.x,target.y,target.z+1],yaw:0,pitch:0});
  const hit=t.farmHit();assert.equal(hit.bed,bed);assert.equal(hit.target,'outlet');assert.equal(hit.index,3);
  const oreId=bed.dispenser[3].id;
  const blocker=t.addQubit([target.x,target.y,target.z+.45]);
  assert.equal(t.farmHit(),null);
  t.onCanvasMouseDown({button:0,preventDefault(){}});
  assert.equal(bed.dispenser.length,5);assert.equal(bed.pocket?.ores.length||0,0);
  t.onCanvasMouseUp({button:0,preventDefault(){}});t.removeGroup(blocker);
  t.onCanvasMouseDown({button:0,preventDefault(){}});
  assert.deepEqual(ids(bed.pocket.ores),[oreId]);assert.equal(bed.pocket.ores[0].kind,'copper');
  t.onCanvasMouseDown({button:0,preventDefault(){}});
  assert.deepEqual(ids(bed.pocket.ores),[oreId],'clicking the now empty slot cannot take its neighbor');
  const cell=rules.cabinet.trayShelf(5),receiver=t.farmWallPoint(bed,cell.x,cell.y,0);
  t.setLook({camera:[receiver.x,receiver.y,receiver.z+1],yaw:0,pitch:0});
  t.onCanvasMouseDown({button:0,preventDefault(){}});
  assert.equal(bed.tray.slots[5],'copper');assert.equal(bed.pocket.ores.length,0);
});

test('each mural quartet reserves its whole mineral payout before consuming four sockets, including when the room fills',()=>{
  const prices={copper:1,silver:5,gold:15,ruby:25,emerald:35,diamond:50};
  assert.deepEqual(rules.kinds.filter(kind=>!rules.ores[kind].glass),['copper','silver','gold']);
  for(const [kind,price] of Object.entries(prices)){
    const {t}=bank(),bed=install(t,north(t,0));workers(t,bed);bed.rolls.fill(kind);
    tick(t,61.4);collect(t,bed,true);
    const originalCount=t.groups.reduce((sum,g)=>sum+g.parts.length,0);
    const roomLimit=t.room.partLimit;
    if(kind==='copper')t.room.partLimit=originalCount+price-1;
    for(let i=0;i<4;i++)assert.ok(t.farmWallDock(bed,i));
    if(kind!=='copper'){
      tick(t,1.5);assert.ok(bed.tray.time>rules.trayTiming.matchHold);
      t.room.partLimit=originalCount+price-1;
    }
    tick(t,4);assert.equal(bed.sold[kind],0,kind);
    assert.equal(bed.tray.time,rules.trayTiming.matchHold,'the four minerals remain visible while output is blocked');
    assert.equal(bed.tray.slots.filter(v=>v===kind).length,4);
    assert.equal(bed.rewardQueue.length,0);
    t.room.partLimit=roomLimit;tick(t,2);
    assert.equal(bed.sold[kind],1);assert.equal(bed.rewardQueue.length,price);
    assert.equal(new Set(ids(bed.rewardQueue)).size,price);
    assert.equal(bed.pocket.ores.length,1);
  }
});

test('mission C conserves the 50 earned identities across a partial outlet pickup and a reload',()=>{
  const workshop=require('./automation-mission-c-fixture.cjs');
  const game=workshop.suppliedC(),{t}=game;
  let bed=install(t,north(t,0));
  for(let i=0;i<4;i++){
    const {made}=workshop.place(game,'construction-cube',i*.3,.1,2);
    assert.ok(t.farmWallInsertWorker(bed,i,made));
  }
  bed.rolls.fill('diamond');tick(t,61.4);
  collect(t,bed,true);
  for(let slot=0;slot<4;slot++)assert.ok(t.farmWallDock(bed,slot));
  tick(t,3);
  const issued=ids(bed.rewardQueue);
  assert.equal(new Set(issued).size,50);
  assert.ok(t.missionSave().ok);
  collect(t,bed);assert.equal(bed.available,49);
  assert.ok(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));
  bed=t.getFarm();
  const pocket=collect(t,bed,true);
  assert.deepEqual(ids(pocket.qbits),issued);
  assert.equal(bed.available,0);
  assert.ok(t.missionSave().ok);
});

test('four adjacent spinning discs retain independent draws, material identities, stocks and receivers',()=>{
  const {t}=bank();
  const kinds=['silver','ruby','diamond','gold'],width=rules.cabinet.width;
  let beds=kinds.map((kind,i)=>install(t,north(t,(i-1.5)*width)));
  for(const [index,bed] of beds.entries()){
    workers(t,bed);bed.rolls.fill(kinds[index]);
  }
  const workersBefore=beds.flatMap(b=>Array.from(b.crew));
  assert.equal(new Set(workersBefore).size,16);
  tick(t,61.4);beds=reloadBank(t);
  const products=beds.flatMap(b=>ids(b.dispenser));assert.equal(new Set(products).size,20);
  for(const [index,bed] of beds.entries()){
    assert.equal(bed.round,1);assert.ok(bed.dispenser.every(o=>o.bed===index&&o.kind===kinds[index]));
  }
  const pocket=collect(t,beds[2],true);
  assert.deepEqual(Array.from(beds,b=>b.dispenser.length),[5,5,0,5]);
  assert.ok(t.farmWallDock(beds[1],6));assert.equal(beds[1].tray.slots[6],'diamond');
  assert.equal(beds[2].tray.slots[6],null);assert.equal(pocket.ores.length,4);
  assert.ok(t.farmStartCycle(beds[2]));assert.equal(t.farmStartCycle(beds[1]),false);
  tick(t,5);assert.ok(beds[2].time>4.9);
  assert.equal(beds[1].time,60);assert.equal(beds[1].dispenser.length,5);
});

function press(game,code,options={}) {
  for(const type of ['keydown','keyup'])game.sandbox.document.dispatchEvent({type,code,repeat:false,...options});
}
function clickWorld({t,sandbox},button){
  const event={button,clientX:640,clientY:360};
  t.canvas.dispatchEvent({type:'mousedown',...event});
  sandbox.document.dispatchEvent({type:'mouseup',...event});
}
function wheel(t,deltaY,options={}) {
  t.canvas.dispatchEvent({type:'wheel',deltaY,deltaMode:0,...options});
}

test('a rotated floor Q-bit keeps its visible pose and shrinks as a rigid cube all the way into the pocket',()=>{
  const game=bank(),{t}=game;
  const center=t.V(0,.045,0),bodyRotation=t.Q(),partTurn=t.Q(),destination=t.V(0,.4,.7);
  bodyRotation.setFromAxisAngle(t.V(0,1,0),Math.PI*2/3);
  partTurn.setFromAxisAngle(t.V(0,1,0),.31);
  const visibleRotation=bodyRotation.mult(partTurn),id=t.allocateUnitId();
  t.makeGroup([{id,shape:'cube',weight:1,p:center,q:visibleRotation}],bodyRotation);
  t.setLook({camera:[0,.045,1],yaw:0,pitch:0});
  press(game,'ControlLeft');
  assert.deepEqual(ids(t.saveLab().playerPocket.qbits),[id]);
  assert.equal(t.farmPickupFlights.length,1);
  const flight=t.farmPickupFlights[0],start=t.farmPickupPose(flight,destination);
  assert.ok(start.p.distanceTo(center)<1e-9);
  const axis=t.V(1,0,0);
  assert.ok(start.q.vmult(axis).distanceTo(visibleRotation.vmult(axis))<1e-9);
  assert.equal(start.side,.09);
  let previous=start.side;
  for(const progress of [.25,.5,.75,.99,1]){
    const {q,side}=t.farmPickupPose({...flight,age:.86*progress},destination);
    assert.ok(Math.abs(Math.hypot(...q.toArray())-1)<1e-9,'rotation must preserve all three edge lengths');
    assert.ok(side>=0&&side<previous);
    previous=side;
  }
  assert.equal(previous,0);
  t.farmTick(.86);
  assert.equal(t.farmPickupFlights.length,0);
  assert.deepEqual(ids(t.saveLab().playerPocket.qbits),[id]);
});

test('Ctrl sweeps visible loose floor cubes between aim samples and keeps their identities after reloading',()=>{
  const game=bank(),{t,sandbox}=game,doc=sandbox.document;
  const xs=[-.16,0,.16],cubes=xs.map(x=>t.addQubit([x,.045,0]));
  const originals=cubes.map((g,i)=>{const p=g.parts[0];p.mood.name='Suelo '+i;p.mood.energy=.2+i*.1;return p;});
  const hidden=t.addQubit([-.308,.045,-1]),far=t.addQubit([3,.045,-2]);
  const receipt=()=>doc.getElementById('farm-pocket-receipt').textContent;
  const point=x=>t.setLook({camera:[0,.045,1.5],yaw:-Math.atan2(x,1.5),pitch:0});
  point(xs[0]);doc.dispatchEvent({type:'keydown',code:'ControlLeft'});
  assert.equal(t.rotorPart(originals[0].id),null);
  t.updateTarget();t.updateTarget();assert.ok(t.rotorPart(hidden.parts[0].id));
  point(xs[2]);t.updateTarget();doc.dispatchEvent({type:'keyup',code:'ControlLeft'});
  assert.deepEqual(ids(t.saveLab().playerPocket.qbits),ids(originals));
  assert.equal(t.saveLab().playerPocket.selected,null);assert.match(receipt(),/\+3 Q-bits/);
  assert.ok(t.rotorPart(far.parts[0].id));
  tick(t,3.2);assert.equal(receipt(),'','the receipt expires even with no condenser installed');
  reloadBank(t);const saved=t.saveLab().playerPocket;
  assert.deepEqual(Array.from(saved.qbits,p=>[p.id,p.mood.name,p.mood.energy]),originals.map(p=>[p.id,p.mood.name,p.mood.energy]));
});

test('an equipped stack can sweep on leaving a face or releasing Ctrl and a deliberate Ctrl-click still places a cube',()=>{
  const game=bank(),{t,sandbox}=game,doc=sandbox.document;
  const aim=(x)=>t.setLook({camera:[x,.045,1],yaw:0,pitch:0});
  const key=type=>doc.dispatchEvent({type,code:'ControlLeft'});
  const stock=t.addQubit([1,.045,0]).parts[0];aim(1);press(game,'KeyH');
  const base=t.addQubit([0,.045,0]).parts[0];aim(0);key('keydown');
  t.updateTarget();assert.ok(t.rotorPart(base.id));clickWorld(game,0);key('keyup');
  assert.ok(t.rotorPart(base.id));assert.ok(t.rotorPart(stock.id));
  assert.equal(t.saveLab().playerPocket,undefined,'the support and the placed cube remain in the scene');
  aim(3);const other=t.addQubit([3,.045,0]).parts[0];press(game,'KeyH');
  aim(0);key('keydown');t.updateTarget();key('keyup');
  assert.deepEqual(ids(t.saveLab().playerPocket.qbits),[other.id,stock.id]);
  const next=t.addQubit([2,.045,0]).parts[0];aim(0);key('keydown');
  aim(2);t.updateTarget();key('keyup');
  assert.deepEqual(ids(t.saveLab().playerPocket.qbits),[other.id,stock.id,base.id,next.id]);
  aim(4);const untouched=t.addQubit([4,.045,0]).parts[0];t.updateTarget();
  assert.ok(t.rotorPart(untouched.id),'releasing Ctrl ends the sweep');
});

test('a Ctrl sweep picks the original loose minerals and respects cargo occlusion, reach and welded assemblies',()=>{
  const game=bank(),{t,sandbox}=game,doc=sandbox.document,bed=install(t,north(t,0));
  workers(t,bed);bed.rolls=['diamond','copper','silver','gold','ruby'];tick(t,61.4);
  const pocket=collect(t,bed,true),records=plain(pocket.ores);
  for(const [i,ore] of records.entries()){
    t.farmPocketSelect(ore.kind);t.setLook({camera:[i,1,1],yaw:0,pitch:-Math.PI/4});clickWorld(game,0);
  }
  tick(t,3.2);
  const blocker=t.newCargo(t.V(0,0,.6),4,3);
  const pair=t.makeGroup([0,.09].map(x=>({id:t.allocateUnitId(),p:t.V(6+x,.045,0),q:t.Q(),shape:'cube',weight:1})));
  const aim=(x,z=1)=>t.setLook({camera:[x,.045,z],yaw:0,pitch:0});
  aim(0);doc.dispatchEvent({type:'keydown',code:'ControlRight'});assert.equal(pocket.ores.length,0);
  aim(1,4);t.updateTarget();assert.equal(pocket.ores.length,0);
  for(const x of [1,2,3,4,6]){aim(x);t.updateTarget();}
  assert.equal(pair.parts.length,2);assert.ok(t.groups.includes(pair));assert.ok(t.cargos.includes(blocker));
  assert.deepEqual(ids(pocket.ores),records.slice(1).map(o=>o.id));
  blocker.body.position.x=-3;aim(0);t.updateTarget();doc.dispatchEvent({type:'keyup',code:'ControlRight'});
  assert.deepEqual(Array.from(pocket.ores,p=>[p.id,p.kind,p.bed]).sort(),records.map(p=>[p.id,p.kind,p.bed]).sort());
  assert.match(doc.getElementById('farm-pocket-receipt').textContent,/\+1 Diamante/);
  assert.ok(rules.valid(t.saveLab().mineralFarm,t.saveLab()));
});

test('a one-unit cargo round-trips through a standalone pocket with its color, ID and handling requirement',()=>{
  const game=bank(),{t,sandbox}=game,doc=sandbox.document;
  const aim=x=>t.setLook({camera:[x,.045,1],yaw:0,pitch:0});
  const cargo=t.newCargo(t.V(0,0,0),1,1,'#eef1fa'),id=cargo.id;
  const heavy=t.newCargo(t.V(1,0,0),1,2),large=t.newCargo(t.V(2,0,0),2,1);
  aim(0);doc.dispatchEvent({type:'keydown',code:'ControlLeft'});
  for(const x of [1,2]){aim(x);t.updateTarget();}
  doc.dispatchEvent({type:'keyup',code:'ControlLeft'});
  const snapshot=plain(t.saveLab());
  assert.deepEqual(snapshot.playerPocket.cargos,[{id,color:'#eef1fa',robotPhysical:false}]);
  assert.deepEqual(snapshot.playerPocket.ores,[]);assert.deepEqual(snapshot.playerPocket.qbits,[]);
  assert.equal(snapshot.playerPocket.slots[0],'cargo');
  assert.deepEqual(ids(t.cargos),[heavy.id,large.id]);
  assert.match(doc.getElementById('farm-pocket-receipt').textContent,/\+1 Carga de 1 u/);
  const forged=plain(snapshot);forged.playerPocket.cargos[0].id=heavy.id;
  assert.equal(rules.valid(undefined,forged),false);
  reloadBank(t);doc.pointerLockElement=t.canvas;press(game,'Digit1');
  t.setLook({camera:[4,1,1],yaw:0,pitch:-Math.PI/4});press(game,'KeyE');clickWorld(game,0);
  const placed=t.cargos.find(c=>c.id===id);
  assert.equal(placed.color,'#eef1fa');assert.equal(placed.side,1);assert.equal(placed.required,1);
  assert.equal(placed.mineral,undefined);assert.equal(placed.hubManual,true);
  assert.equal(t.saveLab().playerPocket,undefined);
  aim(4);clickWorld(game,2);assert.ok(t.cargos.includes(placed),'secondary click keeps the transport orders');
});

test('a full inventory or cancelled gesture keeps its loose target and never starts a pickup',()=>{
  const game=bank(),{t,sandbox}=game,doc=sandbox.document,bed=install(t,north(t,0));
  const aim=x=>t.setLook({camera:[x,.045,1],yaw:0,pitch:0});
  const first=t.addQubit([1,.045,0]).parts[0];aim(1);press(game,'KeyH');tick(t,3.2);
  const g=t.addQubit([0,.045,0]);aim(0);
  doc.dispatchEvent({type:'keydown',code:'ControlLeft'});press(game,'Escape');
  doc.dispatchEvent({type:'keyup',code:'ControlLeft'});assert.ok(t.groups.includes(g));
  assert.deepEqual(ids(bed.pocket.qbits),[first.id]);
  doc.pointerLockElement=t.canvas;t.keys.clear();t.farmPocketSelect(null);
  const p=bed.pocket.qbits[0];
  for(let i=1;i<2000;i++)bed.pocket.qbits.push({...p,id:t.allocateUnitId()});
  aim(0);press(game,'ControlLeft');assert.ok(t.groups.includes(g));assert.equal(bed.pocket.qbits.length,2000);
  assert.equal(doc.getElementById('farm-pocket-receipt').textContent,'');
});

test('one inventory preview places successive original cubes and fills only affordable, unobstructed face cells',()=>{
  const game=bank(),{t,sandbox}=game,records=[];
  for(let i=0;i<4;i++){
    const g=t.addQubit([1,.4,1]),p=g.parts[0];p.mood.energy=.2+i*.1;p.mood.name='Reserva '+i;
    records.push([p.id,p.mood.energy,p.mood.name]);t.setLook({camera:[1,.4,2],yaw:0,pitch:0});press(game,'KeyH');
  }
  press(game,'Digit1');t.setLook({camera:[0,1,1],yaw:0,pitch:-Math.PI/4});press(game,'KeyE');
  const preview=t.getCreationPreview();assert.equal(preview.pocketKind,'qbit');
  clickWorld(game,0);t.setLook({camera:[1,1,1],yaw:0,pitch:-Math.PI/4});clickWorld(game,0);
  assert.equal(t.getCreationPreview(),preview);
  const base=t.rotorPart(records[0][0]).g,center=base.body.position;
  t.setLook({camera:[center.x,center.y,center.z+.6],yaw:0,pitch:0});
  sandbox.document.dispatchEvent({type:'keydown',code:'ControlLeft'});
  for(let i=0;i<3;i++)clickWorld(game,0);
  assert.equal(preview.faceBuild.parts.length,2);
  sandbox.document.dispatchEvent({type:'keyup',code:'ControlLeft'});
  assert.equal(t.groups.length,2);assert.deepEqual(ids(t.saveLab().playerPocket.qbits),records.slice(2).map(r=>r[0]));
  const obstruction=t.addQubit([center.x,center.y,center.z+.09]);clickWorld(game,2);
  assert.equal(t.groups.length,3);assert.equal(t.saveLab().playerPocket.qbits.length,2);
  t.removeGroup(obstruction);clickWorld(game,2);
  assert.equal(t.getCreationPreview(),null);assert.equal(t.groups.length,2);
  assert.equal(t.rotorPart(records[0][0]).g.parts.length,3);
  for(const [id,energy,name] of records){
    const part=t.rotorPart(id).part;assert.equal(part.mood.energy,energy);assert.equal(part.mood.name,name);
  }
});

test('a loose Q-bit can be equipped before building a condenser and placed again with its original name, energy and ID',()=>{
  const game=bank(),{t,sandbox}=game;
  t.setLook({camera:[1,.4,3],yaw:0,pitch:0});
  const cube=t.addQubit([1,.4,2.4]),part=cube.parts[0],id=part.id;
  part.mood.energy=.37;part.mood.name='Cobre chico';
  const liveCount=t.world.bodies.length;
  press(game,'KeyH');
  const snapshot=plain(t.saveLab()),pocket=snapshot.playerPocket;
  assert.equal(snapshot.mineralFarm,undefined);
  assert.ok(rules.valid(null,snapshot));
  assert.equal(t.rotorPart(id),null);assert.equal(t.world.bodies.length,liveCount-1);
  assert.deepEqual(pocket.slots,['qbit',null,null,null,null]);
  assert.equal(pocket.qbits[0].mood.energy,.37);
  assert.equal(sandbox.document.getElementById('pocket-hand').hidden,false);
  press(game,'Digit0');assert.equal(sandbox.document.getElementById('pocket-hand').hidden,true);
  press(game,'Digit1');reloadBank(t);
  sandbox.document.pointerLockElement=t.canvas;
  assert.equal(t.saveLab().playerPocket.selected,'qbit');
  t.setLook({camera:[2,1,2],yaw:0,pitch:-Math.PI/4});
  press(game,'KeyN');assert.equal(t.getCreationPreview(),null);
  press(game,'KeyE');assert.equal(t.getCreationPreview().pocketKind,'qbit');
  press(game,'Escape');assert.equal(t.saveLab().playerPocket.qbits.length,1);
  press(game,'KeyE');press(game,'KeyN');assert.equal(t.rotorPart(id),null);
  clickWorld(game,0);
  assert.equal(t.rotorPart(id).part.mood.name,'Cobre chico');
  assert.equal(t.rotorPart(id).part.mood.energy,.37);
  assert.equal(t.saveLab().playerPocket,undefined);
});

test('number keys, wheel, reserve stacks, swapping and tablet controls share one pocket across a save',()=>{
  const game=bank(),{t,sandbox}=game,doc=sandbox.document;
  t.setLook({camera:[1,.4,3],yaw:0,pitch:0});
  t.addQubit([1,.4,2.4]);press(game,'KeyH');
  const bed=install(t,north(t,0));workers(t,bed);
  bed.rolls=['emerald','silver','ruby','copper','emerald'];tick(t,61.4);collect(t,bed,true);
  assert.ok(t.farmStartCycle(bed));
  bed.rolls=['gold','diamond','copper','ruby','emerald'];tick(t,61.4);collect(t,bed,true);
  const pocket=bed.pocket,identities=ids(pocket.ores);
  assert.deepEqual(plain(pocket.slots),['qbit','emerald','silver','ruby','copper']);
  press(game,'Digit3');assert.equal(pocket.selected,'silver');
  wheel(t,100);assert.equal(pocket.selected,'ruby');
  wheel(t,-100);assert.equal(pocket.selected,'silver');
  press(game,'Digit2',{target:{tagName:'INPUT'}});press(game,'Digit2',{ctrlKey:true});wheel(t,100,{ctrlKey:true});
  assert.equal(pocket.selected,'silver');
  press(game,'KeyI');assert.equal(doc.getElementById('page-inventory').hidden,false);
  assert.equal(doc.getElementById('pocket-hand').hidden,true);
  const stacks=doc.getElementById('pocket-stacks').children,slots=doc.getElementById('pocket-bindings').children;
  assert.equal(stacks.length,rules.reserveSize);
  assert.equal([...stacks,...slots].filter(b=>b.dataset.filled==='true').length,7);
  stacks[pocket.reserve.indexOf('diamond')].click();slots[3].click();
  assert.equal(pocket.selected,'diamond');assert.equal(pocket.slots.includes('ruby'),false);
  assert.ok(pocket.reserve.includes('ruby'));
  slots[pocket.slots.indexOf('emerald')].click();slots[0].click();
  assert.deepEqual(plain(pocket.slots),['emerald','qbit','silver','diamond','copper']);
  wheel(t,100);press(game,'Digit3');assert.equal(pocket.selected,'emerald','tablet actions own the input');
  press(game,'KeyI');assert.equal(doc.getElementById('panel').hidden,true);
  const [loaded]=reloadBank(t);
  assert.deepEqual(plain(loaded.pocket.slots),plain(pocket.slots));
  assert.deepEqual(plain(loaded.pocket.reserve),plain(pocket.reserve));
  assert.equal(loaded.pocket.selected,'emerald');assert.deepEqual(ids(loaded.pocket.ores),identities);
  const invalid=plain(t.saveLab());invalid.mineralFarm.pocket.slots.fill('ruby');
  assert.equal(rules.valid(invalid.mineralFarm,invalid),false);
});

test('secondary stows the original Q-bit and each primary press places just one equipped unit',()=>{
  const game=bank(),{t,sandbox}=game,doc=sandbox.document;
  const first=t.addQubit([1,.4,2.4]).parts[0],second=t.addQubit([2,.4,2.4]).parts[0];
  first.mood.name='Nube';first.mood.energy=.42;
  const live=t.world.bodies.length;
  function click(button){
    t.canvas.dispatchEvent({type:'mousedown',button});doc.dispatchEvent({type:'mouseup',button});
  }
  for(const x of [1,2]){t.setLook({camera:[x,.4,3],yaw:0,pitch:0});click(2);}
  const snapshot=()=>plain(t.saveLab().playerPocket||rules.newPocket());
  assert.deepEqual(ids(snapshot().qbits),[first.id,second.id]);assert.equal(snapshot().selected,null);
  press(game,'Digit1');click(2);
  assert.equal(snapshot().selected,null);assert.equal(t.world.bodies.length,live-2);
  press(game,'Digit1');t.setLook({camera:[1,1,2],yaw:0,pitch:.6});click(0);
  assert.deepEqual(ids(snapshot().qbits),[first.id,second.id],'invalid surface retains both units');
  t.setLook({camera:[1,1,2],yaw:0,pitch:-Math.PI/4});click(0);
  assert.deepEqual(ids(snapshot().qbits),[second.id]);assert.equal(snapshot().selected,'qbit');
  assert.equal(t.rotorPart(first.id).part.mood.name,'Nube');assert.equal(t.rotorPart(first.id).part.mood.energy,.42);
  t.setLook({camera:[2,1,2],yaw:0,pitch:-Math.PI/4});click(0);
  assert.ok(t.rotorPart(second.id));assert.equal(t.world.bodies.length,live);assert.equal(snapshot().selected,null);
});

test('drag swaps stacks, can clear a hotbar slot, and a cancelled drop preserves both layout and units',()=>{
  const game=bank(),{t,sandbox}=game,doc=sandbox.document,bed=install(t,north(t,0));
  workers(t,bed);bed.rolls=['gold','silver','ruby','gold','silver'];tick(t,61.4);collect(t,bed,true);
  press(game,'KeyI');
  const bag=doc.getElementById('pocket-stacks').children,bar=doc.getElementById('pocket-bindings').children;
  const pocket=bed.pocket,original=ids(pocket.ores),a=pocket.slots[0],b=pocket.slots[1];
  function drag(from,to,cancel=false){
    doc.elementFromPoint=()=>({closest:()=>to});
    from.dispatchEvent({type:'pointerdown',button:0,pointerId:4,clientX:2,clientY:4});
    from.dispatchEvent({type:'pointermove',pointerId:4,clientX:20,clientY:14});
    from.dispatchEvent({type:cancel?'pointercancel':'pointerup',pointerId:4,clientX:20,clientY:14});
  }
  drag(bar[0],bag[8],true);assert.equal(pocket.slots[0],a);assert.equal(pocket.reserve[8],null);
  drag(bar[0],bag[8]);assert.equal(pocket.selected,null);assert.equal(pocket.slots[0],null);
  assert.equal(pocket.reserve[8],a);assert.equal(rules.validPocket(pocket),true);
  drag(bag[8],bar[1]);assert.equal(pocket.reserve[8],b);assert.equal(pocket.slots[1],a);
  drag(bag[8],bag[3]);assert.equal(pocket.reserve[8],null);assert.equal(pocket.reserve[3],b);
  drag(bar[1],null);assert.equal(pocket.slots[1],a);assert.deepEqual(ids(pocket.ores),original);
  press(game,'KeyI');const [loaded]=reloadBank(t);
  assert.deepEqual(plain(loaded.pocket),plain(pocket));
});

test('legacy pockets retain the equipped stack when the first five types would omit it',()=>{
  const legacy={qbits:[],ores:rules.kinds.map((kind,i)=>({id:i+1,kind,bed:0})),selected:'diamond'};
  const before=plain(legacy.ores);
  assert.ok(rules.validPocket(legacy));
  const loaded=rules.restorePocket(legacy);
  assert.equal(loaded.selected,'diamond');assert.ok(loaded.slots.includes('diamond'));
  assert.equal(loaded.slots.length,5);assert.deepEqual(loaded.ores,before);
  assert.deepEqual(loaded.reserve.filter(Boolean),rules.kinds.filter(k=>!loaded.slots.includes(k)));
  assert.ok(rules.validPocket(loaded));
});

test('room pickup during preparation conserves mission C stock and cannot pocket the Primordial, a mounted worker or a product',()=>{
  const workshop=require('./automation-mission-c-fixture.cjs');
  const game=workshop.suppliedC(),{t,sandbox}=game;
  const m=t.getMission(),stockLength=m.shopStock.length;
  const {made}=workshop.place(game,'construction-cube',.5,.1,2),part=made.parts[0];
  sandbox.document.pointerLockElement=t.canvas;
  const aim=g=>{const p=g.body.position;t.setLook({camera:[p.x,p.y,p.z+.25],yaw:0,pitch:0});};
  aim(t.rotorPart(m.guideId).g);press(game,'KeyH');
  assert.ok(t.rotorPart(m.guideId));press(game,'ControlLeft');assert.ok(t.rotorPart(m.guideId),'the sweep also leaves the guide');
  aim(made);press(game,'KeyH');
  assert.equal(t.rotorPart(part.id),null);assert.equal(m.shopStock.length,stockLength-1);
  assert.ok(t.missionSave().ok);assert.ok(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));
  const bed=install(t,north(t,0));
  assert.deepEqual(ids(bed.pocket.qbits),[part.id]);
  assert.ok(t.farmWallInsertWorker(bed,0,null));
  const mounted=t.rotorPart(part.id).g;aim(mounted);press(game,'KeyH');
  assert.equal(bed.crew[0],part.id);assert.equal(bed.pocket.qbits.length,0);
  const product=t.addQubit([2,.15,2]);
  product.parts[0].mood.automation={mission:'C',role:'product',origin:product.parts[0].id};
  aim(product);press(game,'KeyH');assert.ok(t.rotorPart(product.parts[0].id));
  aim(mounted);press(game,'ControlLeft');aim(product);press(game,'ControlLeft');
  assert.equal(bed.crew[0],part.id);assert.ok(t.rotorPart(product.parts[0].id));
  assert.equal(bed.pocket.qbits.length,0);
});

test('the wheel keeps the real grip and placement controls and a remapped number keeps its assigned action',()=>{
  const game=bank(),{t,sandbox}=game,bed=install(t,north(t,0));
  workers(t,bed);bed.rolls=['gold','ruby','copper','ruby','gold'];tick(t,61.4);collect(t,bed,true);
  const pocket=bed.pocket;
  const g=t.addQubit([2,.4,1]);t.setLook({camera:[2,.4,2],yaw:0,pitch:0});
  t.grabQubit({g,part:g.parts[0],point:g.body.position.clone(),distance:1});
  const grip=t.getHeld(),before=grip.distance;
  wheel(t,100);press(game,'Digit2');
  assert.notEqual(grip.distance,before);assert.equal(pocket.selected,'gold');
  t.releaseQubit(false);
  t.setLook({camera:[2,1,2],yaw:0,pitch:-Math.PI/4});press(game,'KeyE');
  const preview=t.getCreationPreview();wheel(t,100);assert.equal(preview.turns,1);assert.equal(pocket.selected,'gold');
  press(game,'Escape');
  const prefs=require('../assets/js/preferences.js').defaults();
  require('../assets/js/controls.js').assignBinding(prefs.controls,'keyboard','forward','Digit2');
  t.applyPreferences(prefs);sandbox.document.pointerLockElement=t.canvas;
  sandbox.document.dispatchEvent({type:'keydown',code:'Digit2',repeat:false});
  assert.ok(t.keys.has('KeyW'));assert.equal(pocket.selected,'gold');
  sandbox.document.dispatchEvent({type:'keyup',code:'Digit2'});
  press(game,'BracketLeft');assert.equal(pocket.selected,null);
});
