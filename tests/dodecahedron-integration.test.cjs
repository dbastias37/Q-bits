'use strict';
// Real game and Cannon integration with DOM/GPU stubs. These checks exercise
// delivery and saves; browser appearance requires a separate visual review.
const test = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('./game-harness.cjs');
const hub = require('../assets/js/delivery-hub.js');
const production = require('../assets/js/campaign-production.js');
const saves = require('../assets/js/save-games.js');
const clone = value => JSON.parse(JSON.stringify(value));

function memory() {
  const values = new Map(),mem={values,fail:false};
  mem.storage={getItem:key => values.get(key) ?? null,
    setItem(key,value){if(mem.fail)throw new Error('QuotaExceededError');values.set(key,String(value));},
    removeItem:key => values.delete(key)};
  return mem;
}
function playable(game) {
  const {t,sandbox} = game;
  Object.assign(t.story,{ready:true,started:true,mode:'playing'});
  sandbox.document.body.dataset.booting = 'false';
  sandbox.document.pointerLockElement = t.canvas;
  t.applyPreferences({physicsHz:60,shadows:'off',music:false,guideVoice:false,footsteps:false,joinSounds:false});
  return game;
}
function campaign(level,mem=memory()) {
  const game = playable(createGame({storage:mem.storage,graphics:false}));
  game.t.beginCampaignLevel(level);game.t.hideStoryDialogue();
  return {...game,mem};
}
function lab(mem=memory()) {
  const game = playable(createGame({storage:mem.storage,graphics:false}));
  game.t.clearNarrativeScene();
  Object.assign(game.t.story,{scene:'lab',phase:'idle',progress:{}});
  return {...game,mem};
}
async function prepared(mem=memory()) {
  const game = createGame({storage:mem.storage,graphics:false});
  let ready = false;
  const promise = game.api.prepare().then(() => {ready = true;});
  for (let i=0;i<80&&!ready;i++) {game.frame();await Promise.resolve();await Promise.resolve();}
  await promise;game.sandbox.document.body.dataset.booting='false';game.api.menu();
  game.t.applyPreferences({physicsHz:60,shadows:'off',music:false,guideVoice:false,footsteps:false,joinSounds:false});
  return {...game,mem};
}
async function editor(mem=memory()) {
  const game = await prepared(mem);
  assert(game.api.sceneEditor.open().ok);
  game.sandbox.document.pointerLockElement = game.t.canvas;
  return game;
}
function until(game,condition,seconds=60,navigate=false) {
  for (let i=0;i<Math.ceil(seconds*60)&&!condition();i++) {
    if (navigate) game.navigationUntilIdle();
    game.t.stepSimulation(1/60);
  }
  assert(condition(),'condition reached before '+seconds+' simulated seconds');
}
function advance(game,seconds) {
  for (let i=0;i<Math.ceil(seconds*60);i++) game.t.stepSimulation(1/60);
}
function balance(t) {
  const profile = t.getWorkshopProfile();
  assert.equal(profile.credits,profile.dodecahedra,'legacy accessor and global denomination agree');
  return profile.dodecahedra;
}
function tray(t,count=1,repeat=2) {
  const result = t.createHubTray({wall:'north',u:0,v:.7});assert(result);
  result.rows=[{kind:'cube',count,repeat}];return result;
}
function begin(game) {
  assert.equal(game.t.startHubOrder(),'');
  until(game,()=>game.t.hubTrays.every(t=>t.phase==='open'),2);
}
function drop(t,tray,shape='cube',x=0,weight=1) {
  const p=hub.at(tray,t.room,x,.27,.95);
  return t.addQubit([p.x,p.y,p.z],weight,shape);
}
function productionAudit(t,s) {
  const material=t.groups.filter(g=>g.parts.some(p=>p.mood.production?.batch===s.batch));
  const physical=material.flatMap(g=>Array.from(g.parts)).concat(s.buffer,s.packJob?.parts||[]);
  const delivered=Array.from(s.ledger.accepted).flatMap(item=>Array.from(item.ids||[item.id]));
  const all=[...s.ledger.stock,...physical.map(p=>p.id),...delivered];
  assert.deepEqual(all.sort((a,b)=>a-b),Array.from(s.entries,p=>p.id).sort((a,b)=>a-b));
  assert.equal(new Set(all).size,all.length,'each original identity has one inventory location');
  assert.equal(production.totals(s.ledger).totalMass,s.goal.units*.5);
  return material;
}

test('campaign trays pay at delivery, preserve material accounting and do not pay a replay after reload',()=>{
  const mem=memory(),game=campaign(19,mem),{t}=game,s=t.story.campaign.production;
  assert.equal(t.dodecaSandbox(),false);assert.equal(balance(t),0);assert(t.startProduction());
  until(game,()=>s.ledger.accepted.length===1||s.failed,25);assert(!s.failed,s.reason);
  assert.equal(balance(t),0,'the first half-unit is retained as a fractional currency receipt');
  assert(t.getDodecaFX().count>0,'even a fractional approved delivery visibly releases essence');
  const bodies=t.world.bodies.length;assert.doesNotThrow(()=>t.renderScene());
  assert.equal(t.world.bodies.length,bodies,'drawing essence never creates physical world bodies');
  productionAudit(t,s);
  until(game,()=>s.ledger.accepted.length===2||s.failed,25);assert(!s.failed,s.reason);
  assert.equal(balance(t),1,'two delivered half-units make one Dodecaedro before mission completion');
  assert(!t.story.progress.level19);productionAudit(t,s);
  until(game,()=>s.complete||s.failed);assert(s.complete,s.reason);
  assert.equal(balance(t),1);assert.equal(productionAudit(t,s).length,0);
  const previousIds=Array.from(s.entries,p=>p.id);
  assert(t.resetProduction());assert.notDeepEqual(Array.from(s.entries,p=>p.id),previousIds);
  assert(t.startProduction());until(game,()=>s.complete||s.failed);assert(s.complete,s.reason);
  assert.equal(balance(t),1,'a new physical batch cannot pay the same campaign delivery positions twice');
  t.showCampaignResults();assert.equal(balance(t),13,'mission completion adds its own one-time twelve');
  const reloaded=campaign(19,mem),r=reloaded.t,again=r.story.campaign.production;
  assert.equal(balance(r),13);assert(r.startProduction());until(reloaded,()=>again.complete||again.failed);
  assert(again.complete,again.reason);assert.equal(balance(r),13);
  assert.equal(r.getDodecaFX().count,0,'a repeated receipt does not display a second paid reward');
  r.showCampaignResults();assert.equal(balance(r),13,'campaign replay cannot farm the completion bonus');
});

test('the six-package production tray converts all six conserved units in one accepted shipment',()=>{
  const game=campaign(20),{t}=game,s=t.story.campaign.production;
  assert(t.startProduction());until(game,()=>s.tray.phase==='pulse'||s.failed);
  assert(!s.failed,s.reason);assert.equal(s.ledger.accepted.length,0);assert.equal(balance(t),0);
  assert.equal(s.tray.loads.length,6);productionAudit(t,s);
  until(game,()=>s.complete||s.failed);assert(s.complete,s.reason);
  assert.equal(s.ledger.accepted.length,6);assert.equal(balance(t),6);
  assert.equal(productionAudit(t,s).length,0);assert(!t.story.progress.level20);
});

test('custom HUB pays each approved tray and its completion once across snapshot replay and reset',async()=>{
  const game=await editor(),{t,api,mem}=game,f=tray(t);
  assert.equal(t.dodecaSandbox(),false,'a custom mission does not inherit the bank wallet');
  begin(game);const before=clone(api.sceneEditor.capture().data),contract=t.serializeDeliveryHub().orderId;
  assert.equal(typeof contract,'string');assert(contract.length>0);
  const first=drop(t,f);until(game,()=>f.done===1,10);
  assert.equal(balance(t),1);assert(!t.groups.includes(first));assert(!t.world.bodies.includes(first.body));
  const partial=api.sceneEditor.capture();assert(partial.ok);assert.equal(partial.data.snapshot.deliveryHub.orderId,contract);
  until(game,()=>f.phase==='open',3);drop(t,f);until(game,()=>f.done===2,10);
  assert.equal(balance(t),14,'two units plus one twelve-Dodecaedro mission reward');
  const persisted=mem.values.get('qbits.workshop.v1');assert(persisted);
  assert(api.sceneEditor.open(before).ok);let restored=t.hubTrays[0];
  assert.equal(t.serializeDeliveryHub().orderId,contract);assert.equal(balance(t),14);
  drop(t,restored);until(game,()=>restored.done===1,10);assert.equal(balance(t),14);
  until(game,()=>restored.phase==='open',3);drop(t,restored);until(game,()=>restored.done===2,10);
  assert.equal(balance(t),14);assert.equal(t.getWorkshopProfile().earned,JSON.parse(persisted).earned);
  t.resetHubOrder();assert.equal(t.serializeDeliveryHub().orderId,contract);
  begin(game);restored=t.hubTrays[0];drop(t,restored);until(game,()=>restored.done===1,10);
  assert.equal(balance(t),14,'resetting a contract does not reset the global receipt');
});

for(const bad of ['wrong','extra','manual','changed'])test('a '+bad+' HUB load cannot create currency or consume its rejected originals',async()=>{
  const game=await editor(),{t}=game,f=tray(t);begin(game);
  const original=drop(t,f,bad==='wrong'?'tetra':'cube');
  if(bad==='extra')drop(t,f,'cube',.22);
  if(bad==='manual'){
    t.grabQubit({g:original,part:original.parts[0],point:original.body.position.clone(),distance:1});
    assert(t.getHeld());t.releaseQubit();
  }
  if(bad==='changed'){
    until(game,()=>f.phase==='pulse',10);assert.equal(balance(t),0);drop(t,f,'coupler',.22);
  }
  until(game,()=>f.phase==='error',10);
  assert.equal(balance(t),0);assert.equal(f.done,0);assert(t.groups.includes(original));
  assert(t.world.bodies.includes(original.body));
  advance(game,2);assert.equal(balance(t),0);assert.equal(f.done,0);
});

test('bank upgrades are fully usable without modifying the finite campaign wallet or research',()=>{
  const game=lab(),{t,mem,sandbox}=game;
  const before=clone(t.getWorkshopProfile()),saved=mem.values.get('qbits.workshop.v1');
  assert(t.dodecaSandbox());const effective=t.effectiveWorkshopProfile();
  assert.equal(effective.credits,Infinity);assert.equal(effective.dodecahedra,Infinity);assert.equal(effective.bench,3);
  assert(sandbox.QBitsWorkshop.RESEARCH.every(item=>effective.research.includes(item.id)));
  t.awardDodecaDelivery('test:bank',1,100,t.V());t.awardDodecaMission('test:bank',t.V());
  t.setupWorkshop();const p=t.getWorkshopBench().p,g=t.addQubit([p.x,p.y+.055,p.z]);
  assert(t.applyWorkshopUpgrade(g.parts[0].id,{sensor:true,battery:3,lightweight:3,movement:3}));
  assert.equal(sandbox.QBitsWorkshop.partState(t.rotorPart(g.parts[0].id).part).battery,3);
  assert.deepEqual(clone(t.getWorkshopProfile()),before);assert.equal(mem.values.get('qbits.workshop.v1'),saved);
  t.beginCampaignLevel(13);t.hideStoryDialogue();assert(!t.dodecaSandbox());
  assert.equal(t.effectiveWorkshopProfile().credits,0);assert.equal(t.effectiveWorkshopProfile().bench,1);
  assert.equal(t.effectiveWorkshopProfile().research.length,0,'free bank research cannot travel into campaign');
});

test('benchmark uses infinite capabilities and returns without crediting the persistent player',async()=>{
  const game=await prepared(),{t,api,mem,sandbox}=game,doc=sandbox.document;
  for(const name of ['stations','drones','belts','cubes','release'])doc.getElementById('bench-'+name).value='0';
  const before=clone(t.getWorkshopProfile()),saved=mem.values.get('qbits.workshop.v1');
  assert(api.openBenchmark());for(let i=0;i<5;i++)game.frame(i*17);
  assert(t.dodecaSandbox());assert.equal(t.effectiveWorkshopProfile().credits,Infinity);
  t.awardDodecaDelivery('test:benchmark',1,2000,t.V());t.awardDodecaMission('test:benchmark',t.V());
  doc.getElementById('bench-exit').click();assert.equal(t.story.mode,'menu');
  assert.deepEqual(clone(t.getWorkshopProfile()),before);assert.equal(mem.values.get('qbits.workshop.v1'),saved);
});

test('Puzle 01 keeps its five physical companions while a valid autonomous cargo also awards essence once',()=>{
  const game=lab(),{t}=game;t.startPuzzle();assert(!t.dodecaSandbox());
  const deliver=()=>{
    const p=t.puzzle.portals[0],c=t.cargos.find(c=>c.puzzleStage===0),original=Array.from(t.groups,g=>g.parts[0].id);
    assert.equal(original.length,5);assert(t.beginHaul(c,[...t.groups],t.V(p.x,0,p.z+c.size/2+.025)));
    until(game,()=>t.puzzle.stage===1,30,true);
    assert.equal(t.puzzle.earned,4);assert.equal(t.groups.length,9);assert(!t.cargos.includes(c));
    assert(original.every(id=>t.rotorPart(id)),'the original crew remains intact');
    assert.equal(new Set(t.groups.flatMap(g=>Array.from(g.parts,p=>p.id))).size,9);
  };
  deliver();assert.equal(balance(t),1);
  t.startPuzzle();deliver();assert.equal(balance(t),1,'restarting the puzzle does not duplicate currency');
});

test('purchased mechanism access and the selected neon survive a new campaign and browser reload',async()=>{
  const mem=memory(),game=await prepared(mem),{t}=game;
  assert(t.newSavedGame('campaign'));assert(!t.mechanismsUnlocked());
  assert(t.awardDodecaMission('test:commission-a',t.V()).ok);
  assert(t.awardDodecaMission('test:commission-b',t.V()).ok);
  assert.equal(balance(t),24);assert(t.purchaseDodecaUnlock('mechanisms'));
  assert.equal(balance(t),0);assert(t.mechanismsUnlocked());
  assert.equal(t.purchaseDodecaUnlock('mechanisms'),false,'the owned license cannot charge twice');
  assert(t.awardDodecaMission('test:commission-c',t.V()).ok);
  assert(t.purchaseDodecaUnlock('neon-calypso'));assert(t.selectDodecaNeon('neon-calypso'));
  assert.equal(t.selectDodecaNeon('neon-violet'),false,'an unpurchased color cannot be equipped');
  assert.equal(balance(t),4);const wallet=clone(t.getWorkshopProfile());
  assert(t.newSavedGame('campaign'));assert.deepEqual(clone(t.story.progress),{});
  assert(t.mechanismsUnlocked());assert.deepEqual(clone(t.getWorkshopProfile()),wallet);
  const reloaded=await prepared(mem),r=reloaded.t;r.beginCampaignLevel(2);r.hideStoryDialogue();
  assert(r.mechanismsUnlocked());assert(r.creationChoiceAllowed('rotor'));
  assert.equal(r.getWorkshopProfile().neon,'neon-calypso');assert.equal(balance(r),4);
  assert(!r.story.progress.level5,'the license is owned independently of campaign milestones');
});

test('invalid contract identities fail native scene validation before replacing a live HUB or wallet',async()=>{
  const game=await editor(),{t,api}=game,f=tray(t),capture=api.sceneEditor.capture();assert(capture.ok);
  const state=clone(capture.data),wallet=clone(t.getWorkshopProfile()),id=state.snapshot.deliveryHub.orderId;
  for(const invalidId of ['',null,123,'x'.repeat(97),'hub/../../other','<script>']){
    const bad=clone(state);bad.snapshot.deliveryHub.orderId=invalidId;
    assert.equal(saves.validate('lab',bad).ok,false,String(invalidId));
    assert.equal(api.sceneEditor.open(bad).ok,false,String(invalidId));
    assert.equal(t.hubTrays[0],f);assert.equal(t.serializeDeliveryHub().orderId,id);
    assert.deepEqual(clone(t.getWorkshopProfile()),wallet);
  }
});

test('legacy HUB scenes derive one stable identity and cannot pay again after reload or reset',async()=>{
  const mem=memory(),game=await editor(mem),{t,api}=game;tray(t);begin(game);
  const legacy=clone(api.sceneEditor.capture().data);delete legacy.snapshot.deliveryHub.orderId;
  assert(saves.validate('lab',legacy).ok);assert(api.sceneEditor.open(legacy).ok);
  const id=t.serializeDeliveryHub().orderId;assert.match(id,/^legacy-/);
  const f=t.hubTrays[0];drop(t,f);until(game,()=>f.done===1,10);assert.equal(balance(t),1);
  until(game,()=>f.phase==='open',3);drop(t,f);until(game,()=>f.done===2,10);assert.equal(balance(t),14);
  const reloaded=await editor(mem),r=reloaded.t;assert(reloaded.api.sceneEditor.open(legacy).ok);
  assert.equal(r.serializeDeliveryHub().orderId,id);
  let restored=r.hubTrays[0];drop(r,restored);until(reloaded,()=>restored.done===1,10);
  assert.equal(balance(r),14);r.resetHubOrder();assert.equal(r.serializeDeliveryHub().orderId,id);
  begin(reloaded);restored=r.hubTrays[0];drop(r,restored);until(reloaded,()=>restored.done===1,10);
  assert.equal(balance(r),14,'legacy migration and reset share the persistent delivery receipt');
});

test('converting resource matter into companions and deleting ordinary pieces never awards delivery currency',()=>{
  const game=campaign(9),{t}=game;t.story.encounter=null;
  const s=t.story.campaign.sources[0],original=new Set(t.groups.flatMap(g=>Array.from(g.parts,p=>p.id))),
    material=s.material,wallet=clone(t.getWorkshopProfile());
  // Put the original finite resource at its ordinary converter. The production
  // scene director then consumes it and emits its real replacement companions.
  material.body.position.x=s.intake.x;material.body.position.z=s.intake.z;material.body.aabbNeedsUpdate=true;
  for(let i=0;i<1800&&s.state!=='done';i++){t.tickStory(1/60);t.stepSimulation(1/60);}
  assert.equal(s.state,'done');assert.equal(s.produced,s.units);assert(!t.cargos.includes(material));
  const generated=t.groups.filter(g=>g.parts.every(p=>!original.has(p.id)));
  assert.equal(generated.length,s.units);assert.deepEqual(clone(t.getWorkshopProfile()),wallet);
  for(const g of generated)t.removeGroup(g);
  const ordinary=t.addQubit([0,.3,2]);t.removeGroup(ordinary);
  assert.deepEqual(clone(t.getWorkshopProfile()),wallet);assert.equal(t.getDodecaFX().count,0);
});

test('a full browser store retains an approved HUB payload and retry credits its original units once',async()=>{
  const game=await editor(),{t,mem}=game,f=tray(t,1,1);begin(game);
  const original=drop(t,f),ids=Array.from(original.parts,p=>p.id),wallet=clone(t.getWorkshopProfile());
  until(game,()=>f.phase==='pulse',10);mem.fail=true;
  until(game,()=>f.phase==='error',3);
  assert.equal(f.done,0);assert(t.groups.includes(original));assert(t.world.bodies.includes(original.body));
  assert.deepEqual(Array.from(original.parts,p=>p.id),ids);assert.equal(t.getDodecaFX().count,0);
  assert.deepEqual(clone(t.getWorkshopProfile()),wallet,'a failed durable receipt cannot become spendable');
  assert.match(f.message,/guard|almacen|navegador/i);
  mem.fail=false;until(game,()=>f.phase==='open',2);t.toggleHubTray(f);
  until(game,()=>f.done===1,10);assert.equal(balance(t),13,'one original unit and the final mission bonus commit together');assert(!t.groups.includes(original));
  assert(!t.world.bodies.includes(original.body));assert.equal(JSON.parse(mem.values.get('qbits.workshop.v1')).dodecahedra,13);
  until(game,()=>f.phase==='open',3);advance(game,2);assert.equal(balance(t),13);
});

test('production cannot consume its original load or mutate accepted IDs when the currency receipt cannot be saved',()=>{
  const game=campaign(19),{t,mem}=game,s=t.story.campaign.production,wallet=clone(t.getWorkshopProfile());
  assert(t.startProduction());until(game,()=>s.tray.phase==='sending'||s.failed,30);assert(!s.failed,s.reason);
  const original=Array.from(s.tray.loads),ids=original.flatMap(g=>Array.from(g.parts,p=>p.id));
  assert.equal(original.length,1);mem.fail=true;until(game,()=>s.failed,3);
  assert.equal(s.ledger.accepted.length,0);assert.equal(t.getDodecaFX().count,0);
  assert(original.every(g=>t.groups.includes(g)&&t.world.bodies.includes(g.body)));
  assert.deepEqual(original.flatMap(g=>Array.from(g.parts,p=>p.id)),ids);productionAudit(t,s);
  assert.deepEqual(clone(t.getWorkshopProfile()),wallet);assert.match(s.reason,/guard|almacen|navegador/i);
  mem.fail=false;assert(t.resetProduction());assert(t.startProduction());until(game,()=>s.complete||s.failed);
  assert(s.complete,s.reason);assert.equal(balance(t),1);productionAudit(t,s);
});

test('an unsaved Puzle 01 receipt returns the original cargo, then a recovered store admits one real delivery',()=>{
  const game=lab(),{t,mem}=game;t.startPuzzle();
  const p=t.puzzle.portals[0],cargo=t.cargos.find(c=>c.puzzleStage===0),original=Array.from(t.groups,g=>g.parts[0].id),
    wallet=clone(t.getWorkshopProfile());
  const haul=()=>{
    assert(t.beginHaul(cargo,[...t.groups],t.V(p.x,0,p.z+cargo.size/2+.025)));
  };
  mem.fail=true;haul();until(game,()=>p.trayState?.phase==='error',30,true);
  assert.equal(t.puzzle.stage,0);assert.equal(p.completed,false);assert.equal(t.puzzle.pendingRewards,0);
  assert.equal(t.puzzle.earned,0);assert(t.cargos.includes(cargo));assert(t.world.bodies.includes(cargo.body));
  assert.equal(t.groups.length,5);assert(original.every(id=>t.rotorPart(id)));assert.equal(t.getDodecaFX().count,0);
  assert.deepEqual(clone(t.getWorkshopProfile()),wallet);
  mem.fail=false;haul();until(game,()=>t.puzzle.stage===1,30,true);
  assert.equal(balance(t),1);assert.equal(t.groups.length,9);assert.equal(t.puzzle.earned,4);assert(!t.cargos.includes(cargo));
});

test('a paid Torque III selection survives native campaign reload without changing certified fixture caps',async()=>{
  const mem=memory(),game=await prepared(mem),{t,sandbox}=game;
  assert(t.newSavedGame('campaign'));t.beginCampaignLevel(3);t.hideStoryDialogue();
  const rotor=t.spawnRotor(t.V(0,.5,1),{mount:'fixed',maxTorque:.2});assert(rotor);
  for(let i=0;i<5;i++)assert(t.awardDodecaMission('test:torque-contract-'+i,t.V()).ok);
  assert(t.purchaseDodecaUnlock('torque2'));assert(t.purchaseDodecaUnlock('torque3'));
  assert.equal(rotor.maxTorque,.2,'paying for a capability does not raise an existing motor setting');
  const select=sandbox.document.getElementById('rotor-tier');select.value='3';select.dispatchEvent({type:'change'});
  assert.equal(t.story.progress.torqueTier,3);assert.equal(t.campaignTorqueCap(),1);
  assert(!t.story.progress.level16&&!t.story.progress.level18);assert.equal(rotor.maxTorque,.2);
  assert(t.saveCurrentGame({manual:true}).ok);
  assert.equal(JSON.parse(mem.values.get(saves.KEYS.campaign)).data.progress.torqueTier,3);
  const reloaded=await prepared(mem),r=reloaded.t;assert(r.continueSavedGame('campaign'));
  assert.equal(r.story.progress.torqueTier,3);assert.equal(r.campaignTorqueCap(),1);
  assert(!r.story.progress.level16&&!r.story.progress.level18);
  for(const level of [18,20]){
    r.beginCampaignLevel(level);r.hideStoryDialogue();assert.equal(r.story.progress.torqueTier,3);
    assert.equal(r.campaignTorqueCap(),.4,'level '+level+' keeps the prescribed experiment equipment');
    const station=r.story.campaign.production?.rotor||r.story.campaign.automation?.rotor;
    if(station)assert.equal(station.maxTorque,.4);
  }
});
