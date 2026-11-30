'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const slots=require('../assets/js/save-games.js').KEYS;
async function prepared(){
 const data=new Map(),game=createGame({graphics:false,storage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}});
 let ready=false;const promise=game.api.prepare().then(()=>{ready=true;});
 for(let i=0;i<30&&!ready;i++){game.frame();await Promise.resolve();await Promise.resolve();}
 await promise;
 const doc=game.sandbox.document;
 doc.body.dataset.booting='false';
 const node=id=>doc.getElementById('bench-'+id);
 for(const [name,value]of Object.entries({stations:3,drones:2,belts:2,cubes:120,release:3}))node(name).value=String(value);
 assert(game.api.openBenchmark());let time=0;
 const advance=(frames,dt=1000/60)=>{for(let i=0;i<frames;i++)game.frame(time+=dt);};
 game.t.applyPreferences({physicsHz:60,shadows:'off'});
 return {...game,data,doc,node,advance};
}

for(const emotions of [true,false])test('batteries power flight and delivery on a real conveyor with emotions '+(emotions?'on':'off'),async()=>{
 const {t,node,advance}=await prepared();
 advance(10);
 assert.match(node('status').textContent,/lista/,node('status').textContent);
 node('emotions').checked=emotions;node('emotions').dispatchEvent({type:'change'});
 assert.equal(t.assemblerStations().length,3);
 const belts=t.conveyors.filter(c=>!c.ports.assemblyLane);
 assert.equal(belts.length,2);assert(belts.every(c=>c.running));
 assert.equal(t.ceilingFeeders.length,1);const feeder=t.ceilingFeeders[0],port=t.conveyorPortWorld(belts[0],'entry');
 assert(Math.abs(feeder.x-port.p.x-.135)<.001);assert(Math.abs(feeder.z-port.p.z)<.001);
 const drones=t.groups.filter(g=>g.parts.some(p=>p.mood.flight));
 assert.equal(drones.length,2);const originalY=drones.map(g=>g.body.position.y);
 const cells=drones.map(g=>g.parts.find(p=>t.isExternalBattery(p))),energy=cells.map(p=>p.mood.energy);
 for(let i=0;i<100;i++)t.stepSimulation(1/60);
 assert(drones.every((g,i)=>g.body.position.y>originalY[i]+.1));
 assert(cells.every((p,i)=>p.mood.energy<energy[i]));
 assert(t.feederDrops.size>0);assert(belts.every(c=>c.running));
});

test('air release conserves original material, quantities cap, clearing stops the feeder and never writes a save',async()=>{
 const {t,node,doc,advance,data}=await prepared();
 const state=[data.get(slots.campaign),data.get(slots.lab)];advance(9);
 const station=t.assemblerStations()[0];
 const original=t.rotorConnectedGroups([t.rotorPart(station.C.baseId).g]).flatMap(g=>Array.from(g.parts,p=>[p.id,p.weight,p.shape,g.body.position.y]));
 node('release').value='1';node('break').click();
 assert.equal(t.assemblerStations().length,2);assert.match(node('status').textContent,/1 acoplador desarmado/);
 for(const [id,weight,shape]of original){
  const hit=t.rotorPart(id);assert.equal(hit.g.parts.length,1);assert.equal(hit.part.weight,weight);assert.equal(hit.part.shape,shape);assert(hit.p.y>=1.19);
 }
 assert.equal(t.saveCurrentGame({manual:true}).ok,false);doc.dispatchEvent({type:'visibilitychange'});assert.deepEqual([data.get(slots.campaign),data.get(slots.lab)],state);
 node('clear').click();advance(1);assert.equal(t.scenePartCount(),0);assert.equal(t.ceilingFeeders.length,0);assert.equal(t.conveyors.length,0);
 node('cubes').value='31';node('drop').click();advance(16);assert.equal(t.groups.length,31);
 node('clear').click();node('cubes').value='2000';node('drop').click();advance(1);node('clear').click();advance(5);assert.equal(t.groups.length,0);
 node('exit').click();assert.equal(t.story.mode,'menu');assert.deepEqual([data.get(slots.campaign),data.get(slots.lab)],state);
});

test('automatic run records four independent RAF phases and cancels on hide',async()=>{
 const {t,node,doc,advance}=await prepared();advance(10);
 for(const name of ['stations','drones','belts','release'])node(name).value='0';
 node('cubes').value='2';node('play').click();advance(5);doc.hidden=true;doc.dispatchEvent({type:'visibilitychange'});advance(4,10000);
 assert.match(node('status').textContent,/interrumpida/);assert(node('results').hidden);
 doc.hidden=false;doc.dispatchEvent({type:'visibilitychange'});node('play').click();advance(90,400);
 assert.equal(node('results').hidden,false,node('status').textContent);assert.equal(node('rows').children.length,4);
 assert.equal(node('rows').children[2].children[0].textContent,'Desarme en el aire');
 assert.match(node('notes').textContent,/2 cubos soltados/);assert.match(node('notes').textContent,/0 acopladores/);
 assert.equal(t.scenePartCount(),2);
});

test('concurrent touch pointers rotate the camera while walking, sprint scales distance and cancellation releases the stick',async()=>{
 const {t,node,doc,advance,sandbox}=await prepared();node('clear').click();advance(2);
 const pad=doc.getElementById('touch-stick'),has=new Set();
 for(const el of [pad,t.canvas]){
  el.setPointerCapture=id=>has.add(id);el.releasePointerCapture=id=>has.delete(id);el.hasPointerCapture=id=>has.has(id);
 }
 pad.getBoundingClientRect=()=>({left:20,top:300,width:64,height:64});
 const send=(target,type,id,x,y)=>target.dispatchEvent({type,pointerId:id,pointerType:'touch',clientX:x,clientY:y,button:0});
 send(t.canvas,'pointerdown',2,220,145);send(t.canvas,'pointermove',2,232,170);
 const look1=t.getLook();assert(look1.yaw<-.02&&look1.pitch<-.35);assert.deepEqual([...has],[2]);
 send(pad,'pointerdown',1,52,308);const pos=()=>Array.from(t.position),dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
 const a=pos();advance(5);const b=pos();assert(dist(a,b)>.15);
 doc.getElementById('touch-sprint').click();send(t.canvas,'pointerup',2,232,170);advance(5);const c=pos();assert(dist(b,c)>dist(a,b)*1.7);
 send(pad,'pointercancel',1,52,308);advance(4);assert.equal(dist(c,pos()),0);assert.equal(has.size,0);
 doc.getElementById('touch-sensitivity').value='150';doc.getElementById('touch-sensitivity').dispatchEvent({type:'change'});
 assert.equal(JSON.parse(sandbox.localStorage.getItem('qbits.touch-navigation.v1')).sensitivity,150);
});

test('the maximum combination builds all six stations and releases them in the same simulation instant',async()=>{
 const {node,advance,t}=await prepared();advance(10);
 for(const [key,value]of Object.entries({stations:6,belts:4,drones:4,release:6}))node(key).value=String(value);
 node('build').click();advance(16);
 assert.match(node('status').textContent,/lista/,node('status').textContent);assert.equal(t.assemblerStations().length,6);
 assert.equal(t.conveyors.filter(c=>c.running).length,4);
 assert.equal(t.groups.filter(g=>g.parts.some(p=>p.mood.flight)).length,4);
 const count=t.scenePartCount(),clock=t.getTickState().physics;
 node('break').click();assert.equal(t.assemblerStations().length,0);assert.equal(t.scenePartCount(),count);assert.equal(t.getTickState().physics,clock);
 assert.equal(t.conveyors.filter(c=>c.running).length,4);
});

test('a 30 FPS visual cap is distinguished from 60 Hz RAF cadence',async()=>{
 const {t,node,advance}=await prepared();node('clear').click();
 for(const key of ['stations','belts','drones','release'])node(key).value='0';
 node('cubes').value='1';t.applyPreferences({fps:30,physicsHz:60,shadows:'off'});
 node('play').click();advance(1350);
 const row=node('rows').children[0];assert(row);
 const values=row.children.slice(1).map(cell=>Number(cell.textContent.replace(',','.')));
 assert(Number.isFinite(values[3])&&values[3]>=0,'se registra la duración del callback');
 assert(Math.abs(values[0]-30)<.3&&Math.abs(values[1]-60)<.3&&Math.abs(values[2]-16.67)<.1,JSON.stringify(values));
});

test('entering from a saved bank and leaving recovers both native slots byte for byte',async()=>{
 const {api,t,node,advance,data}=await prepared();node('exit').click();
 assert(t.newSavedGame('campaign'));t.showMain();assert(t.newSavedGame('lab'));
 const cube=t.addQubit([2,.1,1]),id=cube.parts[0].id;assert(t.saveCurrentGame({manual:true}).ok);t.showMain();
 const saved=[data.get(slots.campaign),data.get(slots.lab)];assert(saved.every(Boolean));
 assert(api.openBenchmark());advance(10);node('break').click();node('clear').click();node('exit').click();
 assert.deepEqual([data.get(slots.campaign),data.get(slots.lab)],saved);
 assert(t.continueSavedGame('lab'));assert(t.rotorPart(id));assert.equal(t.assemblerStations().length,0);
});

test('a pending cube batch respects capacity when the room fills mid-release',async()=>{
 const {t,node,advance}=await prepared();node('clear').click();
 for(let i=0;i<1996;i++){const g=t.addQubit([(i%45)*.15-4,.045,-8+Math.floor(i/45)*.15]);g.body.sleep();}
 node('cubes').value='2000';node('drop').click();
 // An independent emitter can take a free slot after the batch is admitted.
 t.addQubit([4,.045,4]).body.sleep();advance(3);
 assert.equal(t.scenePartCount(),2000);node('drop').click();assert.match(node('status').textContent,/llena/);
});

test('opposite emotion settings label both runs and compare only the same load and fixed camera',async()=>{
 const {node,advance,t,data}=await prepared();node('clear').click();
 for(const key of ['stations','drones','belts','release'])node(key).value='0';
 node('cubes').value='2';
 const change=enabled=>{node('emotions').checked=enabled;node('emotions').dispatchEvent({type:'change'});};
 const run=()=>{node('play').click();assert(node('emotions').disabled);advance(1350);};
 run();assert.match(node('notes').textContent,/con emociones/);assert(node('previous').hidden);
 const original=t.groups.map(g=>[g.parts[0].id,g.parts[0].mood.personality]);
 change(false);assert.equal(JSON.parse(data.get('qbits.preferences.v1')).cubeEmotions,false);
 run();assert.match(node('notes').textContent,/sin emociones/);assert.equal(node('previous').textContent,'FPS con emociones');
 assert.deepEqual(t.groups.map(g=>[g.parts[0].id,g.parts[0].mood.personality]),original);
 assert(node('rows').children.every(row=>row.children.length===6));
 change(true);node('cubes').value='3';run();assert(node('previous').hidden);
});

test('opening the room from the guided menu shows the saved switch after applying the lab rules',async()=>{
 const {api,t,node,doc,advance}=await prepared();advance(10);
 node('emotions').checked=false;node('emotions').dispatchEvent({type:'change'});
 node('exit').click();assert.equal(doc.body.dataset.cubeEmotions,'on');
 assert(api.openBenchmark());advance(10);
 assert.equal(doc.body.dataset.cubeEmotions,'off');assert.equal(node('emotions').checked,false);assert.equal(t.getVisuals().cubeEmotions,false);
});

for(const mode of ['families','pieces','mechanism'])test('benchmark transfiere acopladores al destino '+mode,async()=>{
 const {t,node,advance}=await prepared();advance(10);
 const before=t.scenePartCount();node('mode').value=mode;node('release').value='2';node('break').click();
 assert(t.getFamilyGroupingJob());advance(100);
 assert.equal(t.assemblerStations().length,1);assert.equal(t.familyInventoryCount(),508);
 assert(t.scenePartCount()>=before,'la toma continúa usando la capacidad libre');
 if(mode==='families')assert(t.families.length>2&&t.families.every(f=>f.count<=100));
 else assert.equal(t.families.length,mode==='pieces'?1:2);
 node('clear').click();assert.equal(t.scenePartCount(),0);
});
