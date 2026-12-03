'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const model=require('../assets/js/pneumatic-tubes.js');
const wallet=require('../assets/js/workshop.js');
const saves=require('../assets/js/save-games.js');
const createGame=require('./game-harness.cjs');
const room={width:8,length:8,height:6,partLimit:2000,cargoLimit:12};
const entry={wall:'north',slot:3},turns=['straight','left','left'];
const plain=x=>JSON.parse(JSON.stringify(x));

function bank(game=createGame({graphics:false})){
 const {t,sandbox}=game;t.clearNarrativeScene();
 Object.assign(t.story,{ready:true,started:true,mode:'playing',scene:'lab',phase:'idle'});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;t.missionInitUI();
 return t;
}
test('the grid agrees with the four wall normals and shoulders both left and right turns',()=>{
 for(const wall of model.walls){
  for(const turn of ['left','right']){
   const port={wall,slot:3},cells=model.trace(room,port,['straight',turn,turn]);
   assert.deepEqual(model.exits(room,cells),[wall]);
   const path=model.geometry(room,port,cells,wall),mesh=model.mesh(path,cells,room);
   assert.ok(path.length>3);assert.ok(path.points.some(p=>p[1]===model.depth));
   assert.ok(Object.values(mesh).every(data=>data.length>0&&data.every(Number.isFinite)));
   assert.deepEqual(model.sample(path,-1),path.points[0]);assert.deepEqual(model.sample(path,99),path.points.at(-1));
  }
 }
 assert.equal(model.trace(room,entry,['right','right']),null);
 assert.equal(model.trace(room,entry,['straight','left','left','left']),null);
 assert.equal(model.trace(room,entry,['straight'],new Set(['3,1'])),null);
 assert.equal(model.trace(room,{wall:'north',slot:8},[]),null);
 assert.deepEqual(model.exits(room,model.trace(room,entry,['straight'])),[]);
});
test('the shop issues a stack, the installation is atomic and another pipe cannot use its cells',()=>{
 const t=bank(),baseline=t.world.bodies.length;
 t.openTabletStore('Equipo');
 const offer=()=>t.storeSnapshot('Equipo').items.find(row=>row.id==='quick-tube-kit');
 assert.equal(offer().count,100);assert.equal(offer().price,wallet.TUBE_LOT_COST);
 const available=offer().stock;assert.equal(t.buyStoreOffer('quick-tube-kit','room').ok,false);
 assert.ok(t.buyStoreOffer('quick-tube-kit','pocket').ok);assert.equal(offer().stock,available-1);
 const stock=()=>t.saveLab({passive:true}).playerPocket.tubes;
 assert.equal(stock(),100);assert.equal(t.saveLab().playerPocket.selected,'tube');
 assert.equal(t.tubeInstall(entry,['straight'],'north').ok,false);
 assert.equal(stock(),100);assert.equal(t.world.bodies.length,baseline);
 assert.ok(t.tubeInstall(entry,turns,'north').ok);
 assert.equal(t.tubeLines.length,1);assert.equal(stock(),96);
 assert.equal(t.world.bodies.length,baseline+2);
 assert.equal(t.tubeInstall(entry,turns,'north').ok,false);assert.equal(stock(),96);
});
test('focus changes while drawing keep the planner active until the player finishes or cancels',()=>{
 const game=createGame({graphics:false}),t=bank(game),doc=game.sandbox.document;
 t.tubeBuyLot();assert.ok(t.tubeOpenPlanner());
 doc.pointerLockElement=null;doc.dispatchEvent({type:'pointerlockchange'});game.sandbox.dispatchEvent({type:'blur'});
 assert.equal(t.story.mode,'playing');assert.equal(t.saveLab().playerPocket.tubes,100);
 assert.ok(t.tubeInstall(entry,turns,'north').ok);doc.getElementById('tube-cancel').click();
 assert.equal(t.saveLab().playerPocket.tubes,96);
});
test('the tablet preserves both a parked family and tube stock without transferring a different stack',()=>{
 const t=bank();t.setRunning(true);
 const [family]=t.groupIntoFamilies([t.addQubit([0,.12,0])],{name:'Taller'});
 const {x,y,z}=family.body.position;t.setLook({camera:[x,y,z+1],yaw:0,pitch:0});
 assert.ok(t.storeWorldFamily(family));assert.ok(t.tubeBuyLot().ok);
 const kind='family-'+family.id;assert.ok(t.farmPocketSelect(kind));
 const snapshot=plain(t.saveLab());
 assert.equal(snapshot.playerPocket.selected,kind);assert.equal(snapshot.playerPocket.tubes,100);
 assert.ok(saves.validate('lab',{snapshot,alphaSettings:{}}).ok);
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(snapshot);t.enterLab(false);
 const shelf=t.createShelf({p:t.V(0,.85,-t.room.length/2+.004),q:t.Q(),wall:'north'});
 const p=t.shelfCellPoint(shelf,0,true);t.setLook({camera:[p.x,p.y,p.z+1],yaw:0,pitch:0});
 assert.ok(t.openStorage({shelf,index:0}));
 assert.ok(t.farmPocketReceiveOre({kind:'gold',id:137,bed:0}));
 assert.equal(t.transferStorage('deposit','tube',true),false);
 const pocket=t.saveLab().playerPocket;
 assert.equal(pocket.ores[0].id,137);assert.equal(pocket.tubes,100);assert.ok(pocket.familyIds.includes(family.id));
 assert.equal(shelf.cells[0].items.length,0);
});
test('a cube is pulled from the floor, spins below it, survives a mid-trip reload and waits for a blocked outlet',()=>{
 const t=bank();t.tubeBuyLot();assert.ok(t.tubeInstall(entry,turns,'north').ok);
 let line=t.tubeLines[0];const m=line.path.inlet,out=line.path.outlet;
 const g=t.addQubit([m.x,.046,m.z+.53],1),part=g.parts[0];part.mood.name='Viaje';part.mood.energy=.319;
 t.feederDrops.set(g,{source:2,idle:15,elapsed:0,grounded:false});
 const id=part.id,before=t.scenePartCount();t.tubeTick(1/60);
 assert.equal(line.rides.length,1);assert.equal(t.groups.includes(g),false);assert.equal(t.scenePartCount(),before);
 const first=t.tubeRidePose(line,line.rides[0]);for(let i=0;i<95;i++)t.tubeTick(1/60);
 const later=t.tubeRidePose(line,line.rides[0]);assert.ok(later.p.y<0);assert.notDeepEqual(later.q,first.q);
 const saved=plain(t.saveLab({passive:true}));
 assert.equal(saved.groups.flatMap(g=>g.parts).filter(p=>p.id===id).length,1);
 assert.ok(saves.validate('lab',{snapshot:saved,alphaSettings:{}}).ok);
 const duplicate=plain(saved);duplicate.pneumaticLines[0].rides.push(duplicate.pneumaticLines[0].rides[0]);
 assert.throws(()=>t.hydrateLabSnapshot(duplicate));
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(saved);t.enterLab(false);
 line=t.tubeLines[0];assert.equal(line.rides.length,1);assert.equal(line.rides[0].travel,saved.pneumaticLines[0].rides[0].travel);
 const blocker=t.addQubit([out.x,out.y,out.z+.23],1);
 for(let i=0;i<400;i++)t.tubeTick(1/60);
 assert.equal(line.rides.length,1);assert.equal(line.rides[0].travel,line.path.length);
 t.removeGroup(blocker);for(let i=0;i<15;i++)t.tubeTick(1/60);
 const live=t.groups.find(g=>g.parts[0].id===id);
 assert.equal(live.parts[0].mood.name,'Viaje');assert.equal(live.parts[0].mood.energy,.319);
 assert.equal(t.feederDrops.get(live).source,2);
 assert.ok(live.body.velocity.z>1);assert.equal(line.rides.length,0);assert.equal(t.scenePartCount(),before);
});
test('single cargo keeps its ID and colour, and suction excludes larger and held objects',()=>{
 const t=bank();t.tubeBuyLot();t.tubeInstall(entry,turns,'north');
 const l=t.tubeLines[0],m=l.path.inlet,c=t.newCargo(t.V(m.x,0,m.z+.4),1,1,'#67a0bb');
 const other=t.newCargo(t.V(m.x+.9,0,m.z+.4),2,2,'#ffffff');assert.equal(t.tubeCandidate(other.body),null);
 c.robotHeld={};assert.equal(t.tubeCandidate(c.body),null);delete c.robotHeld;
 for(let i=0;i<350;i++)t.tubeTick(1/60);
 assert.equal(l.rides.length,0);const out=t.cargos.find(o=>o.id===c.id);assert.ok(out);assert.equal(out.color,c.color);assert.ok(out.body.velocity.z>1);
});
test('finite lots debit once per order, including a retry from an earlier checkpoint',()=>{
 let p=wallet.awardMission({},'tutorial-A').profile;
 const first=wallet.purchaseProduct(p,'tube-kit','scene-A:tube-kit:1');assert.ok(first.ok);
 assert.equal(first.profile.credits,p.credits-wallet.TUBE_LOT_COST);
 p=wallet.normalizeProfile(plain(first.profile));
 assert.ok(wallet.purchaseProduct(p,'tube-kit','scene-A:tube-kit:1').duplicate);
 assert.equal(wallet.purchaseProduct(p,'tube-kit','scene-A:tube-kit:2').ok,false);
 assert.equal(wallet.effectiveProfile(p,{sandbox:true}).credits,Infinity);
});

test('a second line has independent cargo and a compatible room resize remounts both mouths',()=>{
 const t=bank();t.tubeBuyLot();assert.ok(t.tubeInstall(entry,turns,'north').ok);
 const otherEntry={wall:'south',slot:8};assert.ok(t.tubeInstall(otherEntry,turns,'south').ok);
 const m=t.tubeLines[1].path.inlet;t.addQubit([m.x,.046,m.z-.4],1);t.tubeTick(.01);
 assert.equal(t.tubeLines[0].rides.length,0);assert.equal(t.tubeLines[1].rides.length,1);
 assert.match(t.configureRoom({...t.room,length:t.room.length+2}),/cubos/);
 for(let i=0;i<370;i++)t.tubeTick(1/60);
 const old=t.tubeLines[0].path.inlet.z;
 assert.equal(t.configureRoom({...t.room,length:t.room.length+2}),'');
 assert.equal(t.tubeLines[0].path.inlet.z,old-1);
 const snapshot=plain(t.saveLab());assert.ok(model.validSnapshot(snapshot.pneumaticLines,snapshot.room,snapshot.groups,snapshot.cargos));
});
test('mission shop charges a real lot, preserves the stock on reload and restores an earlier paid order',()=>{
 const {mission,acknowledge,place}=require('./automation-mission-fixture.cjs');
 const game=mission(),{t}=game;acknowledge(game);place(game,'workshop',-2,0,-1);acknowledge(game);
 const m=t.getMission();m.supplyRequested=true;m.shopStock.push(...m.supplyQueue.splice(0));
 assert.equal(t.missionPrepare('tube-kit').ok,false);
 t.setWorkshopProfile(wallet.awardMission({},'test-otros-pedidos').profile);
 const before=t.getWorkshopProfile().credits,previous=plain(t.missionSnapshot());
 t.openTabletStore('Equipo');assert.ok(t.buyStoreOffer('quick-tube-kit','pocket').ok);const purchased=plain(t.missionSnapshot());
 assert.equal(t.getWorkshopProfile().credits,before-wallet.TUBE_LOT_COST);assert.equal(purchased.world.playerPocket.tubes,100);
 t.missionRestoreSnapshot(previous,{});assert.equal(t.missionPrice('tube-kit'),0);
 assert.ok(t.missionPrepare('tube-kit').ok);assert.equal(t.getWorkshopProfile().credits,before-wallet.TUBE_LOT_COST);
 t.missionRestoreSnapshot(purchased,{});assert.equal(t.missionSnapshot().world.playerPocket.tubes,100);
 assert.equal(t.missionPrice('tube-kit'),wallet.TUBE_LOT_COST);
});

test('choosing pieces only previews them until a world click, with undo, redo, pause and atomic finish',()=>{
 const game=createGame({graphics:false}),t=bank(game),doc=game.sandbox.document;
 t.setLook({camera:[0,1.68,0],yaw:0,pitch:-.3});t.tubeBuyLot();assert.ok(t.tubeOpenPlanner());
 const el=name=>doc.getElementById('tube-'+name),count=()=>el('cost').textContent;
 const clickWorld=()=>{
  const event={pointerType:'mouse',button:0,clientX:640,clientY:360,pointerId:1};
  el('viewport').dispatchEvent({...event,type:'pointerdown'});el('viewport').dispatchEvent({...event,type:'pointerup'});
 };
 const clock=t.getSimTime();t.advanceSimulation(.25);assert.equal(t.getSimTime(),clock);
 assert.equal(count(),'0 / 100 módulos');clickWorld();clickWorld();
 el('left').click();assert.equal(count(),'2 / 100 módulos');
 assert.equal(el('left').getAttribute('aria-pressed'),'true');
 clickWorld();el('undo').click();assert.equal(count(),'2 / 100 módulos');el('redo').click();
 el('left').click();clickWorld();assert.equal(count(),'4 / 100 módulos');assert.equal(t.tubeLines.length,0);
 el('exit').click();assert.equal(t.saveLab().playerPocket.tubes,100);
 clickWorld();assert.equal(t.tubeLines.length,1);assert.deepEqual(plain(t.tubeLines[0].steps),turns);
 assert.equal(doc.body.dataset.tubeConstruction,undefined);assert.equal(t.saveLab().playerPocket.tubes,96);
 assert.ok(t.tubeOpenPlanner());assert.ok(el('place').disabled);assert.match(el('message').textContent,/tubería/);
 el('cancel').click();assert.equal(t.tubeLines.length,1);
});

test('cancelling a partial route or trying an obstructed turn leaves the room and stock intact',()=>{
 const game=createGame({graphics:false}),t=bank(game),doc=game.sandbox.document;
 t.setLook({camera:[0,1.68,0],yaw:0});t.tubeBuyLot();const before=t.world.bodies.length;
 t.tubeOpenPlanner();const el=id=>doc.getElementById('tube-'+id);
 el('place').click();el('right').click();el('place').click();el('right').click();assert.ok(el('place').disabled);
 assert.match(el('message').textContent,/pared/);
 el('undo').click();el('undo').click();assert.equal(el('pieces').hidden,true);
 el('place').click();el('planner').dispatchEvent({type:'cancel'});
 assert.equal(t.world.bodies.length,before);assert.equal(t.tubeLines.length,0);assert.equal(t.saveLab().playerPocket.tubes,100);
});

test('the world ghost contains an open intake, finite elbow meshes and an outlet only at the finish',()=>{
 for(const wall of model.walls){
  const port={wall,slot:3};
  for(const steps of [[],['straight'],['left'],['right'],turns]){
   const cells=model.trace(room,port,steps),fixed=cells.length-1;
   const open=model.geometry(room,port,cells);
   assert.equal(open.outlet,null);assert.equal(open.points.at(-1)[1],model.depth);
   const preview=model.blueprint(room,port,cells,null,fixed);
   assert.ok(preview.ghost.glass.length);assert.equal(!!preview.route,!!fixed);
   for(const layer of Object.values(preview))assert.ok(Object.values(layer).every(data=>data.every(Number.isFinite)));
   if(steps===turns){
    const outlet=model.blueprint(room,port,cells,wall,cells.length);
    assert.ok(outlet.ghost.glass.includes(model.mouthHeight)||outlet.ghost.glass.some((v,i)=>i%6===1&&v>0));
    assert.ok(outlet.route.glass.length&&outlet.ghost.glass.every(Number.isFinite));
   }
  }
 }
});
