// Kinematics, material conservation, real contacts and storage for the cubic tracks.
const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const C=require('../assets/js/crawler-track.js');
const plain=value=>JSON.parse(JSON.stringify(value));
const near=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} vs ${b} (±${tolerance})`);
function rig(){
 const {t,sandbox}=createGame({graphics:false});t.clearNarrativeScene();
 Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle',progress:{level1:true}});
 sandbox.document.body.dataset.booting='false';
 assert.ok(t.spawnSavedMechanism(t.crawlerChassisRecipe(),t.V()));
 const base=t.rotorGroups(t.rotors[0])[0];return {t,base,plans:t.crawlerChoices(base),doc:sandbox.document};
}
function feed(t,count){
 const ids=[];for(let i=0;i<count;i++){
  const id=t.allocateUnitId();ids.push(id);
  assert(t.farmPocketReceiveQbit({id,shape:'cube',weight:1,fromRoom:true,mood:{name:'Tramo '+id,energy:.49+i*.012,blend:[1,0,0]}}));
 }
 return ids;
}
function mount(t,p,closed=true){
 feed(t,p.count);let track;
 for(let i=0;i<p.count;i++){track=t.crawlerAdd(p,i%2===1);assert(track);}
 if(closed)assert(t.crawlerClose(track));return track;
}
function reload(t){
 const saved=t.hydrateLabSnapshot(plain(t.saveLab()));t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=saved;t.enterLab(false);
}
function drive(t,track,seconds,hz){
 let travelled=0;
 for(let i=0;i<seconds*hz;i++){
  const before=track?.phase;t.stepPhysics(1/hz);
  if(track){const L=track.plan.length;travelled+=C.wrap(track.phase-before+L/2,L)-L/2;}
 }
 return travelled;
}
test('whole four-face sections close at supported distances and rejected lengths offer a usable span',()=>{
 const unit=.09,envelope=Math.SQRT2*unit/2;
 for(const [cells,count] of [[3,3],[4,4],[5,4],[6,5],[9,6],[50,27]]){
  const p=C.fit(cells*unit,envelope,unit);assert(p.ok);assert.equal(p.count,count);assert.equal(p.faces,4*count);
  near(p.faces*p.pitch,p.length);assert(Math.abs(p.adjustment)<=.1);
 }
 near(C.fit(.45,envelope,unit).pitch,unit);
 for(const d of [.01,.09,.18]){const p=C.fit(d,envelope,unit);assert(!p.ok);const fixed=C.fit(p.idealDistance,envelope,unit);assert(fixed.ok);assert.equal(fixed.count,p.idealCount);}
 for(const bad of [NaN,Infinity,-1,0])assert.equal(C.fit(bad,envelope,unit),null);
});
test('every chord clears the cube at both wheels for the full revolution, including straight-to-arc hinges',()=>{
 const p=C.fit(.45,Math.hypot(.045,.045),.09);
 for(let i=0;i<=400;i++){
  const s=p.length*i/400;const a=C.sample(p,s),b=C.sample(p,s+p.pitch);
  for(const center of [0,p.distance]){
   const dx=b[0]-a[0],dy=b[1]-a[1];
   const k=Math.min(1,Math.max(0,((center-a[0])*dx-a[1]*dy)/(dx*dx+dy*dy)));
   assert(Math.hypot(a[0]+k*dx-center,a[1]+k*dy)>=p.envelope+.002+.001-1e-9);
  }
  for(const shift of [-p.length,p.length,2*p.length]){const other=C.sample(p,s+shift);near(a[0],other[0]);near(a[1],other[1]);}
 }
 assert.equal(C.mesh(16).length,16*24*6);
});
test('anchoring, feeding from either end and explicit closure conserve stock; dismantling restores the cube wheels',()=>{
 const {t,base,plans,doc}=rig(),p=plans[0];
 assert.equal(plans.length,2);assert.equal(p.count,4);assert(!t.crawlerLayout(plans[0].first,plans[1].first).ok);
 const stock=feed(t,4),before=plain(t.getPocket().qbits),bodies=t.world.bodies.length,constraints=t.world.constraints.length;
 const originals=p.wheels.map(w=>({shapes:w.g.body.shapes,mass:w.g.body.mass}));
 assert(t.openCrawlerEditor(p));const click=id=>doc.getElementById('crawler-'+id).dispatchEvent({type:'click'});
 click('action');assert.equal(t.getPocket().qbits.length,4);click('action');
 const track=t.getCrawlerEditor().track;assert(!t.crawlerClose(track));assert(!t.configureRotor(p.first,{enabled:true}));
 click('end');click('action');assert.equal(track.back,1);t.closeCrawlerEditor(false);
 assert.equal(t.crawlerChoices(base)[0],track.plan);
 assert(t.openCrawlerEditor(track.plan));click('action');click('action');assert.equal(t.getPocket().qbits.length,0);
 assert.equal(track.stock.length,4);assert(!track.closed);click('action');assert(track.closed);
 assert.equal(t.crawlerAdd(p),null);assert.equal(t.world.bodies.length,bodies);assert.equal(t.world.constraints.length,constraints+1);
 for(const [i,w] of p.wheels.entries()){assert.notEqual(w.g.body.shapes,originals[i].shapes);assert.equal(w.g.body.shapes.length,1);near(w.g.body.mass-originals[i].mass,.5);}
 click('remove');assert.equal(t.crawlerTracks.length,0);assert.equal(t.world.constraints.length,constraints);assert.equal(t.world.bodies.length,bodies);
 for(const [i,w] of p.wheels.entries()){assert.equal(w.g.body.shapes,originals[i].shapes);assert.equal(w.g.body.mass,originals[i].mass);}
 assert.deepEqual(plain(t.getPocket().qbits).map(p=>p.id),stock);assert.deepEqual(plain(t.getPocket().qbits),before);
});
for(const hz of [60,120,240])test(`both tracks roll on the floor at ${hz} Hz, coast through reversal and stop`,()=>{
 const {t,base,plans}=rig();const tracks=plans.map(p=>mount(t,p));drive(t,null,1,hz);
 for(const p of plans)assert(t.configureRotor(p.first,{enabled:true}));
 const start=base.body.position.clone(),travel=drive(t,tracks[0],3,hz),dx=base.body.position.x-start.x;
 assert(dx>.60);near(Math.abs(travel),dx,.025);assert(Math.abs(base.body.position.z-start.z)<.025);
 for(const p of plans){near(Math.abs(p.first.actualRpm),30,1.5);near(Math.abs(p.second.actualRpm),30,1.5);assert(t.configureRotor(p.first,{direction:-p.first.direction}));}
 const forward=tracks[0].driveSign,turn=base.body.position.x,back=drive(t,tracks[0],3,hz);
 assert(turn-base.body.position.x>.50);assert.equal(tracks[0].driveSign,-forward);assert.equal(Math.sign(back),-Math.sign(travel));
 for(const p of plans)assert(t.configureRotor(p.first,{enabled:false}));drive(t,tracks[0],1,hz);
 const rest=base.body.position.clone(),coast=drive(t,tracks[0],1,hz);assert(rest.distanceTo(base.body.position)<.009);assert(Math.abs(coast)<.009);
});
test('the same chassis with two uncoupled square wheels advances less; spinning a suspended track creates no horizontal thrust',()=>{
 const {t,base,plans}=rig(),hz=120;drive(t,null,1,hz);for(const p of plans)assert(t.configureRotor(p.first,{enabled:true}));
 const x=base.body.position.x;drive(t,null,3,hz);assert(Math.abs(base.body.position.x-x)<.20);
 const air=rig();for(const g of air.t.groups){g.body.position.y+=2;g.body.aabbNeedsUpdate=true;}
 air.t.world.gravity.set(0,0,0);const tracks=air.plans.map(p=>mount(air.t,p));for(const p of air.plans)assert(air.t.configureRotor(p.first,{enabled:true}));
 const center=()=>{let x=0,m=0;for(const g of air.t.groups){x+=g.body.mass*g.body.position.x;m+=g.body.mass;}return x/m;};
 const start=center(),travel=drive(air.t,tracks[0],2,hz);near(center(),start,.001);assert(Math.abs(travel)>.25);
});
test('lab restore accepts a running circuit and a partial one; invalid ownership, geometry or material count cannot replace the room',()=>{
 const {t,plans}=rig(),a=mount(t,plans[0]);feed(t,2);let b=t.crawlerAdd(plans[1],true);b=t.crawlerAdd(plans[1]);
 t.configureRotor(a.plan.first,{enabled:true});drive(t,a,1,120);
 const snapshot=plain(t.saveLab()),inventory=plain([a.stock,b.stock]);assert.equal(snapshot.crawlerTracks.length,2);
 for(const corrupt of [d=>d.crawlerTracks[0].stock.pop(),d=>d.crawlerTracks[1].stock.push(d.crawlerTracks[0].stock[0]),d=>{d.crawlerTracks[1].closed=true;},d=>{d.rotors.find(r=>r.aId===d.crawlerTracks[0].first).mount='fixed';}]){
  const d=plain(snapshot);corrupt(d);assert.throws(()=>t.hydrateLabSnapshot(d));assert.equal(t.crawlerTracks.length,2);
 }
 reload(t);assert.deepEqual(plain(t.crawlerTracks.map(c=>c.stock)),inventory);assert.equal(t.world.constraints.length,5);
 assert.equal(t.crawlerTracks[0].closed,true);near(t.crawlerTracks[0].phase,snapshot.crawlerTracks[0].phase,.001);
 assert.equal(t.crawlerTracks[1].back,1);assert(!t.crawlerTracks[1].closed);
 const ids=inventory[0].map(p=>p.id);t.crawlerRelease(t.crawlerTracks[0],'floor');assert.equal(t.pendingDisassemblyCount(),4);
 for(let i=0;i<200;i++)t.updateDisassembly(1/30);
 const floor=t.groups.flatMap(g=>g.parts).filter(p=>ids.includes(p.id));assert.equal(floor.length,4);assert.equal(new Set(floor.map(p=>p.id)).size,4);
});
test('shelf and complete family transfers keep the four original Q-bits and restore each drive only once',()=>{
 for(const where of ['shelf','family']){
  const {t,base,plans}=rig();const track=mount(t,plans[0]),stock=plain(track.stock);
  const members=t.rotorConnectedGroups([base]);let stored;
  if(where==='shelf'){
   const shelf=t.createShelf({p:t.V(0,.4,-13.996),q:t.Q(),wall:'north'});
   t.clearRotorSelection();t.setMultiSelection(members);t.setSelected({g:base,part:base.parts[0]});
   assert(t.storeShelfSelection(shelf));stored=shelf.cells[0].items[0];assert.equal(t.crawlerTracks.length,0);
   const record=stored.crawlerTracks[0],last=record.stock.pop();assert(!t.withdrawShelf(shelf));assert.equal(t.groups.length,0);record.stock.push(last);
   assert(t.withdrawShelf(shelf));
  }else{
   const [family]=t.groupIntoFamilies(members,{name:'Oruga',container:'mechanism'});assert(family);stored=family.items[0];
   assert.equal(t.crawlerTracks.length,0);assert(t.beginFamilyPlacement(family,'withdraw',1));
   assert(t.confirmFamilyPlacement({point:t.V(2,0,2),normal:t.V(0,1,0)}));
  }
  assert.equal(stored.crawlerTracks[0].stock.length,4);assert.equal(t.crawlerTracks.length,1);assert.equal(t.world.constraints.length,5);
  t.crawlerRelease(t.crawlerTracks[0]);assert.deepEqual(plain(t.getPocket().qbits),stock);
 }
});
test('the store issues the actual four-rotor chassis; one draw per visible side reuses the same vertex buffer',()=>{
 const {t,doc,plans}=rig();t.missionInitUI();t.openTabletStore('Mecanismos');
 const offer=t.storeSnapshot('Mecanismos').items.find(i=>i.id==='quick-crawler-chassis');assert(offer);
 assert.equal(offer.count,14);assert(t.buyStoreOffer(offer.id,'pocket').ok);
 const stored=plain(t.saveLab()).families.flatMap(f=>f.items).find(i=>i.joints.length===4);assert(stored);assert.equal(stored.groups.length,5);
 doc.getElementById('resume').click();
 for(const p of plans)mount(t,p);
 const gl=t.canvas.getContext('webgl'),draws=[];let uploads=0;
 gl.drawArrays=(mode,first,count)=>draws.push(count);gl.bufferData=()=>{uploads++;};
 t.drawCrawlerTracks();assert.deepEqual(draws,[16*24,16*24]);assert.equal(uploads,1);
 t.drawCrawlerTracks();assert.equal(draws.length,4);assert.equal(uploads,1);
 const track=t.crawlerTracks[0],engine=track.plan.first,idler=track.plan.second;
 assert(t.configureRotor(engine,{enabled:true,rpm:23}));
 assert(t.configureRotor(idler,{enabled:true,direction:-engine.direction,rpm:17}));assert.equal(engine.rpm,17);assert.equal(engine.direction,idler.direction);
 assert(t.configureRotor(engine,{direction:-engine.direction}));assert.equal(engine.direction,idler.direction);
 assert.equal(doc.body.dataset.crawlerEditing,undefined);
});
test('separating into pieces returns indivisible material sections as their original Q-bits exactly once',()=>{
 const {t,base,plans}=rig(),track=mount(t,plans[0]),stock=plain(track.stock),members=t.rotorConnectedGroups([base]);
 const families=t.groupIntoFamilies(members,{container:'pieces'});assert(families?.length);
 const items=families.flatMap(f=>f.items),parts=items.flatMap(item=>item.groups.flatMap(g=>g.parts));
 assert(!items.some(i=>i.crawlerTracks?.length));assert.equal(t.crawlerTracks.length,0);assert.equal(t.getPocket().qbits.length,0);
 assert.equal(parts.length,18);for(const piece of stock){const matches=parts.filter(p=>p.id===piece.id);assert.equal(matches.length,1);near(matches[0].mood.energy,piece.mood.energy);}
});
