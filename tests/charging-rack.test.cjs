'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const copy=v=>JSON.parse(JSON.stringify(v));
function lab(){
 const {t}=createGame({graphics:false});t.clearNarrativeScene();Object.assign(t.story,{scene:'lab',mode:'playing',phase:'idle',ready:true,started:true});
 return t;
}
function pack(t,n,x=0){
 const first=t.allocateUnitId();
 return t.makeGroup(Array.from({length:n},(_,i)=>{
  const id=i?t.allocateUnitId():first;
  return {id,shape:'cube',weight:1,p:t.V(x+i*.09,.046,.51),q:t.Q(),mood:{energy:.2,externalBattery:{version:1,ownerId:id,packId:first,enabled:false}}};
 }));
}
function wire(t,tank,rack){
 const g=t.addQubit([.7,.05,.6],2),materials=t.worldParts(g);t.removeGroup(g);
 const result=t.connectPowerCable({kind:'reservoir',id:tank.id},{kind:'rack',id:rack.id},[t.V(0,.28,-.55)],materials);
 assert(result.ok,result.error);return result.cable;
}
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,`${a} / ${b}`);
test('mixed bays conserve joules, stop on loss of cable and eject the exact pack',()=>{
 const t=lab(),r=t.createChargingRack(t.V()),tank=t.createPowerReservoir(t.V(-1,0,-.8),{enabled:true});
 const a=pack(t,1),b=pack(t,3,.20),ids=copy(b.parts.map(p=>p.id));
 assert(!t.rackInsert(r,1,b));assert(t.rackUpgrade(r,1));assert(t.rackUpgrade(r,1));assert(!t.rackUpgrade(r,1));
 assert(t.rackInsert(r,0,a));assert(t.rackInsert(r,1,b));assert(!t.rackUpgrade(r,0));
 const before=t.scenePartCount();t.rechargeExternalBatteries(10);near(b.parts[0].mood.energy,.2);
 const c=wire(t,tank,r);tank.enabled=false;t.stepPhysics(1/60);near(a.parts[0].mood.energy,.2);
 tank.enabled=true;tank.cell.mood.energy=40/tank.capacity;t.rechargeExternalBatteries(10);
 near(tank.cell.mood.energy,0);for(const p of [a.parts[0],...b.parts])near(p.mood.energy*1800,370);
 tank.cell.mood.energy=1;t.removePowerCable(c);t.rechargeExternalBatteries(12);near(b.parts[1].mood.energy*1800,370);
 const out=t.rackEject(r,1);assert(out);assert.deepEqual(copy(out.parts.map(p=>p.id)),ids);near(out.parts[1].mood.energy*1800,370);assert.equal(t.scenePartCount(),before);
});
test('rotated rack and occupied bays round trip through a durable lab snapshot',()=>{
 const t=lab(),r=t.createChargingRack(t.V(),Math.PI/2),g=pack(t,2,.6);
 assert(t.rackUpgrade(r,2));assert(t.rackInsert(r,2,g));const snap=t.hydrateLabSnapshot(copy(t.saveLab()));
 const u=lab();for(const group of snap.groups)u.makeGroup(group.parts,group.q,group.v,group.w);assert(u.restorePowerNetwork(snap.powerNetwork));
 assert.equal(u.chargingRacks.length,1);const restored=u.chargingRacks[0];assert.equal(restored.angle,Math.PI/2);assert.equal(restored.bays[2].level,2);
 assert.equal(u.groups.length,0);const out=u.rackEject(restored,2);assert(out);assert.deepEqual(copy(out.parts.map(p=>[p.id,p.mood.energy])),copy(g.parts.map(p=>[p.id,p.mood.energy])));
 const bad=copy(t.saveLab());bad.powerNetwork.racks[0].bays[0]={...bad.powerNetwork.racks[0].bays[2]};assert.throws(()=>t.hydrateLabSnapshot(bad));
});

test('occupied front cannot eject or duplicate a pack, and an empty bank can upgrade every bay',()=>{
 const t=lab(),r=t.createChargingRack(t.V());
 for(let i=0;i<4;i++){assert(t.rackUpgrade(r,i));assert(t.rackUpgrade(r,i));}
 const g=pack(t,3);assert(t.rackInsert(r,0,g));t.rechargeExternalBatteries(1);
 const obstacle=t.addQubit([-.035,.236,.38]);assert(!t.rackStartEject(r,0));assert(r.bays[0].group===g);
 t.removeGroup(obstacle);assert(t.rackStartEject(r,0));assert(!t.rackStartEject(r,0));
 t.rechargeExternalBatteries(.15);assert(r.bays[0].slide>0&&r.bays[0].slide<1);
 t.rechargeExternalBatteries(.25);assert.equal(r.bays[0].group,null);assert.equal(t.groups.length,1);
 assert.deepEqual(copy(t.groups[0].parts.map(p=>p.id)),copy(g.parts.map(p=>p.id)));
});
