'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');

function bank(){
 const {t,sandbox}=createGame({graphics:false}),doc=sandbox.document,canvas=t.canvas;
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
 return {t,doc,window:sandbox,canvas,stick,cubes,send,tap,floorAt};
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
