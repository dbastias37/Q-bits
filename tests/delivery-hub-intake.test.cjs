'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const hub=require('../assets/js/delivery-hub.js');
const fixture=require('./puzzle-ac-physical-fixture.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));

test('mission intake is opt-in, validated, persisted and restored without changing ordinary drawers',()=>{
 const {t}=fixture.setup(),plainTray=t.createHubTray({wall:'east',u:-1.35,v:.034});
 const tray=t.createHubTray({wall:'east',u:1.35,v:.034,intake:true});
 const ramp=1+hub.intakeRims.length;
 assert.equal(plainTray.body.shapes.length,1);assert.equal(tray.body.shapes.length,ramp+1);
 for(const [i,rim]of hub.intakeRims.entries()){
  assert.deepEqual(plain(tray.body.shapes[i+1].halfExtents.toArray()),rim.half);
  assert.deepEqual(plain(tray.body.shapeOffsets[i+1].toArray()),rim.p);
 }
 const shape=hub.intakeShape();
 assert.deepEqual(plain(tray.body.shapes[ramp].halfExtents.toArray()),shape.half);
 assert.deepEqual(plain(tray.body.shapeOffsets[ramp].toArray()),shape.p);
 assert.deepEqual(plain(tray.body.shapeOrientations[ramp].toArray()),shape.q);
 const material=t.world.getContactMaterial(tray.body.shapes[ramp].material,t.world.defaultMaterial);
 assert.equal(material.friction,0);assert.equal(material.restitution,0);
 assert.equal(tray.body.shapes[0].hubReceivingDeck,true);assert.equal(plainTray.body.shapes[0].hubReceivingDeck,undefined);
 const snapshot=plain(t.serializeDeliveryHub()),materials=t.world.contactmaterials.length;
 assert.equal(snapshot.trays[0].intake,undefined);assert.equal(snapshot.trays[1].intake,true);
 assert(hub.validSnapshot(snapshot,t.room));
 for(const bad of [0,1,'true',null,{},[]]){const invalid=plain(snapshot);invalid.trays[1].intake=bad;assert(!hub.validSnapshot(invalid,t.room));}
 for(let i=0;i<3;i++){t.restoreDeliveryHub(snapshot);assert.equal(t.hubTrays[0].body.shapes.length,1);assert.equal(t.hubTrays[1].body.shapes.length,ramp+1);assert.equal(t.world.contactmaterials.length,materials);}
 assert.deepEqual(plain(t.serializeDeliveryHub()),snapshot);
 assert.equal(t.startHubOrder(),'');fixture.advance(t,1);
 assert.doesNotThrow(()=>t.drawDeliveryHub());
 t.toggleHubTray(t.hubTrays[1]);fixture.advance(t,4);assert.doesNotThrow(()=>t.drawDeliveryHub());
});

test('only groups made wholly from mission products select explicit default contact materials',()=>{
 const {t}=fixture.setup(),ordinary=t.addQubit([0,.5,0]);
 assert.equal(ordinary.body.material,null);assert(ordinary.body.shapes.every(shape=>shape.material===null));
 assert.equal(t.applyHubProductMaterial(ordinary),false);
 function part(role,x){return {id:t.allocateUnitId(),shape:'cube',weight:1,p:t.V(x,.5,0),q:t.Q(),mood:{automation:{role}}};}
 const pair=t.makeGroup([part('product',1),part('product',1.09)]);
 assert.equal(pair.body.material,t.world.defaultMaterial);assert(pair.body.shapes.every(shape=>shape.material===t.world.defaultMaterial));
 const mixed=t.makeGroup([part('product',2),part('construction',2.09)]);
 assert.equal(mixed.body.material,null);assert(mixed.body.shapes.every(shape=>shape.material===null));
});

test('A transports five real outlet cubes over both curves into the intake and dispatches them',()=>{
 const map=fixture.mapA({count:5,rate:60}),{t,tray}=map,initial=t.scenePartCount();
 assert.equal(initial,113);
 const result=fixture.run(map,65);
 assert.deepEqual(result.emitted,[5]);assert.equal(result.done,1);assert.equal(result.received.load.length,5);
 assert(result.received.load.every(item=>item.members.length===1&&item.members[0].parts.length===1));
 assert(result.received.load.every(item=>item.members[0].parts.every(part=>!part.mood.hubManual&&part.mood.automation.role==='product')));
 assert.equal(t.scenePartCount(),initial);assert.equal(t.hubLoad(tray).items.length,0);
 assert(map.modules.every(({c})=>c.running));assert(result.remainingEnergy<1&&result.remainingEnergy>.90);
 assert(!result.errors.some(message=>/fuera|manipulad|obstru/.test(message)));
});
