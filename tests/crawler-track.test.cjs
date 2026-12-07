// Kinematics, material conservation, real contacts and storage for the cubic tracks.
const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const C=require('../assets/js/crawler-track.js');
const minerals=require('../assets/js/mineral-farm.js');
const plain=value=>JSON.parse(JSON.stringify(value));
const hz=60;
const near=(a,b,tolerance=1e-8)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} vs ${b} (±${tolerance})`);
function rig(points=null,table=false){
 const {t,sandbox}=createGame({graphics:false});t.clearNarrativeScene();
 assert.equal(t.getPhysicsStep(),1/hz);
 Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle',progress:{level1:true}});
 sandbox.document.body.dataset.booting='false';
 const where=table?t.setupWorkshop().p:t.V();
 const recipe=points?multiAxleRecipe(t,points):t.crawlerChassisRecipe();
 assert.ok(t.spawnSavedMechanism(recipe,where));
 for(const r of t.rotors)for(const id of [r.aId,r.bId])t.rotorPart(id).part.mood.energy=1;
 const base=t.rotorGroups(t.rotors[0])[0];return {t,base,plans:t.crawlerChoices(base),doc:sandbox.document};
}
function multiAxleRecipe(t,points){
 const groups=Array.from({length:1+points.length*2},()=>({parts:[]})),joints=[];let key=0;
 function cell(group,shape,x,y,z,side=0){
  const q=t.Q();if(side){q.setFromVectors(t.V(0,1,0),t.V(0,0,side));q.normalize();}
  const part={key:key++,shape,weight:1,p:[x*.09,(y+.5)*.09,z*.09+side*.09*5/56],q:q.toArray()};groups[group].parts.push(part);return part.key;
 }
 for(let x=points[0][0];x<=points.at(-1)[0];x++){cell(0,'cube',x,0,0);const wheel=points.find(p=>p[0]===x);if(wheel)for(let y=1;y<=wheel[1];y++)cell(0,'cube',x,y,0);}
 for(const side of [1,-1])for(const [x,y] of points){
  const a=cell(0,'coupler',x,y,side,side),b=cell(joints.length+1,'coupler',x,y,3*side,-side);joints.push({a,b,moving:'b',mount:'wheel',direction:side,rpm:30,maxTorque:3.2,capacity:256,enabled:false});
 }
 return {version:1,name:'Oruga multieje',type:'rotor',groups,joints};
}
function feed(t,count){
 const ids=[];for(let i=0;i<count;i++){
  const id=t.allocateUnitId();ids.push(id);
  const pocket=t.getPocket();assert(minerals.pocketSpace(pocket,'wincha-1'));
  (pocket.strips||=[]).push([{id,shape:'cube',weight:1,fromRoom:true,mood:{name:'Tramo '+id,energy:.49+i*.012,blend:[1,0,0]}}]);
 }
 return ids;
}
function aimBelt(t,track){
 const p=track.plan,frame=t.crawlerFrame(p),wheel=p.wheels[0],out=wheel.g.body.vectorToWorldFrame(wheel.axis).negate();
 const inward=out.negate(),yaw=Math.atan2(-inward.x,-inward.z),pitch=Math.asin(inward.y);
 for(let i=0;i<track.stock.length*4;i++){
  const [x,y]=C.sample(p,(i+.5-4*track.back)*p.pitch+track.phase);
  const point=frame.p.vadd(frame.q.vmult(t.V(x,y,0))),eye=point.vadd(out.scale(.65));
  t.setLook({camera:eye.toArray(),yaw,pitch});
  const hit=t.aimMountedWinch(inward);
  if(hit?.track===track)return {hit,setReach:metres=>t.setLook({camera:eye.vadd(out.scale(metres)).toArray(),yaw,pitch})};
 }
 assert.fail('the mounted band must be reachable from its outside face');
}
for(const closed of [false,true])test('pulling a mounted '+(closed?'closed loop':'open strip')+' stretches, recoils and releases the original factory sections in the room',()=>{
 const {t,plans,doc}=rig(),p=plans[0],pocket=t.getPocket();doc.pointerLockElement=t.canvas;t.setRunning(true);
 const ids=feed(t,4),units=pocket.strips.splice(0).flat();
 // The second factory strip enters from the back of the guide.
 pocket.strips.push(units.slice(0,2));let track=t.crawlerAdd(p);
 pocket.strips.push(units.slice(2,closed?4:3));t.crawlerAdd(p,true);
 if(closed)assert(t.crawlerClose(track));
 const snapshot=plain(t.saveLab()),record=snapshot.crawlerTracks[0];
 assert.deepEqual(record.sections,[2,closed?-2:-1]);
 const invalid=plain(snapshot);invalid.crawlerTracks[0].sections=[9];assert.throws(()=>t.hydrateLabSnapshot(invalid));
 reload(t);doc.pointerLockElement=t.canvas;t.setRunning(true);track=t.crawlerTracks[0];
 const {setReach}=aimBelt(t,track),primary={button:0,preventDefault(){}};
 t.onCanvasMouseDown(primary);assert(t.getCrawlerPull());setReach(.075);
 for(let i=0;i<10;i++)t.tickCrawlerPull(1/60);
 const pose=t.getCrawlerPull();
 assert(pose.offset.norm()>.03&&pose.offset.norm()<.075);
 t.onCanvasMouseUp(primary);t.tickCrawlerPull(1/60);
 assert(t.getCrawlerPull().releasing);for(let i=0;i<25;i++)t.tickCrawlerPull(1/60);
 assert(!t.getCrawlerPull());assert(t.crawlerTracks.includes(track));assert.equal(t.looseWinches.length,0);
 setReach(0);t.onCanvasMouseDown(primary);assert(t.getCrawlerPull());setReach(.24);
 for(let i=0;i<30;i++)t.tickCrawlerPull(1/60);
 const free=t.getHeldWinch();assert(free);assert.equal(free.closed,closed);assert.equal(t.crawlerTracks.length,0);
 assert(!t.getCrawlerPull());assert(!t.getCrawlerEditor());assert(!free.pressed);
 t.onCanvasMouseUp(primary);assert.equal(t.getHeldWinch(),free);
 assert.deepEqual(plain(free.sections),[closed?2:1,2]);
 assert.deepEqual(plain(free.parts.map(q=>q.id)),[...ids.slice(2,closed?4:3).reverse(),...ids.slice(0,2)]);
 if(closed)assert.deepEqual(plain(free.nodes[0]),plain(free.nodes.at(-1)));
 assert(t.hydrateLabSnapshot(plain(t.saveLab())));
});
function mount(t,p,closed=true){
 feed(t,p.count);let track;
 for(let i=0;i<p.count;i++){track=t.crawlerAdd(p,i%2===1);assert(track);}
 if(closed)assert(t.crawlerClose(track));return track;
}
function reload(t){
 const saved=t.hydrateLabSnapshot(plain(t.saveLab()));t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=saved;t.enterLab(false);
}
function drive(t,track,seconds){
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
 const stock=feed(t,4),before=plain(t.getPocket().strips.flat()),bodies=t.world.bodies.length,constraints=t.world.constraints.length;
 const originals=p.wheels.map(w=>({shapes:w.g.body.shapes,mass:w.g.body.mass}));
 assert(t.openCrawlerEditor(p));const click=id=>doc.getElementById('crawler-'+id).dispatchEvent({type:'click'});
 click('action');assert.equal(t.getPocket().strips.length,4);click('action');
 const track=t.getCrawlerEditor().track;assert(!t.crawlerClose(track));assert(!t.configureRotor(p.first,{enabled:true}));
 click('end');click('action');assert.equal(track.back,1);t.closeCrawlerEditor(false);
 assert.equal(t.crawlerChoices(base)[0],track.plan);
 assert(t.openCrawlerEditor(track.plan));click('action');click('action');assert.equal(t.getPocket().strips.length,0);
 assert.equal(track.stock.length,4);assert(!track.closed);click('action');assert(track.closed);
 assert.equal(t.crawlerAdd(p),null);assert.equal(t.world.bodies.length,bodies);assert.equal(t.world.constraints.length,constraints+1);
 for(const [i,w] of p.wheels.entries()){assert.notEqual(w.g.body.shapes,originals[i].shapes);assert.equal(w.g.body.shapes.length,1);near(w.g.body.mass-originals[i].mass,.5);}
 click('remove');assert.equal(t.crawlerTracks.length,0);assert.equal(t.world.constraints.length,constraints);assert.equal(t.world.bodies.length,bodies);
 for(const [i,w] of p.wheels.entries()){assert.equal(w.g.body.shapes,originals[i].shapes);assert.equal(w.g.body.mass,originals[i].mass);}
 assert.deepEqual(plain(t.getPocket().qbits).map(p=>p.id),stock);assert.deepEqual(plain(t.getPocket().qbits),before);
});
test(`both tracks roll on the floor at ${hz} Hz, coast through reversal and stop`,()=>{
 const {t,base,plans}=rig();const tracks=plans.map(p=>mount(t,p));drive(t,null,1);
 for(const p of plans)assert(t.configureRotor(p.first,{enabled:true}));
 const start=base.body.position.clone(),travel=drive(t,tracks[0],3),dx=base.body.position.x-start.x;
 assert(dx>.60);near(Math.abs(travel),dx,.025);assert(Math.abs(base.body.position.z-start.z)<.025);
 for(const p of plans){near(Math.abs(p.first.actualRpm),30,1.5);near(Math.abs(p.second.actualRpm),30,1.5);assert(t.configureRotor(p.first,{direction:-p.first.direction}));}
 const forward=tracks[0].driveSign,turn=base.body.position.x,back=drive(t,tracks[0],3);
 assert(turn-base.body.position.x>.50);assert.equal(tracks[0].driveSign,-forward);assert.equal(Math.sign(back),-Math.sign(travel));
 for(const p of plans)assert(t.configureRotor(p.first,{enabled:false}));drive(t,tracks[0],1);
 const rest=base.body.position.clone(),coast=drive(t,tracks[0],1);assert(rest.distanceTo(base.body.position)<.009);assert(Math.abs(coast)<.009);
});
test('the same chassis with two uncoupled square wheels advances less; spinning a suspended track creates no horizontal thrust',()=>{
 const {t,base,plans}=rig();drive(t,null,1);for(const p of plans)assert(t.configureRotor(p.first,{enabled:true}));
 const x=base.body.position.x;drive(t,null,3);assert(Math.abs(base.body.position.x-x)<.20);
 const air=rig();for(const g of air.t.groups){g.body.position.y+=2;g.body.aabbNeedsUpdate=true;}
 air.t.world.gravity.set(0,0,0);const tracks=air.plans.map(p=>mount(air.t,p));for(const p of air.plans)assert(air.t.configureRotor(p.first,{enabled:true}));
 const center=()=>{let x=0,m=0;for(const g of air.t.groups){x+=g.body.mass*g.body.position.x;m+=g.body.mass;}return x/m;};
 const start=center(),travel=drive(air.t,tracks[0],2);near(center(),start,.001);assert(Math.abs(travel)>.25);
});
test('lab restore accepts a running circuit and a partial one; invalid ownership, geometry or material count cannot replace the room',()=>{
 const {t,plans}=rig(),a=mount(t,plans[0]);feed(t,2);let b=t.crawlerAdd(plans[1],true);b=t.crawlerAdd(plans[1]);
 t.configureRotor(a.plan.first,{enabled:true});drive(t,a,1);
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
test('shelf and complete family transfers keep every original Q-bit and restore each drive only once',()=>{
 for(const [where,axles] of [['shelf',null],['family',null],['shelf',nine],['family',nine]]){
  const {t,base,plans}=rig(axles);const track=mount(t,plans[0]),stock=plain(track.stock);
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
  assert.equal(stored.crawlerTracks[0].stock.length,stock.length);assert.equal(t.crawlerTracks.length,1);assert.equal(t.world.constraints.length,t.rotors.length+1);assert.equal(t.crawlerTracks[0].plan.wheels.length,axles?.length||2);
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

const three=[[-3,0],[0,0],[3,0]],nine=Array.from({length:9},(_,i)=>[i-4,0]);
test('a long loop from a pre-seam save comes off a multirotor track in one piece',()=>{
 const {t,plans,doc}=rig(nine),track=mount(t,plans[0]),ids=plain(track.stock.map(q=>q.id));
 assert(ids.length>4);
 const snapshot=plain(t.saveLab());delete snapshot.crawlerTracks[0].sections;
 const hydrated=t.hydrateLabSnapshot(snapshot);
 t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=hydrated;t.enterLab(false);doc.pointerLockElement=t.canvas;t.setRunning(true);
 const restored=t.crawlerTracks[0],{hit,setReach}=aimBelt(t,restored);
 assert(t.beginCrawlerPull(hit));setReach(.26);
 for(let i=0;i<14;i++)t.tickCrawlerPull(1/60);
 const s=t.getHeldWinch();assert(s?.closed);assert.deepEqual(plain(s.sections),[ids.length]);
 assert.deepEqual(plain(s.parts.map(q=>q.id)),ids);assert(t.hydrateLabSnapshot(plain(t.saveLab())));
});
test('a middle wheel selects the complete lane, including an elevated third axle and matching hinge vertices',()=>{
 const {t,plans}=rig([[-3,0],[0,2],[3,0]]);
 assert.equal(plans.length,2);
 for(const p of plans){
  assert(p.ok);assert.equal(p.wheels.length,3);assert.equal(p.edges.length,3);
  const middle=p.wheels[2],choices=t.crawlerChoices(middle.g,[middle.rotor]);
  assert.equal(choices.length,1);assert.deepEqual(choices[0].wheels.map(w=>w.rotor),p.wheels.map(w=>w.rotor));
  assert.equal(p.faces,4*p.count);near(p.length,p.edges.reduce((s,e)=>s+e.length,0)+2*Math.PI*p.radius);
  for(let i=0;i<100;i++){const s=i*p.length/100;const a=C.sample(p,s),b=C.sample(p,s+p.length);near(a[0],b[0]);near(a[1],b[1]);}
  const track=mount(t,p),mesh=C.mesh(p.faces),vertices=new Float32Array(p.faces*24*12);
  C.poseMesh(p,mesh,vertices,0,p.faces,.023,false);assert(vertices.every(Number.isFinite));
  for(let f=0;f<p.faces;f++){
   const end=(f*24+1)*12,start=((f+1)%p.faces)*24*12;
   for(let j=0;j<3;j++)near(vertices[end+j],vertices[start+j],1e-6);
  }
  assert.equal(track.coupling.equations.length,2);
 }
 const gl=t.canvas.getContext('webgl'),draws=[];let uploads=0;gl.drawArrays=(m,s,n)=>draws.push(n);gl.bufferSubData=()=>uploads++;
 t.drawCrawlerTracks();t.drawCrawlerTracks();assert.equal(draws.length,4);assert.equal(uploads,2);
 assert.equal(C.contour([[0,0],{}],.1,.09),null);
});
test('two-axle saves can expand through the editor without losing a Q-bit or double-claiming an axle',()=>{
 const {t,base,plans,doc}=rig(three),lane=plans[0];
 const short=t.crawlerLayout(lane.first,lane.wheels[2].rotor);assert(short.ok,short.error);
 const before=mount(t,short);const ids=plain(before.stock.map(p=>p.id));
 assert.equal(plain(t.saveLab()).crawlerTracks[0].axles,undefined);
 reload(t);
 const track=t.crawlerTracks[0],p=t.crawlerChoices(track.plan.base,[]).find(p=>p.extendsTrack===track);
 assert(p?.ok);feed(t,p.count-ids.length);assert(t.openCrawlerEditor(p));
 doc.getElementById('crawler-expand').click();assert(!track.closed);assert.deepEqual(plain(track.stock.map(p=>p.id)),ids);
 for(let i=ids.length;i<p.count;i++)doc.getElementById('crawler-action').click();
 doc.getElementById('crawler-action').click();assert(track.closed);assert.equal(track.plan.wheels.length,3);assert.equal(t.crawlerTracks.length,1);
 const snap=plain(t.saveLab()),bad=plain(snap);bad.crawlerTracks[0].axles[2]=bad.crawlerTracks[0].axles[0];assert.throws(()=>t.hydrateLabSnapshot(bad));
 t.closeCrawlerEditor(false);reload(t);assert.equal(t.crawlerTracks[0].plan.wheels.length,3);assert.deepEqual(plain(t.crawlerTracks[0].stock.slice(0,ids.length).map(p=>p.id)),ids);
});
test('the mechanism controls reverse both nine-axle tracks once, from any wheel, preserving the saved motor settings',()=>{
 const {t,base,plans}=rig(nine),bodies=t.world.bodies.length,constraints=t.world.constraints.length;
 const tracks=plans.map(p=>mount(t,p));assert.equal(t.world.bodies.length,bodies);assert.equal(t.world.constraints.length,constraints+2);
 for(const p of plans){assert.equal(p.wheels.length,9);assert.equal(p.count,6);assert(!p.pieces);}
 plans[1].first.rpm=24;const prefs=plain(t.rotors.map(r=>[r.direction,r.rpm]));
 const idlers=tracks.map(c=>c.plan.wheels[4].rotor),set={rotorIds:idlers.map(r=>r.id)};
 assert(t.configureRotorSet(set,{enabled:true}));const x=base.body.position.x;
 drive(t,null,2);assert(base.body.position.x-x>.35);assert(Math.abs(base.body.position.z)<.012);
 assert.equal(tracks.filter(c=>c.plan.first.enabled).length,2);assert.equal(t.rotors.filter(r=>r.enabled).length,2);assert(t.mechanismPowerScope(idlers[1]).active);
 near(Math.abs(plans[0].first.actualRpm),24,1);near(Math.abs(plans[1].first.actualRpm),24,1);
 assert(t.configureRotorSet(set,{invert:true}));const turn=base.body.position.x;
 drive(t,null,2);assert(turn-base.body.position.x>.25);const oldManual=tracks.map(c=>c.manual);
 reload(t);assert.deepEqual(t.crawlerTracks.map(c=>c.manual),oldManual);
 const active=t.crawlerTracks;assert(active.every(c=>c.plan.first.enabled&&c.plan.first.crawlerDrive));assert.deepEqual(plain(t.rotors.map(r=>[r.direction,r.rpm])),prefs);
 const live=active[0].plan.base,mid=live.body.position.x;drive(t,null,1);assert(mid-live.body.position.x>.1);
 t.crawlerRelease(active[0]);assert.equal(t.rotors.filter(r=>r.enabled).length,0);
});
for(const table of [false,true])test('the visible lower skin rests level and clears the '+(table?'workbench':'floor')+' while running and reversing',()=>{
 const {t,base,plans}=rig(three,table),surface=table?.6:0;
 drive(t,null,2);const bare=base.body.position.y;drive(t,null,1);near(base.body.position.y,bare,.0005);
 const tracks=plans.map(p=>mount(t,p));let low=Infinity,high=-Infinity;
 function read(){
  for(const t of tracks){
   const p=t.plan,axis=p.base.body.vectorToWorldFrame(p.localAxis);
   const drop=Math.sqrt(1-axis.y**2)*(p.radius+C.skin/2)+Math.abs(axis.y)*p.width/2;
   const clearance=Math.min(...p.wheels.map(w=>base.body.pointToWorldFrame(w.socket).y))+(p.drawLift||0)-surface-drop;
   low=Math.min(low,clearance);high=Math.max(high,clearance);
  }
 }
 drive(t,null,1);
 for(let i=0;i<hz;i++){t.stepPhysics(1/hz);read();}
 assert(low>=-1e-7&&high<.0015,[low,high]);assert(high-low<.0007,[low,high]);
 for(const action of ['start','reverse']){assert(t.crawlerCommand(tracks[1],action));for(let i=0;i<hz/2;i++){t.stepPhysics(1/hz);read();}}
 assert(low>=-1e-7&&high<.0025,[low,high]);
});
for(const positions of [[[-2.5,0],[2.5,0]],three,[[-3,0],[0,2],[3,0]],nine])test('tracked QR path takes both bends, stops and backs up with '+positions.length+' axles per side'+(positions.some(p=>p[1])?' including an elevated axle':'')+' at '+hz+' Hz',()=>{
 const {t,base,plans}=rig(positions);plans.forEach(p=>mount(t,p));drive(t,null,.5);
 const prefs=plain(t.rotors.map(r=>[r.direction,r.rpm])),origin=base.body.position.clone();
 // Charge three existing chassis cubes as a connected battery for this long course.
 const cells=base.parts.filter(p=>p.shape==='cube').slice(0,3);
 for(const cell of cells){cell.mood.externalBattery={version:1,ownerId:cell.id,packId:cells[0].id,enabled:true};cell.mood.energy=1;}
 const route={id:'tracked',revision:1,mode:'ground',valid:true,loop:false,
  points:[[0,0],[.46,0],[.46,-.45],[.93,-.45],[.53,-.45]].map(([x,z],i)=>({x:x+origin.x,y:.012,z:z+origin.z,action:i===3?'wait':'pass',wait:i===3?.2:0}))};
 const launch=t.startTrajectoryFollower({g:base,part:base.parts[0]},route);assert(launch.ok,launch.message);
 const controller=launch.drive;assert.equal(controller.description.motors.length,2);
 let result,waitPosition,firstBack,positive=false,negative=false;
 for(let i=0;i<hz*22;i++){
  result=t.stepTrajectoryFollower(controller,route,1/hz);t.stepPhysics(1/hz);
  positive||=base.body.angularVelocity.y>.4;negative||=base.body.angularVelocity.y<-.4;
  if(controller.phase==='wait')waitPosition=base.body.position.clone();
  if(controller.travelSign===-1&&!firstBack)firstBack=base.body.quaternion.clone();
  if(result.done||result.error)break;
 }
 assert(result.done,result.message);assert(positive&&negative);assert(waitPosition&&firstBack);
 assert(waitPosition.x-base.body.position.x>.29);near(base.body.position.z,origin.z-.45,.035);
 const before=firstBack.vmult(t.V(1,0,0)),after=base.body.quaternion.vmult(t.V(1,0,0));assert(before.dot(after)>.94);
 assert(t.rotors.every(r=>!r.enabled&&!r.trajectoryDrive));assert.deepEqual(plain(t.rotors.map(r=>[r.direction,r.rpm])),prefs);
});

test('the receiver tablet fits a nine-axle course around two solid floor beacons, keeps the actions and respects obstructions',()=>{
 const {t,base,plans}=rig(nine);plans.forEach(p=>mount(t,p));
 function adapt(g,part,role){
  part.mood.trajectory={version:1,level:2,face:0,role,routeId:null};
  assert(t.onTrajectoryPartChanged(g,part));return part.id;
 }
 function beacon(x,z,angle){
  const g=t.addQubit([x,.045,z]);g.body.quaternion.setFromAxisAngle(t.V(0,1,0),angle);g.body.aabbNeedsUpdate=true;return adapt(g,g.parts[0],'beacon');
 }
 const id=adapt(base,base.parts.find(p=>p.shape==='cube'),'receiver'),a=beacon(-.60,0,0),b=beacon(.9,-1.29,-Math.PI/2);
 const system=t.getTrajectorySystem(),create=t.trajectoryPanelAction(a,'start-route');assert(create.ok);assert(system.pair(create.routeId,b).ok);
 drive(t,null,2);const route=system.routes.get(create.routeId);
 const via=[[.48,0,'pass'],[.48,-.60,'pass'],[1.32,-.60,'wait']].map(([x,z,action])=>({x,z,y:.012,action,wait:action==='wait'?.2:0}));
 assert(system.edit(a,[route.points[0],...via,route.points.at(-1)]).ok);assert(system.assign(id,route.id).ok);
 const authored=plain(system.snapshot()),preview=t.trajectoryPanelSnapshot(id);
 assert(preview.canStart);assert.match(preview.reason,/espacio a la oruga/);
 assert(preview.points[0].x-route.points[0].x>.25);
 const start=t.trajectoryPanelAction(id,'run');assert(start.ok,start.message);
 assert.deepEqual(plain(route.trackApproach.polyline.points),plain(preview.displayPoints));
 let left=false,right=false,back=false,waited=false;
 for(let i=0;i<hz*36&&system.followers.has(id);i++){
  const run=system.followers.get(id).drive;back||=run.travelSign===-1;waited||=run.phase==='wait';
  t.stepPhysics(1/hz);left||=base.body.angularVelocity.y>.35;right||=base.body.angularVelocity.y<-.35;
 }
 assert.equal(system.nodes.get(id).status,'Recorrido terminado.');assert(left&&right&&back&&waited);
 assert.equal(route.trackApproach,undefined);assert.deepEqual(plain(system.snapshot()),authored);
 const obstruction={...route.points[0],x:-.60,z:0};
 assert(system.edit(a,[route.points[0],obstruction,route.points.at(-1)]).ok);
 const blocked=t.trajectoryPanelSnapshot(id);assert(!blocked.canStart);assert.match(blocked.reason,/cruza una baliza/);
 assert(!t.trajectoryPanelAction(id,'run').ok);assert(t.rotors.every(r=>!r.enabled));
});
