const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const createGame=require('./game-harness.cjs'),fixtures=require('./cpu-audit-fixtures.cjs');
function lab(hz,reference=false){
  const src=fs.readFileSync(path.join(__dirname,'../assets/js/game.js'),'utf8'),at=src.lastIndexOf('})();');
  const hook=(reference?'beginIdleMoodBatch=()=>{};':'')+'window.awakeIndex=awakeGroups;window.flushes=0;const normalFlush=flushIdleMoods;flushIdleMoods=function(){if(idleMoodBatch?.steps.length)window.flushes++;normalFlush();};';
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
