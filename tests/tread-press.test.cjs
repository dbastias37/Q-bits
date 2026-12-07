// Real inventory, installation, Cannon and the rotor editor. GPU pixels are checked separately.
const test=require('node:test');
const assert=require('node:assert/strict');
const game=require('./game-harness.cjs');
const rules=require('../assets/js/tread-press.js');
const crawler=require('../assets/js/crawler-track.js');
const scenes=require('../assets/js/scene-files.js');
const copy=value=>JSON.parse(JSON.stringify(value));
function lab(){
 const {t,sandbox}=game({graphics:false});t.clearNarrativeScene();
 Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;t.missionInitUI();
 return {t,sandbox};
}
function diamond(t){
 const f={wall:'north',u:-2,v:1.15};
 if(!t.getFarm()){
  assert(t.farmDesignateWall(f));
  for(let i=0;i<4;i++)assert(t.farmWallInsertWorker(t.getFarm(),i,t.addQubit([i*.2,.05,0])));
 }
 const bed=t.getFarm();bed.rolls.fill('diamond');t.farmTick(1/60,60);t.farmTick(1/60,2);
 assert(t.farmWallCollect(bed,true));return t.getPocket().ores[0];
}
function install(t){
 const f={wall:'north',u:1,v:1.15},before=copy(diamond(t));assert(t.pressInstall(f));
 const p=t.presses.at(-1);assert.deepEqual(copy(p.diamond),before);return p;
}
function fill(t,p,n){
 const ids=[];for(let i=0;i<n;i++){
  const g=t.addQubit([i*.14,.05,-1]);g.parts[0].mood.energy=.35+i*.1;ids.push(g.parts[0].id);
  assert(t.pressLoad(p,i,g));assert(!t.groups.includes(g));
 }
 return ids;
}
function collectAndStow(t,p){return t.takePressWinch(p)&&t.stowWinch();}
function reload(t){
 const saved=t.hydrateLabSnapshot(copy(t.saveLab()));
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=saved;t.enterLab(false);return t.presses[0];
}
test('the wall footprint and a single harvested diamond pay for the real shop fixture only at confirmation',()=>{
 const {t}=lab(),f={wall:'east',u:1,v:1};
 assert(!t.pressInstall(f));assert(!t.pressPreview({mount:'floor',point:t.V()}).valid);
 let offer=t.storeSnapshot('Equipo').items.find(o=>o.key==='tread-press');assert.match(offer.reason,/diamante/);
 const original=copy(diamond(t)),count=t.getPocket().ores.length;
 t.openTabletStore('Equipo');offer=t.storeSnapshot('Equipo').items.find(o=>o.key==='tread-press');assert(!offer.reason);assert(t.buyStoreOffer(offer.id,'room').ok);
 assert.equal(t.getPocket().ores.length,count);assert(!t.pressInstall({wall:'north',u:-2,v:1.15}));
 assert(t.pressInstall(f));assert(!t.pressInstall(f));assert.equal(t.getPocket().ores.length,count-1);
 assert.deepEqual(copy(reload(t).diamond),original);assert(!t.farmWallPreview({mount:'east',point:t.V(t.room.width/2,1,1)}).valid);
});
for(const n of [1,2,3,4])test('a joined strip of '+4*n+' faces survives every handoff and fits the running chassis',()=>{
 const {t,sandbox}=lab();let p=install(t);const ids=fill(t,p,n);
 assert(t.pressControl(p,'size',n-1));assert(t.pressControl(p,'run'));assert(!t.takePressWinch(p));
 if(n!==1)assert(t.pressControl(p,'size',0)); // the setting affects the next job only
 t.farmTick(.1,.85);const time=p.job.time,tally=t.world.bodies.length;
 t.story.mode='pause';t.farmTick(1,4);t.story.mode='playing';sandbox.document.hidden=true;t.farmTick(1,4);sandbox.document.hidden=false;
 assert.equal(p.job.time,time);assert.equal(t.world.bodies.length,tally);
 p=reload(t);assert.equal(p.job.time,time);assert.deepEqual(copy(p.job.parts.map(q=>q.id)),ids);
 t.farmTick(.1,rules.duration(n));assert(!p.job);assert(!t.pressControl(p,'run'));
 p=reload(t);assert(t.takePressWinch(p));assert(!t.takePressWinch(p));assert(!p.output);
 const inventory=scenes.inventory({snapshot:copy(t.saveLab())});
 assert.equal(inventory.stored.winches,n);assert.equal(inventory.systems.looseWinches,1);assert.equal(inventory.systems.treadPresses,1);
 assert(!t.getPocket().strips?.length);assert.equal(t.getHeldWinch().parts.length,n);assert(!t.crawlerTracks.length);
 p=reload(t);assert(t.getHeldWinch());assert(t.stowWinch());assert(!t.getHeldWinch());
 assert(t.getPocket().slots.includes('wincha-'+n));assert.deepEqual(copy(t.getPocket().strips[0].map(q=>q.id)),ids);
 p=reload(t);assert(t.spawnSavedMechanism(t.crawlerChassisRecipe(),t.V(0,0,2)));
 const base=t.rotorGroups(t.rotors[0])[0],plan=t.crawlerChoices(base)[0];
 assert.equal(plan.count,4);let track=t.crawlerAdd(plan,true);assert(track);
 assert.equal(track.back,n);assert.deepEqual(copy(track.stock.map(q=>q.id)),ids);assert.equal(t.getPocket().strips.length,0);
 if(n<4){
  fill(t,p,4-n);assert(t.pressControl(p,'size',3-n));assert(t.pressControl(p,'run'));t.farmTick(.1,20);assert(collectAndStow(t,p));
  track=t.crawlerAdd(plan);
 }
 assert(t.crawlerClose(track));assert(track.coupling);assert(t.crawlerCommand(track,'start'));
 assert.equal(t.hydrateLabSnapshot(copy(t.saveLab())).crawlerTracks[0].stock.length,4);
});
test('automatic fills the output magazine, delivers in order and rejects duplicate saved owners',()=>{
 const {t}=lab();let p=install(t);const first=fill(t,p,2);
 t.pressControl(p,'size',2);t.pressControl(p,'auto');t.farmTick(1,4);assert(!p.job);
 const g=t.addQubit([2,.05,1]);assert(t.pressLoad(p,2,g));t.farmTick(.1);assert(p.job);
 const pending=copy(t.saveLab());pending.treadPresses[0].slots[3]=copy(pending.treadPresses[0].job.parts[0]);assert.throws(()=>t.hydrateLabSnapshot(pending));
 assert(!t.pressLoad(p,1,t.addQubit([3,.05,1])));t.farmTick(.1,20);assert(p.output);
 const next=fill(t,p,3);t.farmTick(.1,20);assert(p.output);assert(!p.job);assert.deepEqual(copy(p.queue[0].map(q=>q.id)),next);
 const pocket=t.getPocket(),slots=pocket.slots.slice(),reserve=pocket.reserve.slice();pocket.slots.fill('occupied');pocket.reserve.fill('occupied');
 assert(t.takePressWinch(p));assert(!t.stowWinch());assert.equal(t.getHeldWinch().parts[0].id,first[0]);
 pocket.slots=slots;pocket.reserve=reserve;assert(t.stowWinch());
 assert(!t.takePressWinch(p),'the next joined strip has just started coming through the outlet');
 t.farmTick(.1);p=reload(t);assert(p.automatic);assert.deepEqual(copy(p.output.map(q=>q.id)),next);
 t.farmTick(.1,2);assert(collectAndStow(t,p));
 const forged=copy(t.saveLab());forged.mineralFarm.pocket.ores.push(copy(forged.treadPresses[0].diamond));assert.throws(()=>t.hydrateLabSnapshot(forged));
});
test('the free end respects the floor and preserves each hinge pitch, including partial ejection',()=>{
 for(const n of [.12,4,7.6,16]){
  const h=.42,nodes=rules.hanging(n,h);
  for(let i=1;i<nodes.length;i++){
   const [ay,az]=nodes[i-1],[by,bz]=nodes[i];assert(by>=-h-1e-9);
   assert(Math.abs(Math.hypot(by-ay,bz-az)-.09*Math.min(1,n-i+1))<1e-8);
  }
 }
});

function stripHeight(strip){
 const count=strip.nodes.length-1,mesh=new Float32Array(rules.ribbonVertexCount(count)*12);
 rules.looseMesh(crawler.mesh(count),mesh,strip.nodes,strip.axis,new Float32Array((count+1)*6),strip.contact);
 const heights=[];for(let i=1;i<mesh.length;i+=12)heights.push(mesh[i]);
 return {bottom:Math.min(...heights),top:Math.max(...heights)};
}

test('a tilted strip dropped at speed stays above the workbench and another can land below it',()=>{
 const {t}=lab(),desk=t.setupWorkshop(),surface=desk.p.y;
 for(const above of [true,false]){
  const y=surface+(above?.03:-.14),landing=above?surface:0;
  const nodes=Array.from({length:5},(_,i)=>[desk.p.x,y,desk.p.z+(i-2)*.09]);
  const strip=rules.looseState([{}],nodes,[.6,.8,0]);
  for(const p of strip.previous)p[1]+=.085;
  t.looseWinches.push(strip);
  for(let i=0;i<180;i++){
   t.tickLooseWinches(1/60);
   const {bottom,top}=stripHeight(strip);
   assert(bottom>=landing-1e-6);
   if(!above)assert(top<surface);
  }
  assert(strip.asleep);const {bottom,top}=stripHeight(strip);
  assert(bottom<landing+.001&&Math.abs(top-bottom-rules.thickness)<.0001);
 }
});

test('a strip saved at the old floor clearance reloads flat with its original Q-bit',()=>{
 const {t}=lab(),p=install(t),ids=fill(t,p,1);
 assert(t.pressControl(p,'run'));t.farmTick(.1,8);assert(t.takePressWinch(p));assert(t.dropWinch());
 const strip=t.looseWinches[0];
 strip.axis=[.6,.8,0];strip.nodes=Array.from({length:5},(_,i)=>[0,.002,2+.09*i]);
 reload(t);const restored=t.looseWinches[0];t.tickLooseWinches(1/60);
 const {bottom,top}=stripHeight(restored);
 assert(bottom>=0&&bottom<.001);assert(Math.abs(top-bottom-rules.thickness)<.0001);
 assert.deepEqual(copy(restored.parts.map(q=>q.id)),ids);
});

test('a hand-joined loop survives backpack, scene export, reload and withdrawal with both factory strips intact',()=>{
 const {t}=lab(),p=install(t),lengths=[2,3],parts=[];
 for(const n of lengths){
  fill(t,p,n);assert(t.pressControl(p,'size',n-1));assert(t.pressControl(p,'run'));
  t.farmTick(.1,rules.duration(n));assert(t.takePressWinch(p));parts.push(...t.getHeldWinch().parts);assert(t.dropWinch());
 }
 const ids=parts.map(q=>q.id),axis=[1,0,0];
 const loop=rules.looseState(parts,rules.ringNodes(parts.length,[0,1,0],axis),axis,lengths,true);
 t.looseWinches.splice(0,2,loop);assert(t.gripWinch(loop,0,.8));assert(t.stowWinch());
 const key=rules.keyFor(5,true,true);assert(t.getPocket().slots.includes(key));
 assert.equal(scenes.inventory({snapshot:copy(t.saveLab())}).stored.winches,5);reload(t);
 assert.deepEqual(copy(t.getPocket().strips[0].sections),lengths);
 assert(t.takePocketWinch(key));const restored=t.getHeldWinch();
 assert.deepEqual(copy(restored.parts.map(q=>q.id)),ids);assert(restored.closed);
 assert.equal(restored.nodes.length,21);assert.deepEqual(copy(restored.nodes[0]),copy(restored.nodes.at(-1)));
 reload(t);const open=rules.shakeLoose(t.getHeldWinch());assert.equal(open.length,1);
 assert.deepEqual(rules.shakeLoose(open[0]).map(s=>Array.from(s.parts,q=>q.id)),[ids.slice(0,2),ids.slice(2)]);
});

test('four single strips run unattended and a full four-strip magazine holds the next load intact',()=>{
 const {t}=lab();let p=install(t);const order=fill(t,p,4);t.pressControl(p,'auto');
 t.farmTick(.1,20);assert.deepEqual(copy([p.output,...p.queue].flat().map(q=>q.id)),order);
 const next=fill(t,p,4);t.farmTick(.1,40);assert(!p.job);assert.deepEqual(copy(p.slots.map(q=>q.id)),next);
 p=reload(t);for(let i=0;i<4;i++){assert(collectAndStow(t,p));t.farmTick(.1,4);}
 assert.deepEqual(copy(t.getPocket().strips.flat().map(q=>q.id)),order);
 assert.deepEqual(copy([p.output,...p.queue].flat().map(q=>q.id)),next);
});

test('a player moves the held end, drops and re-grips the same ribbon on the floor, then explicitly pockets it',()=>{
 const {t}=lab();const p=install(t),ids=fill(t,p,4);
 t.pressControl(p,'size',3);t.pressControl(p,'run');t.farmTick(.02,20);
 t.setLook({camera:[1.2,1.53,-12.7],yaw:.1,pitch:-.25});assert(t.takePressWinch(p));
 const strip=t.getHeldWinch(),nodes=strip.nodes,start=nodes[strip.grip].slice(),bodies=t.world.bodies.length;
 for(let i=0;i<120;i++){
  t.setLook({camera:[1.2+i*.001,1.53,-12.7],yaw:.1+Math.sin(i/25)*.45,pitch:-.25});
  t.tickLooseWinches(1/60);assert(nodes.every(p=>p.every(Number.isFinite)));
 }
 const head=nodes[strip.grip];assert(Math.hypot(...head.map((v,k)=>v-start[k]))>.25);
 assert(t.dropWinch());for(let i=0;i<210;i++)t.tickLooseWinches(1/60);
 assert.equal(t.world.bodies.length,bodies);assert(!t.getHeldWinch());assert(strip.asleep);
 for(let i=1;i<nodes.length;i++)assert(Math.abs(Math.hypot(...nodes[i].map((v,k)=>v-nodes[i-1][k]))-.09)<.012);
 assert(Math.max(...nodes.map(p=>p[1]))<.013);assert.equal(t.crawlerTracks.length,0);
 const at=nodes[7];t.setLook({camera:[at[0],.50,at[2]],yaw:0,pitch:-Math.PI/2});
 const hit=t.aimLooseWinch();assert.equal(hit.s,strip);assert(t.gripWinch(hit.s,hit.index));
 reload(t);assert.deepEqual(copy(t.getHeldWinch().parts.map(p=>p.id)),ids);
 assert(t.stowWinch());assert(!t.looseWinches.length);assert(t.takePocketWinch('wincha-4'));
 assert(!t.getPocket().strips.length);assert.deepEqual(copy(t.getHeldWinch().parts.map(p=>p.id)),ids);assert(!t.crawlerTracks.length);
 const bad=copy(t.saveLab());bad.looseWinches[0].nodes[3][1]+=10;assert.throws(()=>t.hydrateLabSnapshot(bad));
});

test('clicking an actual chassis wheel with the strip in hand releases it as a loose item',()=>{
 const {t}=lab(),p=install(t);fill(t,p,1);t.pressControl(p,'run');t.farmTick(.1,8);
 assert(t.spawnSavedMechanism(t.crawlerChassisRecipe(),t.V(0,0,2)));
 const base=t.rotorGroups(t.rotors[0])[0],wheel=base.body.position;
 t.setLook({camera:[wheel.x,wheel.y+.60,wheel.z],yaw:0,pitch:-Math.PI/2});
 assert(t.aimQubit());assert(t.takePressWinch(p));
 const strip=t.getHeldWinch(),click={button:0,preventDefault(){}};
 t.onCanvasMouseDown(click);t.onCanvasMouseUp(click);
 assert(!t.getHeldWinch());assert.equal(t.looseWinches[0],strip);
 assert.equal(t.crawlerTracks.length,0);assert(!t.getPocket().strips?.length);
});


test('a strip follows the same centred ray and wheel as loose objects, including drag release and legacy saves',()=>{
 const {t}=lab(),p=install(t);fill(t,p,2);t.pressControl(p,'size',1);t.pressControl(p,'run');t.farmTick(.1,12);
 const eye=[0,1.5,0];t.setLook({camera:eye,yaw:0,pitch:0});
 assert(t.takePressWinch(p));const strip=t.getHeldWinch();
 // Start at a known distance, recover it from the inventory, then use real controls.
 assert(t.stowWinch());assert(t.takePocketWinch('wincha-2'));const s=t.getHeldWinch();
 const step=(n=150)=>{for(let i=0;i<n;i++)t.tickLooseWinches(1/60);};
 const scroll=delta=>t.handleWheel({deltaY:delta,preventDefault(){}});
 step();const heldPoint=()=>s.nodes[s.grip];
 assert(Math.abs(heldPoint()[0]-eye[0])<.003&&Math.abs(heldPoint()[1]-eye[1])<.003);
 const initial=s.distance,firstZ=heldPoint()[2];scroll(100);step();
 assert(Math.abs(s.distance-(initial-.07))<1e-9);assert(Math.abs(heldPoint()[2]-firstZ-.07)<.004);
 t.setPreferences({invertObjectDistance:true});scroll(100);assert(Math.abs(s.distance-initial)<1e-9);
 reload(t);assert.equal(t.getHeldWinch().distance,initial);
 const legacy=copy(t.saveLab());delete legacy.looseWinches[0].distance;
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(legacy);t.enterLab(false);
 assert(t.getHeldWinch().distance>=.3&&t.getHeldWinch().distance<=2.5);
 const live=t.getHeldWinch();assert.deepEqual(copy(live.parts.map(q=>q.id)),copy(strip.parts.map(q=>q.id)));
 assert(t.dropWinch());step(250);const at=live.nodes[3];
 t.setLook({camera:[at[0],.6,at[2]],yaw:0,pitch:-Math.PI/2});const hit=t.aimLooseWinch();assert.equal(hit.s,live);
 const primary={button:0,preventDefault(){}};t.onCanvasMouseDown(primary);
 assert.equal(t.getHeldWinch(),live);assert(Math.abs(live.distance-hit.distance)<1e-8);
 scroll(100);t.onCanvasMouseUp(primary);assert(!t.getHeldWinch());assert.equal(t.looseWinches.length,1);
 assert(!t.crawlerTracks.length);assert(!t.getPocket().strips.length);
});

test('press audio follows each real job, including automatic handoff and restored output',()=>{
 const {t,sandbox}=lab(),p=install(t);
 const events=[];sandbox.QBitsPressAudio={sync:(key,job,done,point)=>events.push({key,time:job?.time,done,point}),reset:()=>events.push({reset:true})};
 fill(t,p,2);t.farmTick(.2);assert.deepEqual(events,[]);
 assert(t.pressControl(p,'auto'));t.farmTick(.1);
 assert.equal(events[0].key,p);assert.equal(events[0].done,false);assert.equal(events[0].time,.1);
 assert.equal(events[0].point.x,p.u+rules.axisX);assert(events[0].point.z<-t.room.length/2);
 t.farmTick(3.6);assert(p.job);assert.equal(events.filter(e=>e.done).length,1);
 const resumed=reload(t);events.length=0;t.farmTick(.2);
 assert.equal(events[0].key,resumed);assert.equal(events[0].done,false);assert(events[0].time>.2);
 t.farmTick(4);assert.equal(events.filter(e=>e.done).length,1);assert.equal(events.at(-1).time,undefined);
 reload(t);events.length=0;t.farmTick(5);assert.deepEqual(events,[]);
});
