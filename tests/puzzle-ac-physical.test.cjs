'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fixture=require('./puzzle-ac-physical-fixture.cjs');

function verify(map,result,{pieces,batches,count,emitted}){
 const {t,tray}=map;
 assert.equal(result.done,batches,'all batches must be physically dispatched');
 assert.deepEqual(result.emitted,emitted);assert.equal(result.receipts.length,batches);
 assert(result.receipts.every(receipt=>receipt.load.length===count));
 const delivered=result.receipts.flatMap(receipt=>receipt.load.flatMap(item=>item.members.flatMap(g=>g.parts.map(p=>p.id))));
 assert.equal(new Set(delivered).size,delivered.length,'no original identity can be delivered twice');
 assert.deepEqual(delivered.slice().sort((a,b)=>a-b),result.emittedIds.slice().sort((a,b)=>a-b));
 assert(result.receipts.every(receipt=>receipt.load.every(item=>item.members.every(g=>g.parts.every(p=>!p.mood.hubManual)))));
 assert.equal(t.scenePartCount(),pieces,'only construction remains after the shipments');
 assert.equal(t.hubLoad(tray).items.length,0);assert(map.feeders.every(source=>!source.enabled));
 assert(map.modules.every(({c})=>c.running),'no section stops from overload or loss of energy');
 assert(result.remainingEnergy>0&&result.remainingEnergy<1);
}

test('C first contract sends two batches of ten singles from A with source B still visible and off',()=>{
 const map=fixture.mapCSingles({count:10,rate:12,repeats:2}),result=fixture.run(map,270);
 verify(map,result,{pieces:233,batches:2,count:10,emitted:[20]});
 assert.equal(map.unused.enabled,false);assert(map.t.ceilingFeeders.includes(map.unused));
 assert.equal(map.t.hubTrays.length,2);assert.equal(map.t.hubTrays[1].done,0);
});

test('C final contract forms and dispatches three batches of ten pairs through both curves and five straight extensions',()=>{
 const map=fixture.mapC({far:true,count:10,rate:12,repeats:3}),result=fixture.run(map,380);
 verify(map,result,{pieces:487,batches:3,count:10,emitted:[30,30]});
 assert(result.receipts.every(receipt=>receipt.load.every(item=>item.members.length===1&&item.members[0].parts.length===2)));
 assert(result.remainingEnergy>.5);assert.equal(map.t.hubTrays[0].done,0);
});
