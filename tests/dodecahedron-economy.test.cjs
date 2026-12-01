const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const W=require('../assets/js/workshop.js');
const plain=value=>JSON.parse(JSON.stringify(value));
const piece=()=>({id:42,shape:'cube',weight:1,mood:{name:'Ada',energy:.5}});
const earn=(matter,key='custom:factory:tray0',ordinal=1,profile)=>{
 const result=W.awardDelivery(profile,{key,ordinal,matter});assert(result.ok,result.error);return result.profile;
};

test('Dodecaedro economy exposes immutable browser and CommonJS catalogues without changing physical version',()=>{
 const sandbox={};vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/workshop.js'),'utf8'),sandbox);
 assert.equal(sandbox.QBitsWorkshop.CURRENCY.name,'Dodecaedro');assert.equal(W.VERSION,1);assert.equal(W.CREDIT_PER_LEVEL,12);
 assert(Object.isFrozen(W.UNLOCKS));assert(W.UNLOCKS.every(Object.isFrozen));assert(W.UNLOCKS.filter(item=>item.rgb).every(item=>Object.isFrozen(item.rgb)));
 assert.equal(W.formatCurrency(41),'41');assert.equal(W.formatCurrency(Infinity),'∞');assert.equal(W.formatCurrency(NaN),'0');
});

test('old claimed levels and bought research migrate one-to-one without reissuing currency',()=>{
 const old={version:1,claimed:Array.from({length:20},(_,i)=>i+1),research:W.RESEARCH.map(item=>item.id),credits:4};
 const profile=W.normalizeProfile(old);assert.equal(profile.dodecahedra,4);assert.equal(profile.credits,4);assert.equal(profile.spent,236);assert.equal(profile.earned,240);
 assert.deepEqual(profile.research,old.research);assert.equal(profile.bench,3);assert.deepEqual(profile.deliveries,[]);assert.deepEqual(profile.missions,[]);
 assert.equal(W.awardCompleted(profile,{level1:true,level20:true}).added,0);assert.deepEqual(W.normalizeProfile(plain(profile)),profile);
});

test('a whole cube, six pyramids and twelve tetrahedra earn the same conserved-matter amount',()=>{
 for(const count of [1,6,12]){
  let profile;let paid=0;
  for(let ordinal=1;ordinal<=count;ordinal++){
   const result=W.awardDelivery(profile,{key:'custom:subdivision',ordinal,matter:1/count});assert(result.ok);paid+=result.added;profile=result.profile;
   assert.equal(result.added,ordinal===count?1:0,'fractional essence is not rounded up per delivery');
  }
  assert.equal(paid,1);assert.equal(profile.dodecahedra,1);assert.equal(profile.matterTicks,W.MATTER_SCALE);assert.equal(profile.matterRemainder,0);
 }
});

test('fractional material carries between different trays, missions and browser reloads',()=>{
 let profile=earn(.25,'custom:alpha:tray0');assert.equal(profile.dodecahedra,0);assert.equal(profile.matterRemainder,.25);
 profile=earn(.5,'custom:beta:tray1',1,plain(profile));assert.equal(profile.matterRemainder,.75);
 profile=W.awardMission(profile,'custom:alpha:complete').profile;assert.equal(profile.dodecahedra,12);assert.equal(profile.matterRemainder,.75);
 profile=earn(.25,'custom:gamma:tray0',1,plain(profile));assert.equal(profile.dodecahedra,13);assert.equal(profile.matterRemainder,0);
});

test('the same delivery ordinal cannot be paid twice after scene reset or restore',()=>{
 const profile=earn(5,'campaign:19:tray0',1),saved=plain(profile);
 for(const ordinal of [1,1]){
  const replay=W.awardDelivery(saved,{key:'campaign:19:tray0',ordinal,matter:500});assert(replay.ok);assert(replay.duplicate);assert.equal(replay.added,0);assert.deepEqual(replay.profile,saved);
 }
 const next=W.awardDelivery(saved,{key:'campaign:19:tray0',ordinal:2,matter:.5});assert(next.ok);assert(!next.duplicate);assert.equal(next.added,0);assert.equal(next.profile.matterRemainder,.5);
 assert.equal(W.awardDelivery(next.profile,{key:'campaign:19:tray0',ordinal:1,matter:5}).added,0);
});

test('legacy loaded tray counts establish a watermark without paying any historical gap',()=>{
 let result=W.awardDelivery(null,{key:'custom:legacy:tray0',ordinal:8,matter:2});assert(result.ok);assert.equal(result.added,2);
 result=W.awardDelivery(result.profile,{key:'custom:legacy:tray0',ordinal:12,matter:3});assert(result.ok);assert.equal(result.added,3);assert.equal(result.profile.credits,5);assert.equal(result.profile.deliveries[0].ordinal,12);
});

test('mission completion is finite and independent from conserved material receipts',()=>{
 const first=W.awardMission(null,'puzzle:01:complete');assert(first.ok);assert.equal(first.added,12);assert.equal(first.profile.dodecahedra,12);
 const again=W.awardMission(plain(first.profile),'puzzle:01:complete');assert(again.duplicate);assert.equal(again.added,0);
 const delivery=W.awardDelivery(again.profile,{key:'puzzle:01:tray0',ordinal:1,matter:3});assert.equal(delivery.added,3);assert.equal(delivery.profile.dodecahedra,15);
 const campaign=W.awardCompleted(delivery.profile,{level1:true});assert.equal(campaign.added,12);assert.equal(W.awardCompleted(campaign.profile,{level1:true}).added,0);
 assert.equal(W.awardMission(campaign.profile,'campaign:level1').ok,false,'campaign uses the existing canonical level receipt');
});

test('invalid balances, malformed receipt amounts and duplicate entries cannot manufacture essence',()=>{
 for(const receipt of [null,{}, {key:'x',ordinal:0,matter:1},{key:'x',ordinal:1.1,matter:1},{key:'x',ordinal:1,matter:NaN},{key:'x',ordinal:1,matter:Infinity},{key:'x',ordinal:1,matter:-1},{key:'x',ordinal:1,matter:0},{key:'x',ordinal:1,matter:W.MAX_DELIVERY_MATTER+1},{key:'__proto__',ordinal:1,matter:1}]){
  const result=W.awardDelivery(null,receipt);assert.equal(result.ok,false);assert.equal(result.added,0);assert.equal(result.profile.dodecahedra,0);
 }
 const valid=earn(7),receipt=valid.deliveries[0],raw={...valid,credits:Infinity,dodecahedra:Infinity,matterTicks:Infinity,deliveries:[receipt,receipt,{key:'invalid',ordinal:1,matterTicks:Infinity}],infinite:true,sandbox:true};
 const normalized=W.normalizeProfile(raw);assert.equal(normalized.dodecahedra,7);assert.equal(normalized.deliveries.length,1);
 assert.equal(W.normalizeProfile({credits:9999,dodecahedra:9999,unlocks:['mechanisms'],infinite:true}).dodecahedra,0);
});

test('custom missions can finance every workshop improvement without campaign level gates',()=>{
 let profile=earn(236);assert.deepEqual(profile.claimed,[]);
 for(const item of W.RESEARCH){const result=W.purchase(profile,item.id);assert(result.ok,`${item.id}: ${result.error}`);profile=result.profile;}
 assert.equal(profile.credits,0);assert.equal(profile.bench,3);assert.equal(profile.research.length,W.RESEARCH.length);assert.deepEqual(profile.claimed,[]);
 assert.equal(W.purchase(profile,'sensor').ok,false);assert.equal(W.purchase(profile,'sensor').profile.credits,0);
});

test('mechanisms, torque tiers and cosmetics debit the same wallet with prerequisites',()=>{
 let profile=earn(160);
 assert.equal(W.purchaseUnlock(profile,'torque3').ok,false);
 for(const id of ['mechanisms','torque2','torque3','neon-calypso','neon-violet','neon-amber']){
  const result=W.purchaseUnlock(profile,id);assert(result.ok,result.error);assert.equal(result.cost,W.UNLOCKS.find(item=>item.id===id).cost);profile=result.profile;assert(W.hasUnlock(profile,id));
 }
 assert.equal(profile.dodecahedra,52);const sensor=W.purchase(profile,'sensor');assert(sensor.ok);assert.equal(sensor.profile.dodecahedra,44);
 assert.equal(W.purchaseUnlock(profile,'mechanisms').ok,false);assert.equal(W.purchaseUnlock(profile,'missing').ok,false);
 assert.deepEqual(W.normalizeProfile(plain(sensor.profile)),sensor.profile);
});

test('existing campaign mechanism and torque access remain available without a second purchase',()=>{
 for(const progress of [{level5:true},{level19:true}])assert(W.hasUnlock(null,'mechanisms',progress));
 const profile=W.awardCompleted(null,{level16:true,level18:true}).profile;
 assert(W.hasUnlock(profile,'torque2'));assert(W.hasUnlock(profile,'torque3'));assert.equal(W.purchaseUnlock(profile,'torque2').ok,false);assert.equal(profile.dodecahedra,24);
 assert(W.hasUnlock(null,'torque2',{level18:true}));assert(W.hasUnlock(null,'torque3',{level18:true}));
 assert.equal(W.hasUnlock(null,'torque3',Object.create({level18:true})),false);
 assert.equal(W.hasUnlock(null,'neon-calypso',{level18:true}),false);
});

test('selected neon survives restart only when it is owned and selection never charges twice',()=>{
 let profile=earn(20);assert.equal(W.selectNeon(profile,'neon-violet').ok,false);
 profile=W.purchaseUnlock(profile,'neon-violet').profile;const selected=W.selectNeon(profile,'neon-violet');assert(selected.ok);assert.equal(selected.profile.credits,12);assert.equal(W.normalizeProfile(plain(selected.profile)).neon,'neon-violet');
 assert.equal(W.selectNeon(selected.profile,'default').profile.neon,'default');assert.equal(W.normalizeProfile({...profile,neon:'neon-amber'}).neon,'default');
});

test('sandbox view grants every capability without earning, spending or serializing infinite currency',()=>{
 const original=earn(.5),sandbox=W.effectiveProfile(original,{sandbox:true});assert.equal(sandbox.dodecahedra,Infinity);assert.equal(sandbox.bench,3);assert.equal(sandbox.research.length,W.RESEARCH.length);assert.equal(sandbox.unlocks.length,W.UNLOCKS.length);
 assert(W.hasUnlock(sandbox,'mechanisms'));assert(W.hasUnlock(sandbox,'neon-amber'));assert.equal(W.researchStatus(sandbox,'sensor').owned,true);assert.equal(W.unlockStatus(sandbox,'torque3').owned,true);
 const fitted=W.planPartUpgrade(piece(),{sensor:true,battery:3,lightweight:3,movement:3},sandbox);assert.equal(fitted.error,undefined);assert.equal(fitted.part.weight,.8);
 assert.deepEqual(plain(sandbox),original);assert.deepEqual(W.normalizeProfile(sandbox),original);assert.deepEqual(W.normalizeProfile(plain(sandbox)),original);
 assert.equal(W.awardCompleted(sandbox,{level20:true}).added,0);assert.equal(W.awardMission(sandbox,'custom:bank').added,0);assert.equal(W.awardDelivery(sandbox,{key:'custom:bank:tray0',ordinal:1,matter:20}).added,0);
 assert.deepEqual(plain(W.awardCompleted(sandbox,{level20:true}).profile),original);assert.deepEqual(original.claimed,[]);assert.equal(original.dodecahedra,0);
 sandbox.claimed.push(20);sandbox.deliveries[0].matterTicks=200*W.MATTER_SCALE;sandbox.missions.push('forged:runtime');
 assert.deepEqual(plain(sandbox),original,'runtime arrays do not alias the durable view captured by toJSON');
});

test('interleaved valid purchases never discard previously paid unlocks or research',()=>{
 let profile=earn(500);const boughtResearch=[],boughtUnlocks=[];
 for(const [kind,id]of [['unlock','neon-violet'],['research','sensor'],['unlock','mechanisms'],['research','bench2'],['unlock','torque2'],['research','battery2'],['unlock','torque3'],['research','bench3'],['research','battery3']]){
  const before=profile.credits,result=kind==='unlock'?W.purchaseUnlock(profile,id):W.purchase(profile,id);assert(result.ok,result.error);profile=plain(result.profile);
  (kind==='unlock'?boughtUnlocks:boughtResearch).push(id);assert.equal(profile.credits,before-result.cost);
  assert(boughtUnlocks.every(key=>profile.unlocks.includes(key)));assert(boughtResearch.every(key=>profile.research.includes(key)));
  assert.deepEqual(W.normalizeProfile(profile),profile);
 }
});

test('tablet currency preview draws the actual pentagonal jewel with bounded flat facets and two white glints',()=>{
 const sandbox={};vm.runInNewContext(fs.readFileSync(require.resolve('../assets/js/workshop-panel.js'),'utf8'),sandbox);
 const geometry=require('../assets/js/dodecahedron-fx.js').geometry;
 const draws=[],context={path:[],clearRect(){},fillRect(){},createRadialGradient(){return {addColorStop(){}};},beginPath(){this.path=[];},moveTo(x,y){this.path.push([x,y]);},lineTo(x,y){this.path.push([x,y]);},closePath(){},fill(){draws.push({kind:'fill',style:this.fillStyle,path:this.path.slice()});},stroke(){draws.push({kind:'stroke',style:this.strokeStyle,path:this.path.slice(),width:this.lineWidth});},fillText(){}};
 const canvas={getContext:()=>context};sandbox.QBitsWorkshopPanel.drawPreview(canvas,{kind:'currency',mesh:geometry});
 const facets=draws.filter(item=>item.kind==='fill'),glints=draws.filter(item=>item.kind==='stroke'&&item.style==='rgba(255,255,255,.98)');
 assert.equal(canvas.width,620);assert.equal(canvas.height,280);assert.equal(facets.length,6);assert(facets.every(face=>face.path.length===5));assert.equal(new Set(facets.map(face=>face.style)).size,3);assert.equal(glints.length,2);
 assert(facets.concat(glints).every(face=>face.path.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=620&&y>=0&&y<260)));
 draws.length=0;sandbox.QBitsWorkshopPanel.drawPreview(canvas,{kind:'currency',mesh:geometry,swatch:'#ffb33d'});assert(draws.some(item=>item.kind==='fill'&&item.style.includes('255,211,72')),'selected neon color tints the bright facet');
});

test('global unlock and color actions remain valid when an unrelated bench piece changes',()=>{
 const createGame=require('./game-harness.cjs'),game=createGame();let target=1,kind='unlock',applied=0;
 const panel=game.sandbox.QBitsWorkshopPanel.create({
  snapshot:()=>({researchOnly:true,dodecahedra:30,target:{id:target,summary:'Pieza '+target}}),
  inspect:()=>({title:'Desbloqueo global',allowed:true,targetId:target,action:{kind,key:'neon-violet'},preview:{}}),
  apply:()=>{applied++;return {ok:true};}
 });
 panel.open('upgrades');assert.equal(game.sandbox.document.querySelector('#workshop-tab-bodies').hidden,true);assert.equal(game.sandbox.document.querySelector('#workshop-target').textContent,'Moneda global · mejoras y desbloqueos');
 target=2;game.sandbox.document.querySelector('#workshop-apply').click();assert.equal(applied,1);
 kind='neon';panel.refresh();target=3;game.sandbox.document.querySelector('#workshop-apply').click();assert.equal(applied,2);
 kind='upgrade';panel.refresh();target=4;game.sandbox.document.querySelector('#workshop-apply').click();assert.equal(applied,2,'actual piece adaptations must still revalidate their exact target');
});

test('explicit sandbox options are local to the call and forged runtime flags do not unlock adaptations',()=>{
 const profile=W.normalizeProfile();assert.equal(W.planPartUpgrade(piece(),{sensor:true},profile,{sandbox:true}).error,undefined);
 assert(W.planPartUpgrade(piece(),{sensor:true},{...profile,infinite:true,sandbox:true,credits:Infinity,research:['sensor']}).error);
 assert.equal(W.availableResearch(profile,undefined,{sandbox:true}).every(item=>item.owned),true);assert.equal(W.availableResearch(profile).some(item=>item.owned),false);
 assert.equal(W.hasUnlock(profile,'neon-amber',undefined,{sandbox:true}),true);assert.equal(W.hasUnlock(profile,'neon-amber'),false);
});

test('delivery valuation can include a lightweight piece bound ballast without losing material',()=>{
 const sandbox=W.effectiveProfile(null,{sandbox:true}),adapted=W.planPartUpgrade(piece(),{lightweight:3},sandbox).part,balance=W.materialBalance(adapted);
 assert.equal(balance.piece,.8);assert(Math.abs(balance.bench-.2)<1e-12);assert.equal(balance.total,1);
 const result=W.awardDelivery(null,{key:'custom:ballast',ordinal:1,matter:balance.total});assert(result.ok);assert.equal(result.added,1);
 assert.equal(adapted.id,42);assert.equal(adapted.mood.energy,.5);assert.equal(adapted.weight,.8,'the currency model never consumes or rewrites physical parts');
});
