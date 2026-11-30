const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const createGame=require('./game-harness.cjs');

function lab(){
 const source=fs.readFileSync(path.join(__dirname,'../assets/js/game.js'),'utf8'),end=source.lastIndexOf('})();');
 const {t,sandbox}=createGame({graphics:false,gameSource:source.slice(0,end)+'window.piles=looseRestIslands;'+source.slice(end)});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;
 t.clearNarrativeScene();Object.assign(t.story,{scene:'lab',mode:'playing',ready:true,started:true,phase:'idle'});
 for(let i=0;i<128;i++)t.addQubit([2+(i%12)*.16,.045,2+Math.floor(i/12)*.16]).body.sleep();
 // Give the native single-body timer a long delay to exercise the support
 // proof independently of Cannon happening to put one of these blocks to sleep.
 function block(x,y,z=0){const b=t.addQubit([x,y,z]).body;b.sleepTimeLimit=1000;return b;}
 const frames=n=>{for(let i=0;i<n;i++)t.stepPhysics(1/60);};
 return {t,C:sandbox.CANNON,records:sandbox.piles,block,frames};
}
test('separate piles settle through real contacts, then removing the base releases only its load',()=>{
 const {t,block,frames,records}=lab();
 const base=block(0,.045),top=block(0,.135),other=block(1,.045),otherTop=block(1,.135);
 frames(180);
 for(const b of [base,top,other,otherTop]){assert.equal(b.sleepState,2);assert(records.has(b));}
 const y=top.position.y;t.removeGroup(base.qubitGroup);frames(3);
 assert.notEqual(top.sleepState,2);assert(top.position.y<y-.002);
 assert.equal(other.sleepState,2);assert.equal(otherTop.sleepState,2);
});
test('fresh incoming impacts and an explicit grab wake sleeping material',()=>{
 const {t,block,frames,records}=lab(),b=block(0,.045),grab=block(1,.045);
 frames(110);assert(records.has(b)&&records.has(grab));
 let wakes=0;b.addEventListener('wakeup',()=>wakes++);
 const incoming=block(-.12,.055);incoming.velocity.x=2;frames(8);
 assert(wakes>0,'the real incoming body wakes the sleeper');assert(b.position.x>.002);assert(!records.has(b));
 t.grabQubit({g:grab.qubitGroup,part:grab.qubitGroup.parts[0],point:grab.position.clone(),distance:.5});
 assert(t.getHeld());assert(!records.has(grab));assert.notEqual(grab.sleepState,2);
});
test('air, a sliding frictionless surface and a constrained body stay under Cannon',()=>{
 const {t,C,block,frames,records}=lab();
 const suspended=block(0,.4);t.world.gravity.setZero();frames(80);assert(!records.has(suspended));
 t.world.gravity.y=-9.8;t.world.defaultContactMaterial.friction=0;
 const slider=block(0,.045,1);slider.velocity.x=.035;const start=slider.position.x;frames(90);
 assert(!records.has(slider));assert(slider.position.x>start+.02);
 t.world.defaultContactMaterial.friction=.38;
 const anchored=block(-1,.045),pin=new C.PointToPointConstraint(anchored,t.V(),t.world.bodies[0],t.V(-1,.045,0));
 t.world.addConstraint(pin);frames(100);assert(!records.has(anchored));
});
test('a moved sleeper and a changed gravity vector resume on the next physics step',()=>{
 const {t,block,frames,records}=lab(),a=block(0,.045),b=block(1,.045);
 frames(110);assert(records.has(a)&&records.has(b));
 a.position.y+=.4;a.aabbNeedsUpdate=true;const y=a.position.y;frames(2);
 assert(!records.has(a));assert(a.position.y<y);assert(records.has(b));
 t.world.gravity.set(1,-9.8,0);frames(1);assert(!records.has(b));assert.notEqual(b.sleepState,2);
});
test('a tilted shelf gives a resting box no horizontal floor certificate',()=>{
 const {t,C,block,frames,records}=lab(),shelf=new C.Body({mass:0});
 shelf.addShape(new C.Box(t.V(.45,.04,.35)));shelf.position.set(0,.5,0);
 shelf.quaternion.setFromEuler(0,0,.12);t.world.addBody(shelf);
 const b=block(0,.60);frames(90);assert(!records.has(b));assert(b.position.y>.45);
});
