const test=require('node:test');
const assert=require('node:assert/strict');
const fixtures=require('./cpu-audit-fixtures.cjs');
const createGame=require('./game-harness.cjs');

function lab(){
 const game=createGame({graphics:false}),{t,sandbox}=game;
 t.clearNarrativeScene();
 Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;
 assert.equal(t.getPhysicsStep(),1/60);
 return game;
}

function frames(t,count){
 for(let i=0;i<count;i++)t.stepPhysics(1/60);
}
function assertRest(t,bodies){
 const poses=bodies.map(b=>[...b.position.toArray(),...b.quaternion.toArray()]);
 for(let i=0;i<60;i++){
  frames(t,1);
  for(const [index,b] of bodies.entries()){
   assert.equal(b.sleepState,2);
   assert.equal(b.velocity.norm2()+b.angularVelocity.norm2(),0);
   assert.deepEqual([...b.position.toArray(),...b.quaternion.toArray()],poses[index]);
  }
 }
}

test('settles three loose cubes, wakes on each new load and drops them when the base leaves',()=>{
 const {t}=lab();
 const base=t.addQubit([0,.045,0],10),middle=t.addQubit([0,.26,0],10);
 frames(t,120);
 assert(Math.abs(middle.body.position.y-.135)<.003);
 assertRest(t,[base.body,middle.body]);
 let woke=false;
 middle.body.addEventListener('wakeup',()=>{woke=true;});
 const top=t.addQubit([0,.315,0],10);
 frames(t,150);
 assert(woke,'the incoming cube transfers a real impact to the sleeping load');
 assert(Math.abs(top.body.position.y-.225)<.003);
 assertRest(t,[base.body,middle.body,top.body]);
 const before=top.body.position.y;
 t.removeGroup(base);frames(t,15);
 assert(top.body.position.y<before-.05);
});
test('holds a dropped cube on a stopped belt and transports it on restart',()=>{
 const {t}=lab(),{c,cargo}=fixtures(t).belt(0,0,false);
 const b=cargo.body;
 b.position.y+=.16;const released=b.position.y;
 frames(t,120);
 assert(Math.abs(released-b.position.y-.165)<.005);
 assertRest(t,[b]);
 const start=b.position.clone();
 assert(t.startConveyor(c));frames(t,50);
 assert(Math.hypot(b.position.x-start.x,b.position.z-start.z)>.045);
});
test('wakes a load when a shelf collider moves within its stationary body',()=>{
 const {t,sandbox:{CANNON:C}}=lab();
 const shelf=new C.Body({mass:0});
 shelf.position.y=.4;
 shelf.addShape(new C.Box(t.V(.3,.05,.3)));
 t.world.addBody(shelf);
 const b=t.addQubit([0,.72,0]).body;
 frames(t,120);
 assert(Math.abs(b.position.y-.495)<.003);assertRest(t,[b]);
 shelf.shapeOffsets[0].x=1;shelf.updateBoundingRadius();shelf.aabbNeedsUpdate=true;
 frames(t,15);
 assert(b.position.y<.35,'gravity resumes when the actual table top moves away');
});
test('lets a cube tip off a narrower support even with a balanced combined centre of mass',()=>{
 const {t}=lab();
 t.addQubit([0,.045,0],10);
 const top=t.addQubit([.054,.137,0],10).body;
 frames(t,160);
 assert(top.position.x>.09&&top.position.y<.06,'the upper cube falls off the edge to the floor');
});

test('a shallow slope and a frictionless shelf stay under the contact solver',()=>{
 for(const mode of ['slope','ice']){
  const {t,sandbox:{CANNON:C}}=lab();
  const shelf=new C.Body({mass:0});
  shelf.addShape(new C.Box(t.V(.4,.05,.4)));shelf.position.y=.4;
  const b=t.addQubit([0,.496,0]).body;
  if(mode==='slope'){
   shelf.quaternion.setFromEuler(0,0,.04);b.quaternion.copy(shelf.quaternion);
  }else{
   const ice=new C.Material({friction:0});
   ice.friction=0;b.material=ice;shelf.material=ice;b.velocity.x=.035;
  }
  t.world.addBody(shelf);b.sleepTimeLimit=1000;
  frames(t,100);
  assert.equal(b.qbitsRestRecord,null);
  if(mode==='ice')assert(b.position.x>.03,'low tangential speed is preserved on ice');
 }
});
