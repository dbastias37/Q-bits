const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');

function bench(hz=60){
 const {t,sandbox}=createGame();
 t.clearNarrativeScene();
 Object.assign(t.story,{ready:true,scene:'lab',mode:'playing',phase:'idle'});
 t.applyPreferences({physicsHz:hz});
 assert(t.spawnSavedMechanism(t.robotArmBlueprintTemplate(),t.V()));
 const arm=t.robotArms[0],hit=t.rotorPart(arm.gripperId);
 t.setSelected({g:hit.g,part:hit.part});
 t.configureRobotArm(arm,{repeat:false});
 return {t,arm,hit,sandbox};
}
function until(t,condition,seconds=20){
 const dt=t.getPhysicsStep();
 for(let i=0;i<seconds/dt;i++){t.stepPhysics(dt);if(condition())return;}
 assert.fail('The arm did not reach the expected state.');
}

for(const hz of [60,120,240])test('a diagonal pickup delivers the filtered cube to the original B at '+hz+' Hz',()=>{
 const {t,arm,hit}=bench(hz),model=t.robotKinematics(arm);
 const angles=t.robotArmRotors(arm).map((r,i)=>t.robotTargetError(r,arm.poses.place[i]));
 for(const link of model.chain)angles[link.index]*=link.sign;
 const goal=t.robotKinematicSample(model,angles).point,poses=JSON.stringify(arm.poses);
 const target=t.addQubit([hit.p.x+.09,.046,hit.p.z+.09]);
 const ignored=t.addQubit([hit.p.x,.046,hit.p.z-.10]);
 t.configureGripper(arm.gripperId,{mode:'piece',targetId:target.parts[0].id});
 assert.equal(t.gripperCheck(arm.gripperId).ok,false);
 assert.match(t.robotPanelAction('check').message,/cuadrícula/);
 assert.equal(t.robotGrips.size,0);
 assert(t.startRobotArm(arm));
 until(t,()=>arm.state==='align');
 assert.equal(t.robotGrips.size,0);
 assert.equal(t.robotPanelSnapshot().arm.phase,'grab');
 until(t,()=>arm.state==='carry'||!arm.running);
 const captured=t.robotGrips.get(arm.gripperId)?.g;
 assert(captured===target,`${arm.status} · expected body ${target.body.id}, captured ${captured?.body.id??'none'}`);
 until(t,()=>!arm.running);
 assert.equal(arm.cycles,1,arm.status);
 assert.equal(t.robotGrips.size,0);
 assert.equal(JSON.stringify(arm.poses),poses);
 assert(Math.hypot(goal.x-target.body.position.x,goal.z-target.body.position.z)<.045);
 assert(Math.hypot(ignored.body.position.x-goal.x,ignored.body.position.z-goal.z)>.5);
});

test('the square is in wrist coordinates, resolves ties and rejects distant, occupied and overweight solids',()=>{
 const {t,arm,hit}=bench(),q=t.Q();q.setFromAxisAngle(t.V(0,0,1),Math.PI/2);
 const frame={p:t.V(3,.8,2),q},at=(x,z,weight=1)=>t.addQubit(frame.p.vadd(q.vmult(t.V(x,-.115,z))).toArray(),weight);
 const first=at(0,.12),second=at(0,-.12),outside=at(.137,0),heavy=at(0,.025,9),busy=at(0,0);
 busy.robotHeld=999;
 const near=t.gripperNearby(frame,.135,.095,.045);
 assert(near.includes(outside.body),'the broad phase includes the edge of this solid');
 const choose=list=>t.robotNearbyPickup(arm,hit,frame,list)?.body;
 assert.equal(choose([heavy.body,busy.body,outside.body]),undefined);
 assert.equal(choose([second.body,first.body]),first.body);
 assert.equal(choose([first.body,second.body]),first.body);
 assert.equal(choose([at(.12,.12).body])!==undefined,true,'both corners belong to the square');
});

test('the panel can retain exact pickup, including through a lab save, and older grippers gain the grid',()=>{
 const {t,arm,hit,sandbox}=bench(),field=sandbox.document.querySelector('#arm-spatial-pickup');
 delete hit.part.mood.gripper.spatialPickup;
 t.updateRobotArmPanel();assert.equal(field.checked,true);
 field.checked=false;field.dispatchEvent({type:'change'});
 assert.equal(hit.part.mood.gripper.spatialPickup,false);
 const saved=t.hydrateLabSnapshot(JSON.parse(JSON.stringify(t.saveLab({passive:true}))));
 assert.equal(saved.groups.flatMap(g=>g.parts).find(p=>p.id===arm.gripperId).mood.gripper.spatialPickup,false);
 assert(t.startRobotArm(arm));until(t,()=>arm.state==='wait');
 const outside=t.addQubit([hit.p.x+.10,.046,hit.p.z]);
 for(let i=0;i<45;i++)t.stepPhysics(1/60);
 assert.equal(arm.state,'wait');assert.equal(t.robotGrips.size,0);
 assert.equal(t.robotPanelAction('spatialPickup',{value:true}).ok,false);
 t.removeGroup(outside);
 const centred=t.addQubit([hit.p.x,.046,hit.p.z]);
 until(t,()=>t.robotGrips.size||!arm.running);
 assert.equal(t.robotGrips.get(arm.gripperId)?.g?.parts[0].id,centred.parts[0].id,arm.status);
 until(t,()=>!arm.running);
 assert.equal(arm.cycles,1,arm.status);
});

test('a disappearing target is released from the search and cannot transfer its grip to a different body',()=>{
 const {t,arm,hit}=bench(),target=t.addQubit([hit.p.x+.09,.046,hit.p.z]);
 t.configureGripper(arm.gripperId,{mode:'piece',targetId:target.parts[0].id});
 assert(t.startRobotArm(arm));until(t,()=>arm.state==='align');
 t.removeGroup(target);
 const other=t.addQubit([hit.p.x+.09,.046,hit.p.z]);
 until(t,()=>arm.state==='wait'||!arm.running);
 assert.equal(arm.state,'wait',arm.status);assert.equal(arm.cycles,0);
 assert.equal(t.robotGrips.size,0);assert.equal(other.robotHeld,undefined);
});

test('a saved approach reacquires at A and the wrist only scans at its waiting cadence',()=>{
 const {t,arm,hit}=bench(),original=t.world.broadphase.aabbQuery;
 let queries=0;
 t.world.broadphase.aabbQuery=function(...args){queries++;return original.apply(this,args);};
 for(let i=0;i<120;i++)t.updateRobotArms(1/120);
 assert.equal(queries,0);
 assert(t.startRobotArm(arm));until(t,()=>arm.state==='wait');
 queries=0;
 for(let i=0;i<120;i++)t.updateRobotArms(1/120);
 assert(queries>=9&&queries<=10,'one local query per sweep');
 const target=t.addQubit([hit.p.x+.09,.046,hit.p.z+.09]);
 until(t,()=>arm.state==='align');
 const saved=t.hydrateLabSnapshot(JSON.parse(JSON.stringify(t.saveLab({passive:true}))));
 assert.equal(saved.runtime.arms[0].state,'return');
 assert.equal(JSON.stringify(saved.runtime.arms[0].destination),JSON.stringify(arm.poses.pick));
 t.clearNarrativeScene();t.story.lab=saved;t.story.scene='campaign';t.enterLab(false);
 const result=t.restoreLabRuntime(saved.runtime),restored=t.robotArms[0];
 assert(result.ok,result.warnings.join(', '));
 until(t,()=>t.robotGrips.size||!restored.running);
 assert.equal(t.robotGrips.get(restored.gripperId)?.g?.parts[0].id,target.parts[0].id,restored.status);
});
