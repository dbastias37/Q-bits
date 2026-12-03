'use strict';
// Native UI events with the actual mission, save code and Cannon bodies.
// DOM/GPU stubs verify logic and isolation, not browser pixels or visual play.
const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const saves=require('../assets/js/save-games.js');
const {mission,node,acknowledge,place,readyForBattery,census,runningMission}=require('./automation-mission-fixture.cjs');
const plain=value=>JSON.parse(JSON.stringify(value));

function pointerCapture(game){
 const {t,sandbox}=game,doc=sandbox.document;
 // The DOM stub cannot grant a browser pointer lock by itself. Model the
 // normal successful request so closing an actual menu restores game input.
 t.canvas.requestPointerLock=()=>{doc.pointerLockElement=t.canvas;doc.dispatchEvent({type:'pointerlockchange'});};
 return game;
}
function key(game,code,type){
 const doc=game.sandbox.document;
 if(type)doc.dispatchEvent({type,code,repeat:false,target:game.t.canvas});
 else{key(game,code,'keydown');key(game,code,'keyup');}
}
function clickWorld(game,button=0,options={}){
 game.t.canvas.dispatchEvent({type:'mousedown',button,clientX:640,clientY:360,...options});
 game.sandbox.document.dispatchEvent({type:'mouseup',button,clientX:640,clientY:360,...options});
}
function aim(game,point,offset){
 const {t}=game,eye=point.vadd(offset||t.V(0,0,.7)),d=point.vsub(eye);
 t.setLook({camera:[eye.x,eye.y,eye.z],yaw:Math.atan2(-d.x,-d.z),pitch:Math.atan2(d.y,Math.hypot(d.x,d.z))});
}
function catalog(game,category,id){
 key(game,'KeyQ');
 assert.equal(node(game,'page-catalog').hidden,false,'Q opens the actual catalogue page');
 const filter=node(game,'catalog-filters').children.find(button=>button.textContent===category);
 assert(filter,'catalogue category is reachable');filter.click();
 const choice=node(game,'catalog-entries').children.flatMap(tile=>tile.children).find(button=>button.dataset.creation===id);
 assert(choice,'the native catalogue has '+id);choice.click();
 if(!choice.disabled&&!node(game,'panel').hidden)node(game,'store-detail').children.find(b=>b.className.includes('store-detail-buy')).click();
}
function menuLabels(game){return Array.from(node(game,'command-actions').children,button=>button.textContent);}
function dismissCommand(game){
 const close=node(game,'command-actions').children.find(button=>button.textContent==='Cerrar');
 if(close)close.click();
}
function physicalState(t){
 return plain({
  groups:t.groups.map(g=>({ids:g.parts.map(p=>p.id),type:g.body.type,mass:g.body.mass,p:g.body.position,q:g.body.quaternion,v:g.body.velocity,w:g.body.angularVelocity})),
  belts:t.conveyors.map(c=>({id:c.id,running:c.running,direction:c.direction,rpm:c.rpm})),
  rotors:t.rotors.map(r=>({id:r.id,enabled:r.enabled,actualRpm:r.actualRpm,visualPhase:r.visualPhase})),
  batteries:t.groups.flatMap(g=>g.parts).filter(t.isExternalBattery).map(p=>({id:p.id,energy:p.mood.energy,enabled:t.externalBatteryState(p).enabled}))
 });
}
function missionState(t){
 const m=t.getMission();return plain({phase:m.phase,invalidated:m.invalidated,issued:m.issued,production:m.production.map(p=>p.id),feeders:t.ceilingFeeders.map(f=>({id:f.id,enabled:f.enabled}))});
}

async function prepared(){
 const stored=new Map();
 const game=createGame({graphics:false,storage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,String(value))}});
 const {t,sandbox}=game,doc=sandbox.document;
 t.canvas.requestPointerLock=()=>{doc.pointerLockElement=t.canvas;doc.dispatchEvent({type:'pointerlockchange'});};
 let done=false;const pending=game.api.prepare().then(()=>{done=true;});
 for(let i=0;i<30&&!done;i++){game.frame();await Promise.resolve();await Promise.resolve();}
 assert(done,'normal initialization registers the main, pause and save handlers');await pending;
 doc.body.dataset.booting='false';game.api.menu();return {...game,stored};
}
function finishTransition(t){
 for(let i=0;i<60&&t.story.transition;i++)t.tickStory(.1);
 assert.equal(t.story.transition,null);
}
async function missionFromBank(){
 const game=await prepared(),{t}=game;
 assert(t.newSavedGame('campaign'));t.beginCampaignLevel(4);assert(t.saveCurrentGame().ok);
 assert(t.newSavedGame('lab'));const bankPiece=t.addQubit([1,.3,.7]);bankPiece.parts[0].mood.energy=.37;
 assert(t.saveCurrentGame().ok);
 const bankIds=Array.from(t.groups.flatMap(g=>g.parts),p=>p.id).sort((a,b)=>a-b);
 node(game,'pause-button').click();assert.equal(t.story.mode,'pause');
 node(game,'pause-main').click();assert.equal(t.story.mode,'menu');
 node(game,'main-missions').click();assert.equal(node(game,'page-mission').hidden,false);
 node(game,'mission-enter-a').click();assert.equal(t.getMission()?.id,'A');acknowledge(game);
 return {...game,bankIds,bankId:bankPiece.parts[0].id,
  savedBank:game.stored.get(saves.KEYS.lab),savedCampaign:game.stored.get(saves.KEYS.campaign)};
}

test('Q catalogue and N/Ctrl cannot mint cubes or install a second mission source or HUB',()=>{
 const game=pointerCapture(readyForBattery()),{t}=game,before=census(t),available=t.missionInventory().length;
 const host=place(game,'construction-cube',0,0,0).made;
 assert.equal(t.missionInventory().length,available,'a withdrawn loose cube remains reusable construction stock');
 aim(game,host.body.position);
 key(game,'KeyN');
 assert(t.getCreationPreview()?.missionToken,'N reserves existing mission matter');
 key(game,'ControlLeft','keydown');t.updateCreationPlacement();
 assert.equal(!!t.getCreationPreview()?.cubeBrush,false,'finite mission placement has no free face-paint brush');
 clickWorld(game);key(game,'ControlLeft','keyup');clickWorld(game,2);
 if(t.getCreationPreview())key(game,'Escape');
 assert.deepEqual(census(t),before,'painting attempts cannot create new material identities');
 assert.equal(host.parts.length,1);
 catalog(game,'Cubos','cube');
 assert(t.getCreationPreview()?.missionToken,'the ordinary Q catalogue also uses mission reservations');
 assert.equal(t.getMissionShop().snapshot().reservedMatter,1);key(game,'Escape');
 assert.equal(t.getMissionShop().snapshot().reservedMatter,0);
 const fixtures={sources:t.ceilingFeeders.length,hubs:t.hubTrays.length};
 for(const id of ['quick-ceiling-feeder','quick-delivery-hub']){
  catalog(game,'Equipo',id);
  assert.equal(t.getCreationPreview(),null,'extra mission fixtures cannot bypass the mission shop');
  assert.deepEqual({sources:t.ceilingFeeders.length,hubs:t.hubTrays.length},fixtures);
  key(game,'Escape');
 }
 assert.deepEqual(census(t),before);
});

test('the Primordial contextual menu offers help without converting, storing or moving the guide',()=>{
 const game=mission(),{t}=game;acknowledge(game);
 const guide=t.rotorPart(t.getMission().guideId),before=plain(t.worldParts(guide.g)),type=guide.g.body.type;
 aim(game,guide.p);clickWorld(game,2);
 const labels=t.getCommandState()?menuLabels(game):[];
 assert(!labels.some(label=>/láser|cable|familia|contenedor|Guardar|Tomar|Separar|destino|Nombrar/i.test(label)),
  'the guide must never enter an ordinary material command menu: '+labels.join(' / '));
 assert.deepEqual(plain(t.worldParts(t.rotorPart(guide.part.id).g)),before);
 assert.equal(t.rotorPart(guide.part.id).g.body.type,type);
 assert.equal(t.getHeld(),null);assert.equal(t.getPowerDraft(),null);
});

test('saving, exiting and reopening A preserves the guide as a kinematic NPC',()=>{
 const game=mission(),{t}=game;acknowledge(game);
 const id=t.getMission().guideId,guide=t.rotorPart(id),before=plain(t.worldParts(guide.g));
 assert.equal(guide.g.body.type,4);
 node(game,'mission-call').click();assert.equal(node(game,'page-mission').hidden,false);
 node(game,'mission-save').click();assert(game.stored.get('qbits.automation.v1'));
 node(game,'mission-exit').click();assert.equal(t.getMission(),null);assert.equal(t.story.mode,'menu');
 node(game,'main-missions').click();node(game,'mission-enter-a').click();
 const restored=t.rotorPart(id);assert(restored);
 assert.equal(restored.g.body.type,4,'restoration must not turn the guide into a falling material cube');
 assert.deepEqual(plain(t.worldParts(restored.g)),before);
 assert.equal(t.getMission().guideId,id);assert.equal(t.story.guideId,id);
});

test('the Puzle 01 tablet action cannot replace an active automation mission',()=>{
 const game=mission(),{t}=game;acknowledge(game);
 const before=census(t),source=t.ceilingFeeders[0],guideId=t.getMission().guideId;
 key(game,'KeyP');node(game,'wheel-files').click();node(game,'tab-puzzle').click();
 assert.equal(node(game,'page-puzzle').hidden,false);
 node(game,'start-puzzle').click();
 assert.equal(t.puzzle.active,false,'leave the current mission before mounting a different game mode');
 assert.equal(t.getMission()?.id,'A');assert(t.rotorPart(guideId));assert.equal(t.ceilingFeeders[0],source);
 assert.deepEqual(census(t),before);
});

test('pause saves A separately and Continue bank restores the actual bank instead of resuming A',async()=>{
 const game=await missionFromBank(),{t}=game;
 node(game,'pause-button').click();node(game,'pause-save').click();
 assert(game.stored.get('qbits.automation.v1'));
 assert.equal(game.stored.get(saves.KEYS.lab),game.savedBank);
 assert.equal(game.stored.get(saves.KEYS.campaign),game.savedCampaign);
 node(game,'pause-lab').click();assert.equal(t.story.mode,'saves');
 assert.equal(node(game,'saves-lab-continue').disabled,false);
 node(game,'saves-lab-continue').click();finishTransition(t);
 assert.equal(t.getMission(),null,'Continue bank cannot take the live-scene fast path for a mission');
 assert.equal(t.story.scene,'lab');assert.equal(t.story.mode,'playing');
 assert.deepEqual(Array.from(t.groups.flatMap(g=>g.parts),p=>p.id).sort((a,b)=>a-b),game.bankIds);
 assert.equal(t.rotorPart(game.bankId).part.mood.energy,.37);
 assert.equal(game.stored.get(saves.KEYS.lab),game.savedBank);
 assert.equal(game.stored.get(saves.KEYS.campaign),game.savedCampaign);
});

test('the mission Exit action returns to the main menu and preserves bank and campaign slots',async()=>{
 const game=await missionFromBank(),{t}=game;
 node(game,'mission-call').click();assert.equal(node(game,'page-mission').hidden,false);
 node(game,'mission-exit').click();assert.equal(t.getMission(),null);assert.equal(t.story.mode,'menu');
 assert.equal(node(game,'mission-hud').hidden,true);
 assert.equal(game.stored.get(saves.KEYS.lab),game.savedBank);
 assert.equal(game.stored.get(saves.KEYS.campaign),game.savedCampaign);
 node(game,'main-lab').click();node(game,'saves-lab-continue').click();finishTransition(t);
 assert.equal(t.getMission(),null);
 assert.deepEqual(Array.from(t.groups.flatMap(g=>g.parts),p=>p.id).sort((a,b)=>a-b),game.bankIds);
 assert.equal(t.rotorPart(game.bankId).part.mood.energy,.37);
});

test('running A rejects context-menu edits, R, Delete, duplication and cargo force changes through real inputs',()=>{
 const game=pointerCapture(runningMission()),{t}=game;
 for(let i=0;i<60;i++)t.stepSimulation(1/120);
 const base=t.rotorPart(t.conveyors[0].baseId);t.setSelected(base);aim(game,base.p,t.V(0,.12,.7));
 const before=physicalState(t),state=missionState(t),ids=census(t);
 clickWorld(game,2);
 assert.equal(node(game,'command-menu').hidden,false);
 const labels=menuLabels(game);
 assert(!labels.some(label=>/familia|Desarmar|contenedor|Guardar mecanismo|Reiniciar conjunto|Separar|Invertir/i.test(label)),
  'the final running menu must not append mutation actions: '+labels.join(' / '));
 dismissCommand(game);
 node(game,'mission-error').textContent='';key(game,'KeyR');
 assert.match(node(game,'mission-error').textContent,/Detener y editar/,'R uses the same intervention guard as the menu');
 assert.deepEqual(physicalState(t),before,'R cannot rewind or restart running bodies/controllers');
 for(const code of ['Delete','Backspace','KeyV','KeyN']){
  key(game,code);assert.deepEqual(census(t),ids,code+' cannot create or delete material');
  assert.deepEqual(missionState(t),state,code+' cannot invalidate an attempt when its action was rejected');
 }
 key(game,'KeyP');node(game,'wheel-bodies').click();node(game,'tab-cargo').click();
 assert.equal(node(game,'page-cargo').hidden,false);
 const settings=plain(t.settings);
 for(const [id,value]of [['haulSpeed',.4],['haulForce',5],['cargoSide',7],['cargoRequired',20]]){
  const input=node(game,id);input.value=value;input.dispatchEvent({type:'input'});
 }
 assert.deepEqual(plain(t.settings),settings,'secondary physical controls cannot change a running mission');
 assert.deepEqual(physicalState(t),before);assert.deepEqual(missionState(t),state);assert.deepEqual(census(t),ids);
});
