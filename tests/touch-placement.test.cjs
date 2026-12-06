'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');

function bank(){
 const {t,sandbox,advanceTimers}=createGame({graphics:false}),doc=sandbox.document,canvas=t.canvas;
 t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,mode:'playing',scene:'lab',phase:'idle'});
 doc.body.dataset.booting='false';t.missionInitUI();
 t.setLook({camera:[0,1,2],yaw:0,pitch:-.32});
 const stick=doc.getElementById('touch-stick'),cubes=doc.getElementById('touch-cubes');
 for(const el of [stick,canvas]){
  const ids=new Set();el.setPointerCapture=id=>ids.add(id);el.releasePointerCapture=id=>ids.delete(id);el.hasPointerCapture=id=>ids.has(id);
 }
 // The canvas offset differs from both the screen origin and its centre.
 canvas.getBoundingClientRect=()=>({left:12,top:18,width:canvas.clientWidth,height:canvas.clientHeight});
 function send(type,id,x,y,el=canvas){el.dispatchEvent({type,pointerId:id,pointerType:'touch',clientX:x,clientY:y,button:0});}
 function tap(id,x,y){send('pointerdown',id,x,y);send('pointerup',id,x,y);}
 tap(1,400,400);
 function floorAt(x,y){return t.creationSurfaceAim(t.screenRay(x-12,y-18)).point;}
 return {t,doc,window:sandbox,canvas,stick,cubes,send,tap,floorAt,advanceTimers};
}

test('a held screen finger supports repeated cubes at the tapped coordinates without turning the camera',()=>{
 const {t,cubes,send,tap,floorAt}=bank();
 assert.equal(cubes.hidden,false);cubes.click();assert.equal(cubes.getAttribute('aria-pressed'),'true');
 const start=t.getLook(),count=t.groups.length;
 tap(2,310,500);assert.equal(t.groups.length,count,'a single tap only aims');
 send('pointerdown',3,180,260);
 for(const [id,x,y] of [[4,310,500],[5,860,540]]){
  const expected=floorAt(x,y);
  send('pointerdown',id,x,y);t.updateCreationPlacement();
  const preview=t.getCreationPreview();assert.ok(preview.valid);
  assert.ok(Math.abs(preview.point.x-expected.x)<1e-6,'preview follows the second finger');
  assert.equal(t.groups.length,count+id-4,'holding the preview commits nothing');
  send('pointerup',id,x,y);
  const p=t.groups.at(-1).body.position;
  assert.ok(Math.hypot(p.x-expected.x,p.z-expected.z)<1e-6);
 }
 send('pointerup',3,180,260);
 assert.equal(t.groups.length,count+2);assert.deepEqual(t.getLook(),start);
 cubes.click();assert.equal(t.getCreationPreview(),null);
});

test('a joystick tap places one equipped mineral and a joystick swipe only looks',()=>{
 const {t,stick,send,tap,floorAt}=bank();
 for(const id of [501,502])assert.ok(t.farmPocketReceiveOre({id,kind:'copper',bed:0}));
 assert.ok(t.farmPocketSelect('copper'));
 const expected=floorAt(770,560),count=t.cargos.length,start=t.getLook();
 send('pointerdown',2,640,360,stick);tap(8,640,22);
 assert.equal(t.getPocket().ores.length,2,'an unsupported location keeps the material in the pocket');
 tap(3,770,560);
 assert.equal(t.cargos.length,count+1);assert.equal(t.getPocket().ores.length,1);
 const mineral=t.cargos.at(-1);assert.equal(mineral.mineral,'copper');
 assert.ok(Math.hypot(mineral.body.position.x-expected.x,mineral.body.position.z-expected.z)<1e-6);
 assert.deepEqual(t.getLook(),start);
 send('pointerdown',4,800,510);send('pointermove',4,846,532);send('pointerup',4,846,532);
 assert.notEqual(t.getLook().yaw,start.yaw);assert.equal(t.getPocket().ores.length,1);
 send('pointerup',2,640,360,stick);
});

test('interrupted chords, pinches, and a change of screen never commit a pending placement',()=>{
 const {t,doc,window,cubes,send,tap}=bank();cubes.click();const count=t.groups.length;
 for(const reason of ['pointercancel','lostpointercapture','anchor up','second finger swipes','pinch','third finger','panel','orientationchange']){
  send('pointerdown',2,180,260);send('pointerdown',3,750,530);
  if(reason==='anchor up')send('pointerup',2,180,260);
  else if(reason==='second finger swipes')send('pointermove',3,790,530);
  else if(reason==='pinch')send('pointermove',2,115,240);
  else if(reason==='third finger')tap(4,530,340);
  else if(reason==='panel')doc.getElementById('panel').hidden=false;
  else if(reason==='orientationchange')window.dispatchEvent({type:'orientationchange'});
  else send(reason,3,750,530);
  send('pointerup',3,750,530);send('pointerup',2,180,260);
  doc.getElementById('panel').hidden=true;
  assert.equal(t.groups.length,count,reason);
 }
 send('pointerdown',2,180,260);tap(3,620,560);send('pointerup',2,180,260);
 assert.equal(t.groups.length,count+1,'the next valid gesture still works');
});

test('touch status panels share their edge and fold on leaving play',()=>{
 const {doc,t}=bank(),farm=doc.getElementById('touch-farm'),mission=doc.getElementById('touch-mission');
 farm.click();assert.equal(farm.getAttribute('aria-expanded'),'true');
 mission.click();assert.equal(farm.getAttribute('aria-expanded'),'false');assert.equal(mission.getAttribute('aria-expanded'),'true');
 mission.click();assert.equal(mission.getAttribute('aria-expanded'),'false');
 farm.click();t.resetGameInputs();assert.equal(farm.getAttribute('aria-expanded'),'false');
});

test('a deliberate touch hold detaches only the targeted material and never places on release',()=>{
 const {t,doc,cubes,send,advanceTimers}=bank();cubes.click();
 t.setLook({camera:[0,.35,1],yaw:0,pitch:0});
 const d=t.screenRay(740,360),p=t.V(d.x,.35+d.y,1+d.z);
 const host=t.makeGroup([0,1,2].map((i)=>({id:900+i,shape:'cube',weight:1,
  p:t.V(p.x+i*.09,p.y,p.z),q:t.Q()})));
 const material=()=>t.groups.flatMap(g=>g.parts.map(item=>item.id)).sort();
 const ids=material(),before=t.groups.length;
 send('pointerdown',2,180,260);send('pointerdown',3,752,378);
 assert.equal(doc.getElementById('touch-hold').hidden,false);
 advanceTimers(200);assert.ok(t.groups.includes(host));
 advanceTimers(400);assert.equal(t.groups.length,before+1);
 assert.ok(t.groups.some(g=>g.parts.length===1&&g.parts[0].id===900));
 send('pointerup',3,752,378);send('pointerup',2,180,260);advanceTimers(600);
 assert.deepEqual(material(),ids);
 assert.equal(doc.getElementById('touch-hold').hidden,true);
});

test('a quick tap on a vertical face joins one cube, and holding that new face returns the same piece to the room',()=>{
 const {t,cubes,send,tap,advanceTimers}=bank();cubes.click();
 t.setLook({camera:[0,.35,1],yaw:0,pitch:0});
 const first=t.addQubit([0,.35,0]),id=first.parts[0].id;
 send('pointerdown',2,180,260);tap(3,652,378);
 const joined=t.groups.find(g=>g.parts.some(p=>p.id===id));
 assert.equal(joined.parts.length,2);const ids=Array.from(joined.parts,p=>p.id).sort();
 send('pointerdown',3,652,378);advanceTimers(500);send('pointerup',3,652,378);send('pointerup',2,180,260);
 assert.ok(ids.every(id=>t.groups.some(g=>g.parts.length===1&&g.parts[0].id===id)));
});

test('a long press on the floor or a target that moved never becomes a placement',()=>{
 const {t,cubes,send,advanceTimers}=bank();cubes.click();
 send('pointerdown',2,180,260);send('pointerdown',3,752,560);advanceTimers(900);
 send('pointerup',3,752,560);assert.equal(t.groups.length,0);
 t.setLook({camera:[0,.35,1],yaw:0,pitch:0});
 const first=t.addQubit([0,.35,0]);send('pointerdown',4,652,378);
 first.body.position.x+=1;const replacement=t.addQubit([0,.35,0]);
 advanceTimers(900);send('pointerup',4,652,378);send('pointerup',2,180,260);
 assert.equal(t.groups.length,2);assert.ok(t.groups.includes(replacement));
 assert.equal(t.getPocket().qbits.length,0);
});

test('a short empty-hand touch collects the original loose Q-bit',()=>{
 const {t,send,tap}=bank();t.setLook({camera:[0,.35,1],yaw:0,pitch:0});
 const loose=t.addQubit([0,.35,0]),id=loose.parts[0].id;loose.parts[0].mood.name='Bruma';
 send('pointerdown',2,180,260);tap(3,652,378);send('pointerup',2,180,260);
 assert.equal(t.groups.length,0);assert.equal(t.getPocket().qbits.length,1);
 assert.equal(t.getPocket().qbits[0].id,id);assert.equal(t.getPocket().qbits[0].mood.name,'Bruma');
});

test('a touch uses the button on a delivery tray once even with an equipped mineral',()=>{
 const {t,send,tap}=bank(),hub=require('../assets/js/delivery-hub.js');
 const tray=t.createHubTray({wall:'north',u:0,v:.7});
 t.setLook({camera:[tray.u-hub.size.width/2+.065,tray.v+.075,-11.4],yaw:0,pitch:0});
 t.farmPocketReceiveOre({id:603,kind:'copper',bed:0});t.farmPocketSelect('copper');
 assert.ok(t.aimHub().button);send('pointerdown',2,180,260);tap(3,652,378);send('pointerup',2,180,260);
 t.tickDeliveryHub(1);
 assert.equal(tray.phase,'open');assert.equal(t.getPocket().ores.length,1);
});

test('a short touch opens the shelf under the finger while an equipped item stays in the pocket',()=>{
 const {t,doc,send,tap}=bank();
 const shelf=t.createShelf({p:t.V(0,.85,-t.room.length/2+.004),q:t.Q(),wall:'north'});
 const p=t.shelfCellPoint(shelf,7);t.position.splice(0,3,p.x-.9,p.y,p.z+1.5);
 t.setLook({camera:[...t.position],yaw:0,pitch:0});
 assert.equal(t.aimShelf(),null,'the crosshair misses the shelf');
 t.farmPocketReceiveOre({id:610,kind:'copper',bed:0});t.farmPocketSelect('copper');
 const unit=t.screenRay(641,360),screenX=640+(.9/1.5)*(-unit.z/unit.x);
 send('pointerdown',2,180,260);tap(3,screenX+12,378);send('pointerup',2,180,260);
 assert.equal(doc.getElementById('panel').hidden,false);
 assert.equal(doc.getElementById('pocket-container').hidden,false);
 assert.equal(doc.getElementById('pocket-compartments').children.length,15);
 assert.equal(t.getPocket().ores.length,1);
});

test('lifting the supporting finger, swiping, or pausing cancels a touch hold',()=>{
 for(const reason of ['anchor','swipe','menu']){
  const {t,send,advanceTimers}=bank();t.setLook({camera:[0,.35,1],yaw:0,pitch:0});
  const host=t.makeGroup([0,1].map(i=>({id:910+i,weight:1,p:t.V(.09*i,.35,0),q:t.Q()})));
  send('pointerdown',2,180,260);send('pointerdown',3,652,378);advanceTimers(160);
  if(reason==='anchor')send('pointerup',2,180,260);
  if(reason==='swipe')send('pointermove',3,685,410);
  if(reason==='menu')t.openPauseMenu();
  advanceTimers(900);send('pointerup',3,652,378);send('pointerup',2,180,260);
  assert.ok(t.groups.includes(host),reason);
 }
});
