const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const createGame=require('./game-harness.cjs'),fixtures=require('./cpu-audit-fixtures.cjs');
function lab(hz,reference=false){
  const src=fs.readFileSync(path.join(__dirname,'../assets/js/game.js'),'utf8'),at=src.lastIndexOf('})();');
  const hook=(reference?'beginIdleMoodBatch=()=>{};':'')+'window.awakeIndex=awakeGroups;window.flushes=0;const normalFlush=flushIdleMoods;flushIdleMoods=function(keep){if(idleMoodBatch?.steps?.length)window.flushes++;if(keep)window.kept=(window.kept||0)+1;normalFlush(keep);};';
  const game=createGame({graphics:false,gameSource:src.slice(0,at)+hook+src.slice(at)}),{t,sandbox}=game;
  t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
  sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;t.applyPreferences({physicsHz:hz});
  return game;
}
function check({t,sandbox}){
  const real=t.groups.filter(g=>!g.virtualConveyor && g.body.sleepState!==2);
  assert.equal(sandbox.awakeIndex.size,real.length);
  assert(real.every(g=>sandbox.awakeIndex.has(g)));
}
test('sleep timer, direct sleep, impact, hand, motor, removal and scene reset update active membership',()=>{
  const game=lab(120),{t}=game,g=t.addQubit([0,.045,0]);
  check(game);for(let i=0;i<180;i++)t.stepPhysics(1/120);assert.equal(g.body.sleepState,2);check(game);
  const other=t.addQubit([0,.35,0]);other.body.velocity.y=-2;
  let woke=false;for(let i=0;i<60;i++){t.stepPhysics(1/120);check(game);woke||=g.body.sleepState!==2;}assert(woke);
  g.body.sleep();check(game);t.grabQubit({g,part:g.parts[0],point:g.body.position.clone(),distance:.6});assert(t.getHeld());check(game);t.releaseQubit();
  const r=t.spawnRotor(t.V(2,.1,0));for(const member of t.rotorGroups(r))member.body.sleep();check(game);
  assert(t.configureRotor(r,{enabled:true}));t.stepPhysics(1/120);check(game);assert(t.rotorGroups(r).some(member=>member.body.sleepState!==2));
  t.removeGroup(g);g.body.wakeUp();check(game);t.clearNarrativeScene();check(game);
});
for(const hz of [60,120,240])test('sleeping clocks match individual steps before rendering, at mood transitions and on wake at '+hz+' Hz',()=>{
  const games=[lab(hz),lab(hz,true)];
  for(const {t} of games)for(let i=0;i<3;i++)t.addQubit([i*.3,.045,0]).body.sleep();
  const same=()=>assert.equal(fixtures(games[0].t).state(),fixtures(games[1].t).state());
  function advance(frames){for(let i=0;i<frames;i++)for(const {t} of games)t.advanceSimulation(1/60);same();}
  advance(17);assert(games[0].sandbox.flushes>0);
  for(const {t} of games){const m=t.groups[0].parts[0].mood;m.energy=1;m.fullTime=5.98;}
  advance(5);assert.equal(games[0].t.groups[0].parts[0].mood.state,'excited');
  for(const {t} of games){const g=t.groups[1];g.parts[0].mood.idle=100;g.body.wakeUp();}
  advance(10);assert.equal(games[0].t.groups[1].parts[0].mood.state,'restless');
});
test('a running wheel and an impacting free cube share the lab with sleeping timers',()=>{
  const games=[lab(240),lab(240,true)];
  for(const {t} of games){
    const rotor=t.spawnRotor(t.V(-2,.25,0),{mount:'wheel'});assert(t.configureRotor(rotor,{enabled:true}));
    for(let i=0;i<16;i++)t.addQubit([.3*i,.045,0]).body.sleep();
    t.addQubit([0,.4,0]).body.velocity.y=-2;
  }
  let woke=false;
  for(let i=0;i<60;i++){
    for(const game of games){game.t.advanceSimulation(1/60);check(game);}
    woke||=games[0].t.groups[2].body.sleepState!==2;
    if(i%8===0)assert.equal(fixtures(games[0].t).state(),fixtures(games[1].t).state());
  }
  assert(woke);assert(games[0].sandbox.flushes>0);
  assert.equal(fixtures(games[0].t).state(),fixtures(games[1].t).state());
});
test('a laser pair starting between substeps copies the full charge and idle clock into every child',()=>{
  const games=[lab(240),lab(240,true)];
  for(const {t} of games){
    // Place the next automatic head scan in the third substep of this frame.
    t.tickCutters(1/240);t.tickCutters(.19);
    const first=t.addQubit([0,.048,0]),second=t.addQubit([.5,.048,0]);
    for(const g of [first,second]){assert(t.adaptCutter({g,part:g.parts[0]}));g.parts[0].mood.energy=1;}
    second.parts[0].mood.cutter.face=t.unitProfile('cube').faceNormals.findIndex(n=>n.x<-.9);
    const heads=[...t.worldParts(first),...t.worldParts(second)];t.removeGroup(first);t.removeGroup(second);
    t.makeGroup(heads,t.Q(),t.V(),t.V()).body.sleep();t.addQubit([.25,.048,0]).body.sleep();
    t.advanceSimulation(1/60);
    assert.equal(t.groups.filter(g=>g.parts[0].shape==='pyramid').length,6);
  }
  assert.equal(fixtures(games[0].t).state(),fixtures(games[1].t).state());
});

test('sleeping fragments keep exact clocks beside a family and a pending dismantle',()=>{
  const games=[lab(240),lab(240,true)];
  for(const {t} of games){
    const family=t.groupIntoFamilies([t.addQubit([-3,.05,0])]);
    assert.equal(family.length,1);
    const compound=t.makeGroup([0,1,2].map(i=>({
      id:t.allocateUnitId(),shape:'cube',weight:1,p:t.V(-1+i*.09,.5,-1),q:t.Q()
    })));
    assert(t.beginStagedDisassembly([compound]));
    for(const [i,shape] of ['pyramid','tetra','coupler'].entries()){
      const g=t.makeGroup([{id:t.allocateUnitId(),shape,weight:1,p:t.V(i*.4,.05,0),q:t.Q()}]);
      g.body.sleep();
    }
  }
  for(let i=0;i<12;i++)for(const {t} of games)t.advanceSimulation(1/60);
  assert(games[0].sandbox.flushes>0);
  assert.equal(fixtures(games[0].t).state(),fixtures(games[1].t).state());
});

test('Cannon damps awake and sleeping velocities with each body’s current coefficients and step',()=>{
  const C=require('../assets/js/cannon.min.js'),world=new C.World();
  const bodies=[.1,.1,0,.75,1].map((damping,i)=>{
    const body=new C.Body({mass:1});
    body.position.set(i*4,0,0);
    body.addShape(new C.Sphere(.1));
    body.linearDamping=damping;
    body.angularDamping=i%2?.24:.1;
    world.addBody(body);
    return body;
  });
  bodies[1].sleep();
  for(const dt of [1/240,1/120,1/60]){
    const expected=bodies.map((b,i)=>{
      b.velocity.set(1,-2,.5);b.angularVelocity.set(-.25,.375,2);
      if(dt===1/120&&i===1)b.linearDamping=.975;
      const linear=b.velocity.scale(Math.pow(1-b.linearDamping,dt));
      const angular=b.angularVelocity.scale(Math.pow(1-b.angularDamping,dt));
      if(b.sleepState!==C.Body.SLEEPING){
        // Native integration also adds zero force/torque, resolving signed zero.
        linear.vadd(new C.Vec3(),linear);angular.vadd(new C.Vec3(),angular);
      }
      return [linear,angular];
    });
    world.step(dt);
    bodies.forEach((b,i)=>{
      assert.deepEqual(b.velocity,expected[i][0]);assert.deepEqual(b.angularVelocity,expected[i][1]);
    });
    assert.equal(bodies[1].sleepState,C.Body.SLEEPING);
  }
});
test('dense sleeping batches preserve mixed charges, mood transitions, and edits between frames',()=>{
 const games=[lab(240),lab(240,true)];
 for(const {t} of games){
  for(let i=0;i<160;i++){
   const g=t.addQubit([(i%16)*.2,.045,Math.floor(i/16)*.2]);g.body.sleep();
   const m=g.parts[0].mood;
   m.energy=i%5===3?.93:1;m.fullTime=i%7===0?5.99:1;
   if(i%13===0){m.state='restless';m.restLeft=.04;}
  }
  for(const b of t.world.bodies){b.computeAABB();b.sleep();}
 }
 const compare=()=>assert.equal(fixtures(games[0].t).state(),fixtures(games[1].t).state());
 for(let i=0;i<12;i++){for(const {t} of games)t.advanceSimulation(1/30);compare();}
 assert(games[0].sandbox.kept>0,'a real slow logic tick retained a certified resting cohort');
 for(const {t} of games){
  const b=t.groups[47].body;b.wakeUp();b.velocity.x=.8;
  t.groups[12].parts[0].mood.energy=.53;
 }
 for(let i=0;i<6;i++){for(const {t} of games)t.advanceSimulation(1/60);compare();}
});
