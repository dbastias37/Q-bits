'use strict';
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');

function setup({physicsHz=60}={}){
 const game=createGame({graphics:false}),{t,sandbox}=game;t.clearNarrativeScene();
 Object.assign(t.story,{ready:true,started:true,mode:'playing',scene:'lab',phase:'idle',progress:{}});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;
 assert.equal(t.configureRoom({...t.room,width:8,length:8,height:4}), '');t.applyPreferences({physicsHz});
 return game;
}
function conveyor(t,kind,previous,origin=t.V()){
 const recipe=t.conveyorBlueprintTemplate(kind),q=t.Q();let p=origin;
 if(previous){const placement=t.conveyorBlueprintPlacement(recipe,previous);assert(placement);p=placement.point.clone();p.y-=.003;q.setFromAxisAngle(t.V(0,1,0),placement.quarterTurns*Math.PI/2);}
 const before=new Set(t.groups);assert(t.spawnSavedMechanism(recipe,p,q));const c=t.conveyors.at(-1);
 if(previous)assert(t.joinCompletedConveyorBlueprint({conveyorLink:previous.baseId},t.groups.filter(g=>!before.has(g))));
 return {c,p:p.toArray(),q:q.toArray()};
}
function battery(t,belt){
 const base=t.rotorPart(belt.baseId),p=base.p.clone();p.y+=.09;
 const pack=t.addQubit(p.toArray()),cell=pack.parts[0];cell.mood.energy=1;cell.mood.externalBattery={version:1,ownerId:cell.id,packId:cell.id,enabled:false};
 assert(t.weld({source:pack,target:base.g,position:pack.body.position.clone(),quaternion:pack.body.quaternion.clone()}));
 return t.rotorPart(cell.id).part;
}
function feeder(t,p,rate=1){
 const f=t.createCeilingFeeder(t.V(...p));assert(f,'feeder placement '+p);
 assert.equal(t.configureFeeder(f,{height:p[1],shape:'cube',rate,idle:600,enabled:false}),'');return f;
}
function advance(t,seconds,observe=()=>{}){const dt=t.getPhysicsStep();for(let i=0;i<Math.round(seconds/dt);i++){t.stepSimulation(dt);observe(i*dt);}}
function start(t,tray,feeders,baseId){
 assert.equal(t.startHubOrder(),'');advance(t,1);
 assert(t.setMechanismPower(baseId,true));
 for(const f of feeders){assert.equal(t.configureFeeder(f,{height:f.height,shape:f.shape,rate:f.rate,idle:f.idle,enabled:true}),'');f.wait=0;}
}
function mapA({count=1,rate=1,repeats=1,physicsHz=60,trayHeight=.034,withIntake=true}={}){
 const game=setup({physicsHz}),{t}=game,tray=t.createHubTray({wall:'east',u:0,v:trayHeight,intake:withIntake});assert(tray);tray.rows=[{kind:'cube',count,repeat:repeats}];
 const modules=[];let previous;
 for(const kind of ['straight','left','right']){const made=conveyor(t,kind,previous,t.V(.58,0,.99));modules.push({kind,...made});previous=made.c;}
 const cell=battery(t,modules[0].c),entry=t.conveyorPathPoses(modules[0].c)[0],source=feeder(t,[entry.x+.1,2,entry.z],rate);
 return {...game,tray,modules,cell,feeders:[source],quota:count,repeats,start:()=>start(t,tray,[source],modules[0].c.baseId)};
}
function mapC({far=false,count=1,rate=1,repeats=1,physicsHz=60,trayHeight=.034,withIntake=true}={}){
 const game=setup({physicsHz}),{t}=game,nearTray=t.createHubTray({wall:'east',u:-1.35,v:trayHeight,intake:withIntake}),farTray=t.createHubTray({wall:'east',u:1.35,v:trayHeight,intake:withIntake}),tray=far?farTray:nearTray;assert(nearTray&&farTray);tray.rows=[{kind:'package',count,repeat:repeats}];
 const recipe=t.assemblerBlueprintTemplate(),lane=recipe.conveyors.find(c=>c.ports.assemblyLane==='A'),chassis=recipe.groups.find(g=>g.parts.some(p=>p.key===lane.base)),base=chassis.parts.find(p=>p.key===lane.base),key=Math.max(...recipe.groups.flatMap(g=>g.parts.map(p=>p.key)))+1;
 chassis.parts.push({key,shape:'cube',weight:1,p:[base.p[0],base.p[1],base.p[2]-.09],q:[0,0,0,1],battery:{pack:key,enabled:false}});
 assert(t.spawnSavedMechanism(recipe,t.V(-.095,0,-2.34)));const station=t.assemblerStations()[0];
 const extensions=[];let previous=station.C;
 for(const kind of ['right',...(far?Array(5).fill('straight'):[]),'left']){const made=conveyor(t,kind,previous);extensions.push({kind,...made});previous=made.c;}
 const cell=t.rotorPart(station.A.baseId).g.parts.find(t.isExternalBattery);assert(cell);cell.mood.energy=1;
 const feeders=[station.A,station.B].map(lane=>{const p=t.conveyorPathPoses(lane)[0];return feeder(t,[p.x+.07,2,p.z],rate);});
 const modules=[station.A,station.B,station.C].map(c=>({kind:c.ports.assemblyLane,c,p:t.rotorPart(c.baseId).p.toArray(),q:t.rotorPart(c.baseId).q.toArray()}));
 return {...game,tray,station,cell,modules:[...modules,...extensions],feeders,quota:count,repeats,start:()=>start(t,tray,feeders,station.C.baseId)};
}
function mapCSingles({count=10,rate=12,repeats=2,physicsHz=60}={}){
 const game=setup({physicsHz}),{t}=game,tray=t.createHubTray({wall:'east',u:-1.35,v:.034,intake:true});
 assert(tray);assert(t.createHubTray({wall:'east',u:1.35,v:.034,intake:true}));tray.rows=[{kind:'cube',count,repeat:repeats}];
 const modules=[];let previous;
 for(const kind of ['straight','straight','straight','right','straight','left','straight']){const made=conveyor(t,kind,previous,t.V(-1.04,0,-2.97));modules.push({kind,...made});previous=made.c;}
 const cell=battery(t,modules[0].c),source=feeder(t,[-.97,2,-2.97],rate),unused=feeder(t,[-.97,2,-1.71],rate);
 return {...game,tray,modules,cell,feeders:[source],unused,quota:count,repeats,start:()=>start(t,tray,[source],modules[0].c.baseId)};
}
function run(map,seconds=120,observe=()=>{}){
 const {t,tray,feeders,quota,repeats=1}=map,dt=t.getPhysicsStep(),seen=new Set(),emitted=new Map(feeders.map(f=>[f.id,0])),errors=new Set(),receipts=[];let received=null,batch=0;
 map.start();
 for(let step=0;step<seconds/dt&&tray.done<repeats;step++){
  if(tray.done>batch&&tray.phase==='open'){
   batch=tray.done;
   for(const f of feeders){assert.equal(t.configureFeeder(f,{height:f.height,shape:f.shape,rate:f.rate,idle:f.idle,enabled:true}),'');f.wait=0;}
  }
  t.stepSimulation(dt);
  for(const [g,drop]of t.feederDrops){const id=g.parts[0].id;if(seen.has(id))continue;seen.add(id);emitted.set(drop.source,emitted.get(drop.source)+1);for(const p of g.parts)p.mood.automation={role:'product',fixture:true};assert(t.applyHubProductMaterial(g));}
  // Test adapter for the upcoming finite mission supply: stop the real outlet
  // after its quota. No product pose, velocity or controller is touched.
  for(const f of feeders)if(f.enabled&&emitted.get(f.id)>=quota*(batch+1))assert.equal(t.configureFeeder(f,{height:f.height,shape:f.shape,rate:f.rate,idle:f.idle,enabled:false}),'');
  if(tray.phase==='error')errors.add(tray.message);
  if(tray.phase==='verify'&&!t.hubInspect(tray)){received={time:step*dt,load:t.hubLoad(tray).items};receipts[tray.done]=received;}
  observe(step*dt);
 }
 return {done:tray.done,emitted:[...emitted.values()],emittedIds:[...seen],errors:[...errors],received,receipts,remainingEnergy:map.cell.mood.energy};
}
module.exports={setup,conveyor,battery,feeder,advance,start,mapA,mapC,mapCSingles,run};

if(require.main===module){
 const kind=process.argv[2]||'A',options={count:Number(process.argv[3]||(kind==='A'?5:10)),rate:Number(process.argv[4]||(kind==='A'?60:12)),repeats:Number(process.argv[5]||1),physicsHz:Number(process.argv[6]||60)};
 const map=kind==='CS'?mapCSingles(options):kind.startsWith('C')?mapC({...options,far:kind==='CF'}):mapA(options),{t,tray}=map;console.log('setup',JSON.stringify({modules:map.modules.map(({kind,p,q,c})=>({kind,p,q,entry:t.conveyorPortWorld(c,'entry').p.toArray(),exit:t.conveyorPortWorld(c,'exit').p.toArray()})),feeders:map.feeders.map(f=>({x:f.x,y:f.height,z:f.z})),pieces:t.scenePartCount(),physicsHz:1/t.getPhysicsStep()}));
 let last=-1;
 const result=run(map,(kind==='A'?75:150)*options.repeats+30,time=>{if(Math.floor(time/5)>last){last=Math.floor(time/5);console.log(JSON.stringify({time,phase:tray.phase,done:tray.done,status:tray.message,loose:[...t.feederDrops.keys()].map(g=>({p:g.body.position.toArray(),v:g.body.velocity.toArray()})),load:t.hubLoad(tray).items.length,issue:t.hubLoad(tray).issue,belts:map.modules.map(m=>m.c.status)}));}});
 console.log('RESULT',JSON.stringify({...result,received:result.received&&{time:result.received.time,count:result.received.load.length},receipts:result.receipts.map(r=>({time:r.time,count:r.load.length}))}));
}
