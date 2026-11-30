// The preferences path recalibrates SPOOK before creating the first hinge.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const createGame = require('./game-harness.cjs');
function measure(hz, kind) {
  const {t,sandbox}=createGame({graphics:false});
  t.clearNarrativeScene();
  Object.assign(t.story,{ready:true,mode:'playing',scene:'lab',phase:'idle'});
  sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;
  t.applyPreferences({physicsHz:hz});
  const dt=t.getPhysicsStep();assert.equal(dt,1/hz);
  if(kind==='arm'){
    assert(t.spawnSavedMechanism(t.robotArmBlueprintTemplate(),t.V(0,0,0)));
    for(const g of t.groups)for(const p of g.parts)p.mood.energy=1;
    const arm=t.robotArms[0],hit=t.rotorPart(arm.gripperId),payload=t.addQubit([hit.p.x,.046,hit.p.z]);
    const before=payload.body.position.clone(),ids=t.groups.flatMap(g=>g.parts.map(p=>p.id));
    t.configureRobotArm(arm,{repeat:false});assert(t.startRobotArm(arm));
    let steps=0;
    while(steps<hz*20&&arm.running){t.stepPhysics(dt);steps++;}
    assert.deepEqual(t.groups.flatMap(g=>g.parts.map(p=>p.id)),ids);
    return {kind,hz,cycles:arm.cycles,seconds:steps/hz,status:arm.status,
      transfer:payload.body.position.distanceTo(before),remainingGrips:t.robotGrips.size};
  }
  t.world.gravity.set(0,0,0);
  if(kind==='grab'){
    t.storyWall(t.V(0,1,0),t.V(.5,.5,.006));
    const g=t.addQubit([0,1,.16]);
    t.grabQubit({g,part:g.parts[0],point:g.body.position.clone(),distance:.6});
    const held=t.getHeld(),camera=t.V(...t.getLook().camera),dir=t.screenRay(640,360);
    held.rootOffset=t.V(0,1,-1).vsub(camera.vadd(dir.scale(held.distance)));
    let nearest=Infinity;
    for(let i=0;i<hz*2;i++){t.stepPhysics(dt);nearest=Math.min(nearest,t.bounds(g).min.z);}
    t.releaseQubit();
    for(let i=0;i<hz;i++)t.stepPhysics(dt);
    return {kind,hz,nearest,releaseSpeed:g.body.velocity.norm()};
  }
  const r=t.spawnSavedMechanism(t.servoBlueprintTemplate(kind),t.V(0,1,0));
  assert(t.configureServo(r,{min:-60,max:60,target:35,speed:60,mode:'once'}));
  assert(t.startServo(r));
  let gap=0;
  for(let i=0;i<hz*3;i++){
    t.stepPhysics(dt);
    const a=t.rotorEndpoint(t.rotorPart(r.aId),r.servo,'a'),b=t.rotorEndpoint(t.rotorPart(r.bId),r.servo,'b');
    gap=Math.max(gap,a.point.distanceTo(b.point));
  }
  return {kind,hz,gap,angle:t.servoAngle(r)};
}
if(require.main===module){
  const rows=[60,120,240].flatMap(hz=>['arm','pivot','hinge','grab'].map(kind=>measure(hz,kind)));
  const output=process.argv.find(s=>s.startsWith('--output='))?.slice(9);
  if(output)fs.writeFileSync(output,JSON.stringify({rows},null,2)+'\n');else console.table(rows);
}
module.exports={measure};
