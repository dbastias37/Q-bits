const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');

test('the running arm reroutes before reaching a new physical fixture on the short arc',()=>{
 const {t,sandbox}=createGame(),C=sandbox.CANNON;
 t.clearNarrativeScene();
 Object.assign(t.story,{ready:true,scene:'lab',mode:'playing',phase:'idle'});
 assert(t.spawnSavedMechanism(t.robotArmBlueprintTemplate(),t.V()));
 const arm=t.robotArms[0],hit=t.rotorPart(arm.gripperId),model=t.robotKinematics(arm);
 t.setSelected({g:hit.g,part:hit.part});
 assert(t.robotPanelAction('goto',{pose:'place'}).ok);
 assert.equal(arm.waypoints.length,0);
 const middle=t.robotKinematicSample(model,[Math.PI/4,0,0,0]).point;
 // The real body has an offset shape, just like a tray rim or cabinet.
 const fixture=new C.Body({mass:0});
 fixture.position.set(middle.x-.14,.3,middle.z);
 fixture.addShape(new C.Box(t.V(.045,.3,.045)),t.V(.14,0,0));
 t.world.addBody(fixture);
 let rerouted=false;
 for(let i=0;i<120*18&&arm.jogging;i++){
  t.stepPhysics(1/120);
  if(arm.routeRetried&&arm.waypoints.length)rerouted=true;
  assert(!t.world.contacts.some(c=>c.bi===fixture||c.bj===fixture),'diverts before physical contact');
 }
 assert(rerouted);assert.equal(arm.jogging,false);
 assert.match(arm.status,/Postura lista/);
 assert(Math.abs(t.robotTargetError(t.robotArmRotors(arm)[0],arm.poses.place[0]))<.05);
});
