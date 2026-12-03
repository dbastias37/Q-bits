'use strict';
// Real mission, native geometry, Cannon, canonical wallet and persistence.
// The DOM/WebGL harness does not certify visual layout or manual usability.
const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const Wallet=require('../assets/js/workshop.js');
const copy=value=>JSON.parse(JSON.stringify(value));
function fixture(){
 const values=new Map(),memory={failWallet:false};
 const storage={getItem:key=>values.get(key)||null,setItem(key,value){if(memory.failWallet&&key==='qbits.workshop.v1')throw Error('Injected quota failure');values.set(key,String(value));},removeItem:key=>values.delete(key)};
 const game=createGame({storage,graphics:false}),{t}=game;
 assert(t.enterAutomationMission('C',{fresh:true,fixture:true}));
 let profile=Wallet.awardDelivery({}, {key:'automation:A:contract:0',ordinal:4,matter:20}).profile;
 profile=Wallet.awardMission(profile,'automation:A:contract:0').profile;t.setWorkshopProfile(profile);storage.setItem('qbits.workshop.v1',JSON.stringify(profile));
 assert.equal(t.getWorkshopProfile().credits,32);
 assert(t.missionPrepare('workshop').ok);assert(t.missionConfirmPlacement({missionToken:t.getMissionPending().token,point:t.V(-2.5,0,2.4),q:t.Q(),entry:{action:'workshop'}}));
 assert(t.missionRequestMaterial());for(let i=0;i<12;i++)t.missionTick(.61);assert.equal(t.missionInventory().length,540);t.hideStoryDialogue();
 return {...game,memory,values};
}
function parts(t){const m=t.getMission();return [...t.groups.flatMap(g=>g.parts),...t.families.flatMap(f=>f.items.flatMap(i=>i.groups.flatMap(g=>g.parts))),...t.shelves.flatMap(s=>s.cells.flatMap(c=>c.items.flatMap(i=>i.groups.flatMap(g=>g.parts)))),...t.powerCables.flatMap(c=>c.materials),...m.production,...m.supplyQueue,...(m.shopStock||[])].filter(p=>p.mood?.automation?.mission==='C').map(p=>({id:p.id,weight:p.weight,shape:p.shape,role:p.mood.automation.role,joules:p.mood.energy*t.gameBatteryCapacity(p)})).sort((a,b)=>a.id-b.id);}
function conserved(t,before){assert.deepEqual(parts(t),before);assert.equal(new Set(parts(t).map(p=>p.id)).size,before.length);}
function prepare(t,id,point){const reservation=t.missionPrepare(id);assert(reservation.ok,reservation.message||reservation.error);return {reservation,preview:{...t.getCreationPreview(),poses:undefined,point:point||t.V(0,0,0),q:t.Q()}};}
function reservoir(t,point=t.V(-.8,0,-.5)){const {preview}=prepare(t,'power-reservoir',point);return t.missionConfirmPlacement(preview);}
function shelf(t){assert(t.missionPrepare('shelf').ok);const token=t.getMissionPending().token,preview={missionToken:token,valid:true,placement:{p:t.V(0,.4,-3.996),q:t.Q(),wall:'north'}};assert(t.shelfPlacementValid(preview.placement));return t.missionConfirmShelf(preview);}
function belt(t,point=t.V(.58,0,.99),id='conveyor-straight'){const {reservation,preview}=prepare(t,id,point);assert(t.missionConfirmPlacement(preview));t.missionCompleteBuilds(.9);return {c:t.conveyors.at(-1),ids:copy(reservation.ids)};}
function cube(t,point=t.V(2,0,2)){const {reservation,preview}=prepare(t,'construction-cube',point);assert(t.missionConfirmPlacement(preview));return t.rotorPart(reservation.ids[0]).g;}

test('C fixture reservations cancel without charge; an actual reservoir spends its canonical license once',()=>{
 const {t,values}=fixture(),before=parts(t),p=prepare(t,'power-reservoir',t.V(-.8,0,-.5));
 assert.equal(p.reservation.price,24);assert.equal(t.getMissionShop().snapshot().reservedCurrency,24);assert.equal(t.getWorkshopProfile().credits,32);assert.equal(t.powerReservoirs.length,0);
 t.handleKey({code:'Escape',repeat:false,preventDefault(){}});assert.equal(t.getMissionPending(),null);assert.equal(t.getMissionShop().snapshot().reservedCurrency,0);assert.equal(t.getWorkshopProfile().credits,32);conserved(t,before);
 const r=reservoir(t);assert(r);assert.equal(t.getWorkshopProfile().credits,8);assert(Wallet.hasUnlock(JSON.parse(values.get('qbits.workshop.v1')),'mission-reservoir'));
 assert.equal(r.capacity*r.cell.mood.energy,180000);assert.equal(t.powerReservoirs.length,1);assert.match(t.missionCanPrepare('power-reservoir'),/ya está colocado/);conserved(t,before);
 assert.equal(t.missionConfirmPlacement(p.preview),null);assert.equal(t.powerReservoirs.length,1);assert.equal(t.createPowerReservoir(t.V(2,0,-1)),null,'raw lab spawn cannot bypass finite mission equipment');
});

test('failed wallet persistence removes the physical fixture and preserves both balances for retry',()=>{
 const {t,memory}=fixture(),before=parts(t),{preview}=prepare(t,'power-reservoir',t.V(-.8,0,-.5));memory.failWallet=true;
 assert.equal(t.missionConfirmPlacement(preview),null);assert.equal(t.powerReservoirs.length,0);assert.equal(t.getWorkshopProfile().credits,32);assert.equal(t.missionEquipment('power-reservoir'),null);conserved(t,before);
 memory.failWallet=false;assert(t.missionConfirmPlacement(preview));assert.equal(t.getWorkshopProfile().credits,8);assert.equal(t.powerReservoirs.length,1);conserved(t,before);
});

test('invalid placement and the included shelf conserve matter, allow one physical unit and debit only on confirmation',()=>{
 const {t}=fixture(),before=parts(t),{preview}=prepare(t,'power-reservoir',t.V(100,0,0));assert.equal(t.missionConfirmPlacement(preview),null);assert.equal(t.getWorkshopProfile().credits,32);
 const s=shelf(t);assert(s);assert.equal(t.getWorkshopProfile().credits,24);assert.equal(t.shelves.length,1);assert.match(t.missionCanPrepare('shelf'),/ya está colocada/);conserved(t,before);
 assert.equal(t.createShelf({p:t.V(2,.4,-3.996),q:t.Q(),wall:'north'}),null);assert.equal(t.missionConfirmShelf({missionToken:'obsolete',valid:true,placement:s}),null);assert.equal(t.getWorkshopProfile().credits,24);
});

test('checkpoint recovery and repurchasing a missing included reservoir cannot replenish its energy',()=>{
 const {t}=fixture();t.missionCheckpoint('Antes del depósito');const r=reservoir(t);assert(r);t.missionCheckpoint('Depósito lleno');
 r.cell.mood.energy=.173;t.missionTick(.01);const balance=t.getWorkshopProfile().credits;
 assert(t.missionRestoreCheckpoint('Depósito lleno'));assert.equal(t.powerReservoirs.length,1);assert.equal(t.powerReservoirs[0].cell.mood.energy,.173);assert.equal(t.getWorkshopProfile().credits,balance);
 assert(t.missionRestoreCheckpoint('Antes del depósito'));assert.equal(t.powerReservoirs.length,0);assert.equal(t.missionEquipment('power-reservoir').energy,.173);const replacement=reservoir(t);assert(replacement);assert.equal(replacement.cell.mood.energy,.173);assert.equal(t.getWorkshopProfile().credits,balance);
 const snapshot=t.missionSnapshot();assert(t.missionRestoreSnapshot(snapshot));assert.equal(t.powerReservoirs[0].cell.mood.energy,.173);
 const inflated=copy(snapshot);inflated.world.powerNetwork.reservoirs[0].energy=1;assert.throws(()=>t.missionRestoreSnapshot(inflated),/dotación|carga/);assert.equal(t.powerReservoirs[0].cell.mood.energy,.173);
});

test('shelving a real conveyor frees active capacity; withdrawing restores its IDs and exact charge',()=>{
 const {t}=fixture(),s=shelf(t),built=belt(t),base=t.rotorPart(built.c.baseId),members=t.rotorConnectedGroups([base.g]);
 for(const g of members)for(const p of g.parts)p.mood.energy=.23+(p.id%7)*.03;
 const before=parts(t),active=t.scenePartCount();t.setMultiSelection(members);t.setSelected({g:base.g,part:base.part});assert(t.storeShelfSelection(s));
 assert.equal(t.scenePartCount(),active-30);assert.equal(t.conveyors.length,0);assert.equal(s.cells[0].items.length,1);conserved(t,before);
 assert(t.withdrawShelf(s));assert.equal(t.scenePartCount(),active);assert.equal(t.conveyors.length,1);conserved(t,before);
 const snapshot=t.missionSnapshot();assert(t.missionRestoreSnapshot(snapshot));conserved(t,before);
});

test('saving a real plan grants knowledge; deploying it consumes a second set of existing physical IDs',()=>{
 const {t}=fixture(),built=belt(t),base=t.rotorPart(built.c.baseId);t.setSelected({g:base.g,part:base.part});assert(t.missionStorePlan());
 const plan=t.getMission().plans.find(p=>!p.reward);assert(plan);assert(t.savedMechanismValid(plan.record));assert.equal(t.missionInventory().length,510);
 const before=parts(t),second=belt(t,t.V(1.5,0,2.6),plan.id);assert.equal(t.conveyors.length,2);assert.equal(t.missionInventory().length,480);assert(second.ids.every(id=>!built.ids.includes(id)));conserved(t,before);
 const snapshot=t.missionSnapshot();assert(t.missionRestoreSnapshot(snapshot));assert.equal(t.getMission().plans[0].id,plan.id);assert.equal(t.conveyors.length,2);conserved(t,before);
});

test('a native cable uses withdrawn construction cubes, preserves their energy and survives the mission save',()=>{
 const {t,sandbox}=fixture(),r=reservoir(t),built=belt(t),cubes=[cube(t,t.V(2,0,2)),cube(t,t.V(2.2,0,2)),cube(t,t.V(2.4,0,2)),cube(t,t.V(2.6,0,2))],ids=cubes.map(g=>g.parts[0].id),before=parts(t);
 assert(t.beginPowerCable(cubes));t.getPowerDraft().from={kind:'reservoir',id:r.id};assert(t.finishPowerCable({kind:'part',id:built.c.baseId}),sandbox.document.querySelector('#notice').textContent+' '+JSON.stringify({from:t.powerPort({kind:'reservoir',id:r.id}),to:t.powerPort({kind:'part',id:built.c.baseId}),max:t.powerCableLimit(t.getPowerDraft()?.materials),route:t.powerSurfaceRoute({kind:'reservoir',id:r.id},{kind:'part',id:built.c.baseId})}));assert.equal(t.powerCables.length,1);assert.deepEqual(copy(t.powerCables[0].materials.map(p=>p.id)),ids);assert(ids.every(id=>!t.rotorPart(id)));conserved(t,before);
 const snapshot=t.missionSnapshot();assert(t.missionRestoreSnapshot(snapshot));assert.equal(t.powerCables.length,1);conserved(t,before);
 const corrupt=t.missionSnapshot();corrupt.state.production[0].id=ids[0];assert.throws(()=>t.missionRestoreSnapshot(corrupt),/repetidas|inválid/);conserved(t,before);
});

test('a native shelf insertion failure leaves no partial walls, bodies, purchase or second allowance',()=>{
 const {t}=fixture(),before=parts(t),bodies=new Set(t.world.bodies),walls=new Set(t.storyWorld.walls),balance=t.getWorkshopProfile().credits;
 assert(t.missionPrepare('shelf').ok);const preview={missionToken:t.getMissionPending().token,valid:true,placement:{p:t.V(0,.4,-3.996),q:t.Q(),wall:'north'}},addBody=t.world.addBody;let inserted=0;
 t.world.addBody=function(body){if(++inserted===2)throw Error('Injected fixture insertion failure');return addBody.call(this,body);};
 try{assert.equal(t.missionConfirmShelf(preview),null);}finally{t.world.addBody=addBody;}
 assert.equal(inserted,2);assert.equal(t.shelves.length,0);assert.equal(t.world.bodies.length,bodies.size);assert.equal(t.storyWorld.walls.length,walls.size);assert(t.world.bodies.every(b=>bodies.has(b)));assert(t.storyWorld.walls.every(w=>walls.has(w)));assert.equal(t.getWorkshopProfile().credits,balance);assert.equal(t.missionEquipment('shelf'),null);conserved(t,before);
 assert(t.missionConfirmShelf(preview));assert.equal(t.shelves.length,1);assert.equal(t.getWorkshopProfile().credits,balance-8);conserved(t,before);
});

test('rack license is charged on confirmed placement and each mineral upgrade is atomic',()=>{
 const {t}=fixture();
 assert(!t.missionPrepare('charging-rack').ok);
 const funded=Wallet.awardDelivery(t.getWorkshopProfile(),{key:'automation:C:delivery:rack',ordinal:1,matter:30}).profile;
 t.setWorkshopProfile(funded);
 const price=t.missionPrice('charging-rack');assert.equal(price,48);
 prepare(t,'charging-rack',t.V(-.8,0,-.5));t.handleKey({code:'Escape',repeat:false,preventDefault(){}});
 assert.equal(t.getWorkshopProfile().credits,funded.credits);
 const {preview}=prepare(t,'charging-rack',t.V(-.8,0,-.5)),rack=t.missionConfirmPlacement(preview);
 assert(rack);assert.equal(t.getWorkshopProfile().credits,funded.credits-price);
 assert.equal(t.missionPrice('charging-rack'),0);assert(!t.missionPrepare('charging-rack').ok);
 let id=1000;const add=(kind,n)=>{for(let i=0;i<n;i++)assert(t.farmPocketReceiveOre({kind,id:id++}));};
 add('copper',3);assert(!t.rackUpgrade(rack,0));add('copper',1);assert(t.rackUpgrade(rack,0));
 add('copper',8);add('silver',1);assert(!t.rackUpgrade(rack,0));add('silver',1);assert(t.rackUpgrade(rack,0));
 assert.equal(rack.bays[0].level,3);assert.equal(rack.bays[1].level,1);
 assert(t.missionSave().ok);const snap=t.missionSnapshot();t.missionRestoreSnapshot(snap,{});
 assert.equal(t.chargingRacks.length,1);assert.equal(t.chargingRacks[0].bays[0].level,3);
});
