// Exercise the production selector with the real solvers, including an inability
// to represent a constraint added after a successful migration.
import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const require = createRequire(import.meta.url);
const C = require('../../assets/js/cannon.min.js');

function manager(hooks = {}) {
  const win = new EventTarget();
  globalThis.window = win;
  globalThis.CANNON = C;
  globalThis.document = {currentScript:{src:new URL('../../assets/js/physics/physics-manager.js',import.meta.url).href}};
  globalThis.requestAnimationFrame = callback => setImmediate(callback);
  const path = require.resolve('../../assets/js/physics/physics-manager.js');
  delete require.cache[path];
  require(path);
  const world = new C.World();
  world.gravity.set(0,-9.8,0);
  const body = new C.Body({mass:1,shape:new C.Box(new C.Vec3(.045,.045,.045))});
  const floor = new C.Body({mass:0,shape:new C.Plane()});
  floor.quaternion.setFromEuler(-Math.PI/2,0,0);
  body.position.set(.1,2,0); body.velocity.set(.2,.3,-.1); body.angularVelocity.set(.1,.2,.3);
  world.addBody(floor); world.addBody(body);
  win.QBitsPhysics.attach(world,hooks);
  return {physics:win.QBitsPhysics,world,body,floor,win};
}
function pose(b) {
  return [b.position,b.quaternion,b.velocity,b.angularVelocity,b.force,b.torque].map(v=>[v.x,v.y,v.z,v.w]);
}
test('both transition sequences preserve identities, velocities, applied forces, joints and simulation clock',async()=>{
  const {physics,world,body} = manager();
  const anchor=new C.Body({mass:0});
  anchor.position.copy(body.position); world.addBody(anchor);
  const joint=new C.PointToPointConstraint(body,new C.Vec3(),anchor,new C.Vec3(),10);
  world.addConstraint(joint);
  body.force.set(2,1,3);
  const bodies=world.bodies.slice();
  for (const name of ['jolt','cannon','jolt','cannon','jolt','cannon']) {
    const time=world.time, step=world.stepnumber, state=pose(body);
    await physics.switchTo(name);
    assert.equal(physics.active,name);
    assert.equal(physics.metrics().bodies,3);
    assert.equal(physics.metrics().constraints,1);
    for (const [i,b] of bodies.entries()) assert.equal(world.bodies[i],b);
    assert.equal(world.constraints[0],joint);
    assert.deepEqual(pose(body),state);
    assert.equal(world.time,time); assert.equal(world.stepnumber,step);
    world.step(1/240);
    assert.equal(world.stepnumber,step+1);
    assert.equal(physics.active,name);
  }
});
test('a failed settings write preserves the running world and allows retry',async()=>{
  const {physics,world,body} = manager(), state=pose(body);
  await assert.rejects(physics.switchTo('jolt',()=>{},()=>{throw Error('Storage quota');}),/Storage quota/);
  assert.equal(physics.active,'cannon'); assert.equal(physics.busy,false); assert.deepEqual(pose(body),state);
  await physics.switchTo('jolt');
  assert.equal(physics.active,'jolt'); world.step(1/60); await physics.switchTo('cannon');
});
test('a world edit during asynchronous preparation rejects the stale candidate',async()=>{
  const {physics,body} = manager(),switching = physics.switchTo('jolt');
  body.position.x+=1;
  await assert.rejects(switching,/escenario cambió/);
  assert.equal(physics.active,'cannon'); assert.equal(body.position.x,1.1);
});
test('an unsupported live constraint recovers Cannon before advancing the same substep exactly once',async()=>{
  const {physics,world,body,floor,win} = manager();
  await physics.switchTo('jolt');
  const constraint = new C.Constraint(body,floor);
  constraint.update=()=>{};
  const row = new C.Equation(body,floor);
  row.enabled=false; constraint.equations.push(row);
  world.addConstraint(constraint);
  let notices=0;
  win.addEventListener('qbits-physics-recovery',()=>{notices++;});
  const before=world.stepnumber;
  world.step(1/60);
  assert.equal(physics.active,'cannon'); assert.equal(notices,1);
  assert.equal(world.constraints[0],constraint); assert.equal(world.stepnumber,before+1);
  assert.equal(world.bodies.length,2); assert(Number.isFinite(body.position.y));
});

test('preStep, subsystem and body callbacks run once when a native step recovers',async()=>{
  const {physics,world,body,win} = manager();
  let pre=0, post=0, system=0, firstBody=0, secondBody=0, notices=0;
  world.addEventListener('preStep',()=>{ pre++; });
  world.addEventListener('postStep',()=>{ post++; });
  win.addEventListener('qbits-physics-recovery',()=>{ notices++; });
  const controller=Object.freeze({update(){ system++; }});
  world.subsystems.push(controller);
  body.preStep=()=>{ firstBody++; body.force.x+=1; };
  const second=new C.Body({mass:1,shape:new C.Sphere(.05)});
  second.position.set(2,2,0);
  world.addBody(second);
  let fail=true;
  second.preStep=()=>{
    secondBody++;
    if(fail){fail=false;throw Error('controller interrupted before publication');}
  };
  const dispatch=world.dispatchEvent, before=world.stepnumber;
  for (const [i,engine] of ['jolt','cannon','jolt','cannon'].entries()){
    await physics.switchTo(engine);
    world.step(1/60);
    assert.equal(physics.active,i===0?'cannon':engine);
    const calls=i+1;
    assert.deepEqual([pre,post,system,firstBody,secondBody],[calls,calls,calls,calls,calls]);
    assert.equal(world.stepnumber,before+calls);
    assert.equal(world.subsystems[0],controller);
    assert.equal(world.dispatchEvent,dispatch);
    assert.equal(notices,1);
  }
});

test('a throwing collision listener keeps the published step, consumes force and resumes on Cannon',async()=>{
  const {physics,world,body} = manager();
  body.position.set(0,.044,0); body.velocity.set(0,-.1,0);
  await physics.switchTo('jolt');
  let impacts=0, post=0;
  function throwOnce(){ impacts++; throw Error('collision observer interrupted'); }
  body.addEventListener('collide',throwOnce);
  world.addEventListener('postStep',()=>{ post++; });
  const before=world.stepnumber;
  body.force.set(1,.2,0);
  world.step(1/60);
  assert.equal(physics.active,'cannon');
  assert.equal(impacts,1);
  assert.equal(post,1);
  assert.equal(world.stepnumber,before+1);
  assert.equal(body.force.norm2(),0);
  body.removeEventListener('collide',throwOnce);
  world.step(1/60);
  assert.equal(post,2);
  assert.equal(world.stepnumber,before+2);
  assert(Number.isFinite(body.position.y));
});

const contactFailure='a throwing native material callback releases the solver and allows another Jolt world';
test(contactFailure,async()=>{
  // A JS exception unwinding WASM can leave a native body locked forever.
  // Bound that failure in an independent process, including adapter disposal.
  if (process.env.QBITS_CONTACT_FAILURE_CHILD !== '1') {
    const result=spawnSync(process.execPath,['--test-name-pattern='+contactFailure,fileURLToPath(import.meta.url)],{
      env:{...process.env,QBITS_CONTACT_FAILURE_CHILD:'1',NODE_TEST_CONTEXT:''},
      timeout:10000,killSignal:'SIGKILL',encoding:'utf8'
    });
    assert.ifError(result.error);
    assert.equal(result.status,0,result.stderr+result.stdout);
    return;
  }
  let fail=true, calls=0, recoveries=0;
  const {physics,world,body,win}=manager({contactPolicy(){
    calls++;
    if(fail)throw Error('material callback failed');
  }});
  body.position.set(0,.044,0); body.velocity.set(0,-.1,0);
  win.addEventListener('qbits-physics-recovery',()=>{ recoveries++; });
  await physics.switchTo('jolt');
  const before=world.stepnumber;
  world.step(1/60);
  assert.equal(physics.active,'cannon');
  assert.equal(world.stepnumber,before+1);
  assert.equal(calls,1);
  assert.equal(recoveries,1);
  fail=false;
  body.position.set(0,.044,0); body.velocity.set(0,-.1,0);
  await physics.switchTo('jolt');
  world.step(1/60);
  assert.equal(physics.active,'jolt');
  assert(calls>1);
  assert.equal(world.stepnumber,before+2);
  await physics.switchTo('cannon');
});
