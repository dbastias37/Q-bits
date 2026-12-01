const test=require('node:test');
const assert=require('node:assert/strict');
const shop=require('../assets/js/mission-workshop.js');
const part=(key,shape='cube',weight=1)=>({key,shape,weight,p:[key*.09,0,0],q:[0,0,0,1]});
const recipe=(...parts)=>({version:1,groups:[{parts}],joints:[]});
const inventory=(count=5)=>Array.from({length:count},(_,i)=>({id:i+1,shape:'cube',weight:1,available:true,mood:{energy:.32}}));
function session(options={}){
 let pieces=options.pieces||inventory(),balance=options.balance??30,price=options.price??0,record=options.record||recipe(part(0),part(1)),available=true;
 const api=shop.createSession({sessionId:'test',getRecipe:()=>record,getInventory:()=>pieces,getBalance:()=>balance,getPrice:()=>price,canPrepare:()=>available});
 return {api,get pieces(){return pieces;},setPieces:value=>pieces=value,setBalance:value=>balance=value,setPrice:value=>price=value,setRecord:value=>record=value,setAvailable:value=>available=value};
}

test('actual conveyor, battery and assembler recipes drive counts and matter',()=>{
 const {t}=require('./game-harness.cjs')();
 for(const [kind,count,cubes,couplers]of [['straight',30,18,12],['left',41,29,12],['right',41,29,12]]){
  const base=shop.materialSummary(t.conveyorBlueprintTemplate(kind));assert.equal(base.ok,true);assert.equal(base.count,count);assert.equal(base.matter,count);assert.equal(base.byShape.cube.count,cubes);assert.equal(base.byShape.coupler.count,couplers);
  const raised=shop.materialSummary(t.conveyorBlueprintTemplate(kind,true));assert.equal(raised.count,count+4);assert.equal(raised.matter,count+4);
 }
 const assembler=shop.materialSummary(t.assemblerBlueprintTemplate());assert.equal(assembler.count,254);assert.equal(assembler.matter,254);assert.equal(assembler.byShape.cube.count,178);assert.equal(assembler.byShape.coupler.count,36);assert.equal(assembler.byShape.pyramid.count,40);
 for(let i=1;i<=3;i++){const battery=shop.materialSummary(t.quickSingleRecord('battery',i));assert.equal(battery.count,i);assert.equal(battery.matter,i);}
});

test('fractional parts conserve matter and cannot substitute heavier recipe pieces',()=>{
 const split=recipe(...Array.from({length:6},(_,i)=>part(i,'pyramid',1/6))),needs=shop.materialSummary(split);
 assert.ok(Math.abs(needs.matter-1)<1e-10);assert.equal(needs.count,6);assert.equal(shop.describeMaterials(needs),'6 pirámides · 1 u');assert.equal(shop.formatMatter(1/6),'1/6');
 const pieces=split.groups[0].parts.map(p=>({id:p.key+10,shape:p.shape,weight:p.weight}));assert.equal(shop.plan(split,pieces).ok,true);
 const wrong=shop.plan(recipe(part(0,'pyramid',1)),pieces);assert.equal(wrong.ok,false);assert.equal(wrong.code,'material-missing');assert.deepEqual(wrong.missing,[{shape:'pyramid',weight:1,count:1,matter:1}]);
 assert.equal(shop.plan(recipe(part(0,'coupler')),inventory()).ok,false);
});

test('invalid recipe identities, inventory identities, weights and empty recipes are rejected',()=>{
 assert.equal(shop.materialSummary(recipe(part(0),part(0))).ok,false);
 for(const weight of [0,-1,NaN,Infinity])assert.equal(shop.materialSummary(recipe(part(0,'cube',weight))).ok,false);
 const absent=part(0);delete absent.weight;assert.equal(shop.materialSummary(recipe(absent)).ok,false);
 assert.equal(shop.materialSummary(recipe(part(0,'unknown'))).ok,false);assert.equal(shop.materialSummary(recipe()).ok,false);assert.equal(shop.materialSummary(null).ok,false);
 assert.equal(shop.plan(recipe(part(0)),[{id:1,shape:'cube',weight:1},{id:1,shape:'cube',weight:1}]).code,'inventory-invalid');
 for(const mode of ['equipment','knowledge']){const needs=shop.materialSummary({materialMode:mode,parts:[]});assert.equal(needs.ok,true);assert.equal(needs.matter,0);assert.equal(shop.materialSummary({materialMode:mode,parts:[part(0)]}).ok,false);}
});

test('reservations prevent overlap and cancellation releases the same physical IDs',()=>{
 const s=session({pieces:inventory(4)}),before=JSON.stringify(s.pieces),a=s.api.prepare('straight'),b=s.api.prepare('straight');
 assert.equal(a.ok,true);assert.equal(b.ok,true);assert.deepEqual(a.ids,[1,2]);assert.deepEqual(b.ids,[3,4]);assert.equal(s.api.prepare('third').code,'material-missing');
 assert.equal(s.api.snapshot().reservedMatter,4);assert.equal(JSON.stringify(s.pieces),before);
 assert.equal(s.api.cancel(a.token).ok,true);assert.equal(s.api.cancel(a.token).repeated,true);const c=s.api.prepare('third');assert.deepEqual(c.ids,[1,2]);assert.equal(JSON.stringify(s.pieces),before);
 assert.equal(s.api.commit(a.token,()=>{throw new Error('must not run');}).code,'reservation-closed');
});

test('wallet reservations use global balance without debiting or overcommitting it',()=>{
 const s=session({record:{materialMode:'equipment',parts:[]},balance:30,price:20}),a=s.api.prepare('shelf');assert.equal(a.ok,true);assert.equal(a.matter,0);assert.deepEqual(a.ids,[]);assert.equal(s.api.quote('reservoir').code,'currency-missing');assert.equal(s.api.snapshot().reservedCurrency,20);
 s.api.cancel(a.token);assert.equal(s.api.quote('reservoir').ok,true);s.setPrice(-1);assert.equal(s.api.quote('reservoir').code,'price-invalid');s.setPrice(1.5);assert.equal(s.api.quote('reservoir').code,'price-invalid');s.setPrice(5);s.setBalance(Infinity);assert.equal(s.api.quote('reservoir').code,'price-invalid');
});

test('adapted, production, held, foreign reserved and unavailable parts are excluded',()=>{
 const variants=[{available:false},{reserved:true},{held:true},{job:{}},{adapted:true},{production:{}},{externalBattery:{}},{sensor:{}},{gripper:{}},{trajectory:{}},{cutter:{}},...['production','externalBattery','sensor','gripper','trajectory','cutter'].map(key=>({mood:{[key]:{}}}))];
 for(const flags of variants){const result=shop.plan(recipe(part(0)),[{id:1,shape:'cube',weight:1,...flags}]);assert.equal(result.ok,false,JSON.stringify(flags));}
 assert.equal(shop.plan(recipe(part(0)),[{id:1,shape:'cube',weight:1,mood:{energy:0}}]).ok,true);
});

test('changed material or recipe closes an obsolete reservation without applying it',()=>{
 for(const change of [s=>s.setPieces(s.pieces.filter(p=>p.id!==1)),s=>{s.pieces[0].weight=.5;},s=>{s.pieces[0].mood.production={role:'product'};},s=>{s.pieces[0].available=false;},s=>s.setRecord({...recipe(part(0),part(1)),joints:[{a:0,b:1}]})]){
  const s=session(),a=s.api.prepare('straight');let calls=0;change(s);assert.equal(s.api.commit(a.token,()=>{calls++;return {ok:true};}).ok,false);assert.equal(calls,0);assert.equal(s.api.snapshot().reservedIds.length,0);
 }
});

test('preparation and confirmation are idempotent and commit only calls the real adapter once',()=>{
 const s=session(),before=JSON.stringify(s.pieces),a=s.api.prepare('straight',{requestKey:'press-1'}),repeated=s.api.prepare('straight',{requestKey:'press-1'});
 assert.equal(repeated.token,a.token);assert.equal(repeated.repeated,true);assert.equal(s.api.prepare('battery',{requestKey:'press-1'}).code,'request-conflict');
 let calls=0;const success=s.api.commit(a.token,plan=>{calls++;assert.deepEqual(plan.ids,a.ids);assert.equal(s.api.prepare('nested').code,'busy');assert.equal(s.api.commit(a.token,()=>({ok:true})).code,'busy');assert.equal(s.api.cancel(a.token).code,'busy');return {ok:true,receiptId:'placed-7',message:'Plano colocado.'};});
 assert.equal(success.ok,true);assert.equal(success.receipt.id,'placed-7');assert.equal(s.api.commit(a.token,()=>{calls++;return {ok:true};}).repeated,true);assert.equal(calls,1);assert.equal(s.api.snapshot().reservedIds.length,0);assert.equal(s.api.cancel(a.token).code,'already-committed');assert.equal(JSON.stringify(s.pieces),before);
});

test('a blocked destination retries safely; price and balance changes require rechecking',()=>{
 const s=session({price:10,balance:30}),a=s.api.prepare('straight');let calls=0;
 assert.equal(s.api.commit(a.token,()=>{calls++;return {ok:false,message:'Destino ocupado.'};}).message,'Destino ocupado.');assert.deepEqual(s.api.snapshot().reservedIds,a.ids);
 s.setPrice(15);assert.equal(s.api.commit(a.token,()=>{calls++;return {ok:true};}).code,'price-changed');s.setPrice(10);s.setBalance(5);assert.equal(s.api.commit(a.token,()=>{calls++;return {ok:true};}).code,'currency-missing');s.setBalance(30);s.setAvailable(false);assert.equal(s.api.commit(a.token,()=>{calls++;return {ok:true};}).code,'unavailable');s.setAvailable(true);
 assert.equal(s.api.commit(a.token,()=>{throw new Error('placement validation');}).ok,false);assert.equal(s.api.commit(a.token,()=>{calls++;return {ok:true};}).ok,true);assert.equal(calls,2);
});

test('an asynchronous commit adapter cannot be retried as a second purchase',()=>{
 const s=session(),a=s.api.prepare('straight');assert.equal(s.api.commit(a.token,()=>Promise.resolve({ok:true})).code,'async-unsupported');assert.equal(s.api.commit(a.token,()=>({ok:true})).code,'reservation-closed');
});

test('save restores receipts but cancels uncharged pending reservations atomically',()=>{
 const s=session({pieces:inventory(6)}),a=s.api.prepare('straight',{requestKey:'first'});s.api.commit(a.token,()=>({ok:true,receiptId:99}));const pending=s.api.prepare('battery',{requestKey:'second'}),saved=s.api.serialize(),loaded=session({pieces:inventory(6)});
 assert.deepEqual(loaded.api.restore(saved),{ok:true,cancelled:1});assert.equal(loaded.api.snapshot().reservedMatter,0);assert.equal(loaded.api.snapshot().reservedCurrency,0);assert.equal(loaded.api.commit(a.token,()=>{throw new Error('duplicate');}).repeated,true);assert.equal(loaded.api.commit(pending.token,()=>({ok:true})).code,'reservation-closed');assert.equal(loaded.api.prepare('third').token,'test:3');
 const state=loaded.api.serialize(),bad=JSON.parse(JSON.stringify(saved));bad.transactions[0].ids[0]=999;assert.equal(loaded.api.restore(bad).code,'save-invalid');assert.deepEqual(loaded.api.serialize(),state);
 const zero=JSON.parse(JSON.stringify(saved));zero.transactions[0].matter=0;assert.equal(loaded.api.restore(zero).ok,false);
});

test('catalogue describes actual alternatives without mixing currency and matter',()=>{
 const catalogue=shop.catalogue();for(const id of ['workshop','conveyor-straight','conveyor-left','conveyor-right','battery-1','battery-2','battery-3','sensor','assembler','power-reservoir','shelf','blueprint-conveyor-corners','blueprint-assembler'])assert.ok(catalogue.some(item=>item.id===id));
 catalogue[0].title='corrupted';assert.equal(shop.catalogue()[0].title,'Mesa de trabajo');const terms=shop.glossary();for(const id of ['product','compound','package','batch','autonomy','blueprint','currency'])assert.ok(terms.some(term=>term.id===id));assert.match(terms.find(term=>term.id==='matter').text,/seis pirámides/);assert.match(terms.find(term=>term.id==='shelf').text,/fuera de la cuota activa/);
});
