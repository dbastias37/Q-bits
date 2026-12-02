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
  // Fill the shared pocket directly to exercise its 2,000-item boundary.
  bed.pocket={selected:'silver',qbits:[],ores:Array.from({length:1998},(_,i)=>({id:5000+i,kind:'silver',bed:0}))};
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

test('N can cancel, place and snap pocket minerals to the face of a Q-bit or another mineral using Ctrl',()=>{
  const {t}=bank(),bed=install(t,north(t,0));
  workers(t,bed);bed.rolls.fill('emerald');tick(t,61.4);
  const pocket=collect(t,bed),ore=pocket.ores[0];assert.ok(ore);
  t.farmPocketSelect(ore.kind);
  t.setLook({camera:[2,1,2],yaw:0,pitch:-Math.PI/4});
  const n=()=>t.handleKey({code:'KeyN',preventDefault(){}});
  n();assert.ok(t.getCreationPreview());
  t.cancelUnitCreation();assert.deepEqual(ids(pocket.ores),[ore.id]);
  n();assert.ok(t.updateCreationPlacement({point:t.V(2,0,1),normal:t.V(0,1,0)}));
  assert.ok(t.confirmCreationPlacement());
  assert.equal(pocket.ores.length,0);
  assert.deepEqual(Array.from(t.cargos,c=>[c.id,c.mineral]),[[ore.id,ore.kind]]);
  assert.equal(bed.dispenser.length,4);
  const remaining=ids(bed.dispenser);collect(t,bed,true);
  const base=t.addQubit([3,.045,1]);assert.ok(base);
  t.setLook({camera:[3,.045,2],yaw:0,pitch:0});
  t.handleKey({code:'ControlLeft',preventDefault(){}});
  for(const z of [1.09,1.18]){
    n();assert.ok(t.updateCreationPlacement());
    assert.ok(t.getCreationPreview().poses[0].p.distanceTo(t.V(3,.045,z))<1e-6);
    assert.ok(t.confirmCreationPlacement());
  }
  assert.deepEqual(ids(t.cargos),[ore.id,...remaining.slice(0,2)]);
  assert.deepEqual(ids(pocket.ores),remaining.slice(2));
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
