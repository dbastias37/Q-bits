'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs'),hub=require('../assets/js/delivery-hub.js');
const room=require('../assets/js/lab-room.js').defaults,scenes=require('../assets/js/scene-files.js'),saves=require('../assets/js/save-games.js');
const row=(kind,count=1,repeat=1)=>({kind,count,repeat});
const clone=data=>JSON.parse(JSON.stringify(data));
function lab(){
 const game=createGame({graphics:false}),{t,sandbox}=game;t.clearNarrativeScene();
 Object.assign(t.story,{ready:true,started:true,mode:'playing',scene:'lab',phase:'idle',progress:{}});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;t.applyPreferences({physicsHz:60});
 return game;
}
function advance(t,s){for(let i=0;i<Math.round(s*60);i++)t.stepSimulation(1/60);}
function until(t,condition,s=12){
 for(let i=0;i<Math.round(s*60)&&!condition();i++)t.stepSimulation(1/60);
 assert(condition(),'expected condition in '+s+' seconds');
}
function add(t,u=0,v=.7){const tray=t.createHubTray({wall:'north',u,v});assert(tray);return tray;}
function begin(t){assert.equal(t.startHubOrder(),'');advance(t,1);}
test('an opening drawer moves a stationary player away from each wall and leaves them there when closing',()=>{
 for(const wall of Object.keys(hub.walls)){
  const {t}=lab(),tray=t.createHubTray({wall,u:0,v:wall==='east'?.034:.7});
  const start=hub.at(tray,room,.1,0,.42),end=hub.at(tray,room,.1,0,hub.size.depth+.031+.28);
  t.position[0]=start.x;t.position[2]=start.z;
  t.toggleHubTray(tray);
  for(let i=0;i<60;i++){
   const before=[...t.position];t.tickDeliveryHub(1/60);
   assert(Math.hypot(t.position[0]-before[0],t.position[2]-before[2])<.07);
  }
  assert.equal(tray.phase,'open');
  assert(Math.hypot(t.position[0]-end.x,t.position[2]-end.z)<1e-7);
  t.toggleHubTray(tray);t.tickDeliveryHub(1);
  assert.equal(tray.phase,'closed');assert(Math.hypot(t.position[0]-end.x,t.position[2]-end.z)<1e-7);
 }
});
test('the drawer waits before pinning the player against a tank and resumes when the player leaves sideways',()=>{
 const {t}=lab(),tray=add(t),point=hub.at(tray,room,0,0,.42);
 const tank=t.createPowerReservoir(t.V(0,0,point.z+1.95));assert(tank);
 t.position[0]=point.x;t.position[2]=point.z;t.toggleHubTray(tray);
 for(let i=0;i<60;i++)t.tickDeliveryHub(1/60);
 assert.equal(tray.phase,'opening');assert(t.position[2]<=tank.wall.min.z-.28);
 const stalled=tray.time;t.tickDeliveryHub(.3);assert.equal(tray.time,stalled);
 t.position[0]+=2;const z=t.position[2];t.tickDeliveryHub(1);
 assert.equal(tray.phase,'open');assert.equal(t.position[2],z);
});
test('a high drawer clears the player below it',()=>{
 const {t}=lab(),tray=add(t,0,2.2),point=hub.at(tray,room,0,0,.4);
 t.position[0]=point.x;t.position[2]=point.z;t.toggleHubTray(tray);t.tickDeliveryHub(1);
 assert.equal(tray.phase,'open');assert.equal(t.position[2],point.z);
});
function drop(t,tray,shape='cube',offset=0){
 const p=hub.at(tray,room,offset,.27,.95);
 return t.addQubit([p.x,p.y,p.z],1,shape);
}
async function editor(){
 const game=createGame({graphics:false}),{api,t,sandbox}=game;let ready=false;
 const prepared=api.prepare().then(()=>{ready=true;});for(let i=0;i<80&&!ready;i++){game.frame();await Promise.resolve();await Promise.resolve();}
 await prepared;sandbox.document.body.dataset.booting='false';api.menu();
 assert(api.sceneEditor.hubExample().ok);t.applyPreferences({physicsHz:60});return game;
}
test('four walls align on four edges; a corner, a duplicate, a blocked sweep and the seventh drawer are rejected',()=>{
 for(const wall of Object.keys(hub.walls)){
  const f={wall,u:0,v:2};
  for(const [du,dv] of [[hub.size.width,0],[-hub.size.width,0],[0,hub.size.height],[0,-hub.size.height]]){
   assert.deepEqual(hub.snap({wall,u:du+.04,v:2+dv-.02},[f]),{wall,u:du,v:2+dv});
  }
  assert(hub.fits(f,room));assert(!hub.fits({...f,v:room.height-.1},room));assert(!hub.fits({...f,u:13.5},room));
 }
 const {t}=lab();const f=add(t);assert.equal(t.createHubTray(f),null);
 const block=t.addQubit([hub.size.width,1,-13.25]);assert.equal(t.createHubTray({wall:'north',u:hub.size.width,v:.7}),null);
 t.removeGroup(block);
 for(const [u,v] of [[2.4,.7],[-2.4,.7],[0,1.78],[2.4,1.78],[-2.4,1.78]])add(t,u,v);
 assert.equal(t.createHubTray({wall:'east',u:0,v:2}),null);
 assert(hub.validSnapshot(t.serializeDeliveryHub(),room));assert.equal(t.storyWorld.walls.length,6);
 assert.equal(t.configureRoom({...room,length:30}),'');assert.equal(f.point.z,-15);
 t.clearNarrativeScene();assert.equal(t.hubTrays.length,0);assert(!t.world.bodies.some(b=>b.deliveryTray));
});
test('the catalogue installs with a wall ray and height wheel, then snaps the next drawer using its live preview',()=>{
 const {t}=lab();t.initUnitRadial();
 const look=(x,y)=>t.setLook({camera:[x,y,-11],yaw:0,pitch:0});
 look(0,.7);assert(t.beginCreationPlacement('quick-delivery-hub'));
 const ghost=t.getCreationPreview();assert(ghost.valid);assert.equal(t.hubTrays.length,0);
 t.handleWheel({deltaY:-120,preventDefault(){}});assert.equal(ghost.fixture.v,.7+.09);
 const first=t.confirmCreationPlacement();assert.equal(first.wall,'north');
 look(2.44,.8);assert(t.beginCreationPlacement('quick-delivery-hub'));
 assert.deepEqual(clone(t.getCreationPreview().fixture),{wall:'north',u:hub.size.width,v:first.v});
 const second=t.confirmCreationPlacement();assert(second);
 look(0,first.v);assert(t.beginCreationPlacement('quick-delivery-hub'));assert.equal(t.getCreationPreview().valid,false);
 assert.equal(t.confirmCreationPlacement(),null);assert.equal(t.hubTrays.length,2);
});
test('the actual wall button toggles; drawer settings can apply multiple ordered rows to all six independently',()=>{
 const {t,sandbox}=lab();const a=add(t),b=add(t,2.4),doc=sandbox.document;
 t.setLook({camera:[a.u-hub.size.width/2+.065,a.v+.075,-11.4],yaw:0,pitch:0});
 assert(t.aimHub().button);t.onCanvasMouseDown({button:0,preventDefault(){}});advance(t,1);assert.equal(a.phase,'open');assert.equal(b.phase,'closed');
 t.onCanvasMouseDown({button:0,preventDefault(){}});advance(t,1);assert.equal(a.phase,'closed');
 t.openHubMenu({tray:a,point:a.point});
 const get=id=>doc.getElementById('hub-'+id);get('add').onclick();
 const line=get('rows').children[1],select=line.children[1];select.value='1';select.dispatchEvent({type:'change'});
 const inputs=line.children.slice(2,4).map(label=>label.children[0]);
 inputs[0].value='3';inputs[0].dispatchEvent({type:'input'});inputs[1].value='2';inputs[1].dispatchEvent({type:'input'});
 get('scope').value='all';get('form').onsubmit({preventDefault(){}});
 assert.deepEqual(clone(a.rows),[row('cube'),row('pyramid',3,2)]);assert.deepEqual(clone(a.rows),clone(b.rows));assert.notEqual(a.rows,b.rows);
});
test('partial, wrong, extra and mouse-handled loads leave the original IDs in place and never credit a delivery',()=>{
 for(const bad of ['partial','wrong','extra','manual']){
  const {t}=lab(),f=add(t);f.rows=[row('cube',bad==='partial'?2:1)];begin(t);
  const g=drop(t,f,bad==='wrong'?'tetra':'cube');if(bad==='extra')drop(t,f,'cube',.22);
  if(bad==='manual'){t.grabQubit({g,part:g.parts[0],point:g.body.position.clone(),distance:1});assert(t.getHeld());t.releaseQubit();}
  if(bad==='partial'){advance(t,1);assert.equal(f.phase,'open');t.toggleHubTray(f);}
  until(t,()=>f.phase==='error');assert.deepEqual(hub.lamps(f.phase,f.time),{lit:4,red:true});
  assert.equal(f.done,0);assert(t.groups.includes(g));advance(t,2);assert.equal(f.phase,'open');assert.equal(f.done,0);
  assert.equal(t.hubLoad(f).items.length,bad==='extra'?2:1);
 }
});
test('fast falling pieces land on the thin deck on every wall at 60, 120 and 240 Hz',()=>{
 for(const hz of [60,120,240]){
  const {t}=lab();t.applyPreferences({physicsHz:hz});
  const trays=Object.keys(hub.walls).map(wall=>t.createHubTray({wall,u:0,v:.12}));
  begin(t);
  const loads=trays.map(tray=>{
   const p=hub.at(tray,room,0,2.4,.92),g=t.addQubit([p.x,p.y,p.z]);
   g.body.velocity.y=-6;return g;
  });
  until(t,()=>trays.every(f=>f.phase==='verify'),4);
  for(const [i,tray] of trays.entries()){
   assert.equal(t.hubInspect(tray),'');assert(Math.abs(loads[i].body.position.y-(tray.v+.045))<.005);
  }
 }
});
test('supports up to four stacked cubes, lights in order, final recheck, pause and retry with a clean load',()=>{
 const {t,sandbox}=lab(),f=add(t);f.rows=[row('cube',4)];begin(t);
 const units=Array.from({length:4},(_,i)=>t.addQubit([0,f.v+.045+i*.09,-13.1]));
 until(t,()=>f.phase==='verify');const seen=new Set();
 for(let i=0;i<180&&f.phase==='verify';i++){seen.add(hub.lamps(f.phase,f.time).lit);t.stepSimulation(1/60);}
 assert.deepEqual([...seen],[1,2,3,4]);assert.equal(f.phase,'pulse');
 const clock=f.time;sandbox.document.hidden=true;t.advanceSimulation(.5);assert.equal(f.time,clock);sandbox.document.hidden=false;
 const extra=drop(t,f,'coupler',.25);until(t,()=>f.phase==='error');assert.equal(f.done,0);
 assert(units.every(g=>t.groups.includes(g)));t.removeGroup(extra);
 until(t,()=>f.phase==='sending');assert.equal(f.done,1);assert.equal(t.groups.length,0);assert.equal(f.drawLoad.length,4);
 until(t,()=>f.phase==='open');assert.equal(t.serializeDeliveryHub().mode,'complete');
 assert(!t.world.bodies.some(b=>b.qubitGroup&&units.includes(b.qubitGroup)));
});
test('native and saved products use local geometry, fittings, joints and ports across rotations and new IDs',()=>{
 for(const [factory,arg] of [['servoBlueprintTemplate','hinge'],['servoBlueprintTemplate','pivot'],['robotArmBlueprintTemplate'],['assemblerBlueprintTemplate'],['conveyorBlueprintTemplate','left'],['propellerBlueprintTemplate',true]]){
  const {t}=lab(),record=t[factory](arg),q=t.Q();q.setFromAxisAngle(t.V(0,1,0),.72);
  assert(t.spawnSavedMechanism(record,t.V(0,.1,0),q));const signature=t.hubRecordSignature(record);
  assert.equal(t.hubLiveSignature([...t.groups].reverse(),false),signature,factory);
  const altered=clone(record);altered.name='Même nom';altered.groups[0].parts[0].weight+=.1;
  assert.notEqual(t.hubRecordSignature(altered),signature);
 }
 const {t}=lab(),tray=add(t),record=t.servoBlueprintTemplate('hinge'),q=t.Q();
 assert(t.spawnSavedMechanism(record,t.V(0,.70,-13.1),q));
 tray.rows=[{kind:'mechanism',name:'Ensayo guardado',signature:t.hubRecordSignature(record),count:1,repeat:1}];
 assert.match(t.startHubOrder(),/Despeja/);
 const snap=t.serializeDeliveryHub();snap.mode='running';snap.trays[0].open=true;t.restoreDeliveryHub(snap);
 until(t,()=>t.hubTrays[0].done===1);assert.equal(t.rotors.length,0);assert.equal(t.groups.length,0);
});
test('the example builds and delivers a package from both belt inlets, ships two batches of loose cubes, and restores the scene',async()=>{
 const {t,api,sandbox}=await editor(),initial=api.sceneEditor.capture().data;
 assert.equal(t.hubTrays.length,2);assert.equal(t.ceilingFeeders.length,1);
 const initialCount=t.scenePartCount(),station=t.assemblerStations()[0];assert(station);
 const inputs=t.groups.filter(g=>g.parts.length===1&&!g.virtualConveyor&&!t.rotorForGroup(g));
 assert.equal(inputs.length,2);
 for(const g of inputs)g.parts[0].mood.hubManual=true; // Handled ingredients may become a new autonomous product.
 const file=scenes.pack('Entrega',initial);assert.equal(scenes.parse(JSON.stringify(file)).inventory.systems.deliveryTrays,2);
 const invalid=clone(initial);invalid.snapshot.deliveryHub.trays[1].u=invalid.snapshot.deliveryHub.trays[0].u;assert(!saves.validate('lab',invalid).ok);
 begin(t);for(const f of t.ceilingFeeders){const {height,shape,rate,idle}=f;assert.equal(t.configureFeeder(f,{height,shape,rate,idle,enabled:true}),'');}
 assert(t.assemblerAction(station,'toggle'));
 until(t,()=>t.hubTrays[1].phase==='verify',22);
 const [product]=t.hubLoad(t.hubTrays[1]).items;assert.equal(t.assemblerOriginals(product.members[0]).length,2);
 const saved=clone(api.sceneEditor.capture().data);
 assert(saves.validate('lab',saved).ok);
 until(t,()=>t.hubTrays.every(t=>t.phase==='open')&&t.serializeDeliveryHub().mode==='complete',40);
 assert.deepEqual(Array.from(t.hubTrays,t=>t.done),[2,1]);assert.equal(sandbox.document.getElementById('completion-panel').hidden,false);
 t.resetHubOrder();assert.equal(t.serializeDeliveryHub().mode,'setup');assert.equal(t.scenePartCount(),initialCount);
 assert.deepEqual(Array.from(t.ceilingFeeders,f=>f.enabled),[false]);
 assert(api.sceneEditor.open(saved).ok);
 until(t,()=>t.serializeDeliveryHub().mode==='complete',45);
 const sent=clone(api.sceneEditor.capture().data);assert(api.sceneEditor.open(sent).ok);advance(t,5);
 assert.deepEqual(Array.from(t.hubTrays,t=>t.done),[2,1]);assert.equal(sandbox.localStorage.getItem(saves.KEYS.lab),null);
});
