const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const game=require('./game-harness.cjs');

function lab(options){
 const result=game({graphics:false,...options});
 result.t.clearNarrativeScene();
 Object.assign(result.t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
 result.sandbox.document.body.dataset.booting='false';result.sandbox.document.pointerLockElement=result.t.canvas;
 return result;
}
function stack(t){
 const pile=[0,1,2].map(i=>t.addQubit([0,.045+i*.09,0]));
 for(let i=0;i<4;i++)t.stepPhysics(1/240);
 for(const g of pile)g.body.sleep();
 t.stepPhysics(1/240);
 assert(pile.every(g=>g.body.sleepState===2));
 assert(!t.world.contacts.length);
 return pile;
}
for(const action of ['remove','grab','guided motion','collision filter'])test('sleeping loads react to '+action+' after Cannon drops their contact pairs',()=>{
 const {t,sandbox:{CANNON:C}}=lab(),[base,middle,top]=stack(t);
 const initial=top.body.position.y;
 if(action==='remove')t.removeGroup(base);
 if(action==='grab')t.grabQubit({g:base,part:base.parts[0],point:base.body.position.clone(),distance:.5});
 if(action==='guided motion'){
  base.body.type=C.Body.KINEMATIC;base.body.position.x=.4;base.body.aabbNeedsUpdate=true;
 }
 if(action==='collision filter')base.body.collisionFilterMask=0;
 t.stepPhysics(1/240);
 for(const g of [middle,top])assert.notEqual(g.body.sleepState,C.Body.SLEEPING);
 if(action!=='grab'){
  for(let i=0;i<120;i++)t.stepPhysics(1/240);
  assert(top.body.position.y<initial-.05,'load falls under normal gravity');
 }
});
for(const change of ['remove','disable shape'])test('changing the room floor wakes the whole pile: '+change,()=>{
 const {t,sandbox:{CANNON:C}}=lab(),pile=stack(t);
 const floor=t.world.bodies.find(b=>b.shapes[0] instanceof C.Plane);
 if(change==='remove')t.world.removeBody(floor);else floor.shapes[0].collisionResponse=false;
 t.stepPhysics(1/240);
 assert(pile.every(g=>g.body.sleepState!==C.Body.SLEEPING));
});
test('a stable shelf supports a sleeper until its static collider moves',()=>{
 const {t,sandbox:{CANNON:C}}=lab();
 const shelf=new C.Body({mass:0});shelf.addShape(new C.Box(t.V(.3,.05,.3)));
 shelf.position.set(0,.4,0);t.world.addBody(shelf);
 const block=t.addQubit([0,.495,0]);
 for(let i=0;i<8;i++)t.stepPhysics(1/240);
 block.body.sleep();
 for(let i=0;i<8;i++)t.stepPhysics(1/240);
 assert.equal(block.body.sleepState,C.Body.SLEEPING);
 shelf.position.x=1;shelf.aabbNeedsUpdate=true;
 t.stepPhysics(1/240);assert.notEqual(block.body.sleepState,C.Body.SLEEPING);
});
test('restarting a conveyor moves both layers after their old contact pairs expire',()=>{
 const {t,sandbox:{CANNON:C}}=lab();
 const {c,cargo}=require('./cpu-audit-fixtures.cjs')(t).belt(1,0,false);
 const p=cargo.body.position,top=t.addQubit([p.x,p.y+.09,p.z]);
 for(let i=0;i<180;i++)t.stepPhysics(1/240);
 const before=[cargo,top].map(g=>g.body.position.clone());
 t.groups.forEach(g=>g.body.sleep());
 for(let i=0;i<3;i++)t.stepPhysics(1/240);
 assert.equal(cargo.body.sleepState,C.Body.SLEEPING);
 assert.equal(top.body.sleepState,C.Body.SLEEPING);
 assert(t.startConveyor(c));
 for(let i=0;i<120;i++)t.stepPhysics(1/240);
 for(const [i,g] of [cargo,top].entries())assert(g.body.position.distanceTo(before[i])>.02);
});
function passive(native){
 const source=fs.readFileSync(path.join(__dirname,'../assets/js/game.js'),'utf8');
 const {t,sandbox}=lab({gameSource:native?source.replace('installSleepingWorldStep();',''):source});
 for(let i=0;i<130;i++)t.addQubit([.2*(i%16),.045,.2*Math.floor(i/16)]).body.sleep();
 for(let i=0;i<250;i++)t.world.step(1/240);
 return {t,sandbox};
}
test('passive steps preserve native time, matrix rotation, hooks and the first impact',()=>{
 const games=[passive(false),passive(true)];
 const states=games.map(({t})=>{
  const w=t.world,body=t.groups[0].body,states=[];
  const capture=()=>states.push({time:w.time,step:w.stepnumber,dt:w.dt,matrix:w.collisionMatrix.get(body,w.bodies[0]),previous:w.collisionMatrixPrevious.get(body,w.bodies[0]),
   pose:body.position.toArray(),velocity:body.velocity.toArray(),sleep:body.sleepState,contacts:w.contacts.map(c=>[c.bi.index,c.bj.index])});
  w.collisionMatrix.set(body,w.bodies[0],true);
  for(let i=0;i<3;i++){w.step(1/120);capture();}
  let callbacks=0;body.preStep=()=>{callbacks++;body.force.x=2;};
  w.step(1/120);capture();assert.equal(callbacks,1);body.preStep=null;
  const fall=t.addQubit([0,.18,0]);fall.body.velocity.y=-.3;
  for(let i=0;i<70;i++){w.step(1/240);capture();}
  return states;
 });
 assert.equal(JSON.stringify(states[0]),JSON.stringify(states[1]));
});
