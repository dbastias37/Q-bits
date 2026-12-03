'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const createGame=require('./game-harness.cjs');
const {suppliedC,placeShelf,plain}=require('./automation-mission-c-fixture.cjs');
const {mission}=require('./automation-mission-fixture.cjs');

function bank(){
 const game=createGame({graphics:false}),{t,sandbox}=game;
 t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,mode:'playing',scene:'lab',phase:'idle'});
 sandbox.document.body.dataset.booting='false';t.missionInitUI();return game;
}
function offer(t,category,id){return t.storeSnapshot(category).items.find(i=>i.id===id);}
function buy(t,category,id,dest){t.openTabletStore(category);return t.buyStoreOffer(id,dest);}
function reloadBank(t){
 const world=plain(t.saveLab());t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(world);t.enterLab(false);
}
const allParts=item=>item.groups.flatMap(g=>g.parts);

test('every stock product has a local static portrait; bank stock survives reopening and loading',()=>{
 const {t}=bank(),initial=t.getWorkshopProfile().credits;
 t.openTabletStore('Mecanismos');
 for(const category of ['Mecanismos','Cubos','Equipo','Planos','Mejoras'])for(const row of t.storeSnapshot(category).items){
  assert.ok(row.title&&row.description&&Number.isInteger(row.price),row.id);
  assert.ok(fs.existsSync(path.join(__dirname,'..',row.image)),row.image);
 }
 const stock=offer(t,'Mecanismos','quick-arm').stock;
 for(let i=0;i<stock;i++)assert(buy(t,'Mecanismos','quick-arm','pocket').ok);
 assert.equal(t.getWorkshopProfile().credits,initial);
 assert.equal(offer(t,'Mecanismos','quick-arm').stock,0);reloadBank(t);
 const saved=plain(t.saveLab()),ids=saved.families.flatMap(f=>allParts(f.items[0]).map(p=>p.id));
 assert.equal(saved.playerPocket.familyIds.length,stock);assert.equal(new Set(ids).size,ids.length);
 assert(saved.families.every(f=>f.packedItem&&f.items[0].robotArms.length===1));
 assert.equal(buy(t,'Mecanismos','quick-arm','pocket').ok,false);
 const invalid=plain(t.saveLab());invalid.playerPocket.storeIssued.arm=-1;assert.throws(()=>t.hydrateLabSnapshot(invalid));
});

test('cancelling a room purchase preserves stock; a full backpack cannot absorb a purchase',()=>{
 const {t}=bank();const stock=offer(t,'Cubos','quick-cutter').stock;
 assert(buy(t,'Cubos','quick-cutter','room').ok);t.cancelUnitCreation();
 assert.equal(offer(t,'Cubos','quick-cutter').stock,stock);
 for(let i=0;i<15;i++)assert(buy(t,'Mecanismos','rotor','pocket').ok);
 const families=t.saveLab().families.length;
 assert.match(offer(t,'Cubos','quick-cutter').destinations.find(x=>x.id==='pocket').reason,/casilla/);
 assert.equal(buy(t,'Cubos','quick-cutter','pocket').ok,false);
 assert.equal(t.saveLab().families.length,families);assert.equal(offer(t,'Cubos','quick-cutter').stock,stock);
});

test('storage delivers a wired arm intact and a compatibility check disables a shelf without a matching bay',()=>{
 const {t}=bank(),s=t.createShelf({p:t.V(0,1.2,-t.room.length/2+.004),q:t.Q(),wall:'north'}),dst='shelf-'+s.id;
 assert(buy(t,'Mecanismos','quick-arm',dst).ok);
 const packed=s.cells[0].items[0],ids=allParts(packed).map(p=>p.id),links=packed.joints.map(j=>[j.aId,j.bId]);
 assert.equal(ids.length,26);assert.equal(packed.robotArms.length,1);assert(links.length>0);
 assert(t.withdrawShelf(s,0,1));assert.equal(t.robotArms.length,1);
 assert.deepEqual(Array.from(t.groups.flatMap(g=>g.parts.map(p=>p.id))).sort((a,b)=>a-b),Array.from(ids).sort((a,b)=>a-b));
 for(const [a,b] of links)assert(t.rotors.some(r=>r.aId===a&&r.bId===b));
 assert(buy(t,'Cubos','cube',dst).ok);
 for(let i=1;i<s.cells.length;i++){const g=t.addQubit([1,.1,i/5]);t.setMultiSelection([g]);t.setSelected({g,part:g.parts[0]});assert(t.storeShelfSelection(s,i));}
 const row=offer(t,'Mecanismos','quick-arm');
 assert.match(row.destinations.find(x=>x.id===dst).reason,/compatible/);
 assert.equal(buy(t,'Mecanismos','quick-arm',dst).ok,false);
 assert.equal(offer(t,'Mecanismos','quick-arm').stock,row.stock);
});

test('a store delivery never mixes a mechanism with a single-unit cargo in a shelf bay',()=>{
 const {t}=bank(),s=t.createShelf({p:t.V(0,1.2,-t.room.length/2+.004),q:t.Q(),wall:'north'}),dst='shelf-'+s.id;
 // These are already stored single-unit loads from the inventory.
 for(const [i,cell] of s.cells.entries())cell.cargos=[{id:20+i,color:'#ac637e',robotPhysical:false}];
 const seen=plain(t.saveLab().shelves);
 assert.match(offer(t,'Mecanismos','quick-arm').destinations.find(d=>d.id===dst).reason,/compatible/);
 assert.equal(buy(t,'Mecanismos','quick-arm',dst).ok,false);
 assert.deepEqual(plain(t.saveLab().shelves),seen);
 delete s.cells[1].cargos;
 assert(buy(t,'Mecanismos','quick-arm',dst).ok);
 assert.deepEqual(plain(s.cells[0].cargos),seen[0].cells[0].cargos);
 assert.equal(s.cells[1].items[0].robotArms.length,1);
 reloadBank(t);assert.equal(t.shelves[0].cells[1].items[0].robotArms.length,1);
});

test('the first A purchase is the workbench and the autonomous attempt cannot sell or reserve material',()=>{
 const {t}=mission();t.openTabletStore('Equipo');
 assert.equal(offer(t,'Equipo','quick-workshop').reason,'');assert(offer(t,'Equipo','quick-workshop').preferred);
 assert.match(offer(t,'Mecanismos','quick-conveyor-straight').reason,/mesa/);
 const reserves=t.getMissionShop().snapshot().transactions.length;t.getMission().phase='running';
 for(const category of ['Cubos','Equipo','Mecanismos','Planos','Mejoras'])assert(t.storeSnapshot(category).items.every(i=>i.reason));
 assert.equal(buy(t,'Cubos','cube','room').ok,false);assert.equal(t.getMissionShop().snapshot().transactions.length,reserves);
});

test('a paid C delivery consumes the original parts, survives reload and replays a checkpoint without billing twice',()=>{
 const game=suppliedC(),{t}=game;const bench=placeShelf(game),before=plain(t.missionSnapshot()),wallet=t.getWorkshopProfile().credits;
 const parts=new Map(t.missionInventory().map(p=>[p.id,{energy:p.mood.energy,name:p.mood.name}]));
 t.openTabletStore('Mecanismos');const first=offer(t,'Mecanismos','rotor');
 assert.equal(first.price,5);assert(t.buyStoreOffer(first.id,'shelf-'+bench.id).ok);
 const packed=bench.cells[0].items[0],units=allParts(packed);
 assert.equal(units.length,2);assert.equal(packed.joints.length,1);
 for(const p of units){assert.deepEqual({energy:p.mood.energy,name:p.mood.name},parts.get(p.id));assert(!t.missionInventory().some(q=>q.id===p.id));}
 assert.equal(t.getWorkshopProfile().credits,wallet-5);assert.equal(t.getMission().storeOrders.rotor,1);
 const saved=plain(t.missionSnapshot());assert(t.missionRestoreSnapshot(saved,{}));
 assert.deepEqual(Array.from(allParts(t.shelves[0].cells[0].items[0]),p=>p.id),Array.from(units,p=>p.id));
 assert.equal(t.getWorkshopProfile().credits,wallet-5);assert(t.missionRestoreSnapshot(before,{}));
 assert.equal(offer(t,'Mecanismos','rotor').price,0);assert(buy(t,'Mecanismos','rotor','pocket').ok);
 assert.equal(t.getWorkshopProfile().credits,wallet-5);assert.equal(t.getWorkshopProfile().purchases.length,1);
 assert(t.missionRestoreSnapshot(plain(t.missionSnapshot()),{}));
 assert.equal(t.saveLab().playerPocket.familyIds.length,1);
});

test('a blueprint buys permanent knowledge; each fabrication still requires real material and honors the mission',()=>{
 const {t}=suppliedC(),wallet=t.getWorkshopProfile().credits,prior=t.missionInventory().length;
 let row=offer(t,'Planos','plan:plan-cutter');assert.equal(row.price,10);
 assert(buy(t,'Planos',row.id).ok);assert.equal(t.missionInventory().length,prior);assert.equal(t.getWorkshopProfile().credits,wallet-10);
 row=offer(t,'Planos',row.id);assert.equal(row.owned,true);assert.equal(row.action,'Preparar plano');
 assert(buy(t,'Planos',row.id).ok);assert.equal(t.getMissionShop().snapshot().reservedMatter,1);t.cancelUnitCreation();
 assert.equal(t.getMissionShop().snapshot().reservedMatter,0);assert.equal(t.getWorkshopProfile().credits,wallet-10);
 assert(buy(t,'Cubos','quick-cutter','pocket').ok);assert.equal(t.getWorkshopProfile().credits,wallet-10);
 assert.equal(t.missionInventory().length,prior-1);
 const stored=t.saveLab().families.find(f=>f.packedItem);assert(allParts(stored.items[0])[0].mood.cutter);
});

test('a rejected wallet write releases the order and leaves the originals at their source',()=>{
 const {t,sandbox}=suppliedC(),ids=t.missionInventory().map(p=>p.id),money=t.getWorkshopProfile().credits,set=sandbox.localStorage.setItem;
 t.openTabletStore('Mecanismos');sandbox.localStorage.setItem=()=>{throw Error('quota');};
 const fail=t.buyStoreOffer('rotor','pocket');assert.equal(fail.ok,false);assert.match(fail.message,/guardar/);
 assert.equal(t.getWorkshopProfile().credits,money);assert.deepEqual(t.missionInventory().map(p=>p.id),ids);assert.equal(t.saveLab().families.filter(f=>f.packedItem).length,0);
 sandbox.localStorage.setItem=set;assert(t.buyStoreOffer('rotor','pocket').ok);assert.equal(t.getWorkshopProfile().credits,money-5);
});

test('bank shop places the rack from Equipo without a wallet charge and exposes the rear inlet',()=>{
 const {t}=bank(),id='quick-charging-rack',before=t.getWorkshopProfile().credits;
 const row=offer(t,'Equipo',id);assert.equal(row.price,0);assert.equal(row.stock,8);
 assert(buy(t,'Equipo',id,'room').ok);assert.equal(t.chargingRacks.length,0);
 t.setLook({camera:[0,1.4,1],yaw:0,pitch:-Math.PI/4});
 const rack=t.confirmCreationPlacement();assert(rack);assert.equal(t.chargingRacks[0],rack);
 assert.equal(offer(t,'Equipo',id).stock,7);assert.equal(t.getWorkshopProfile().credits,before);
 const inlet=t.powerPort({kind:'rack',id:rack.id});
 t.setLook({camera:[inlet.x,inlet.y,inlet.z-.55],yaw:Math.PI,pitch:0});
 assert(t.aimChargingRack().port);
});
