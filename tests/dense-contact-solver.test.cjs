const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const createGame=require('./game-harness.cjs');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/game.js'),'utf8');
const {sandbox:{CANNON:C,installDense},sandbox}=createGame({graphics:false,gameSource:source.replace(
 'installDenseContactSolver(world.solver);','window.installDense=installDenseContactSolver;installDenseContactSolver(world.solver);')});

function scene(optimized,observeImpulse=false){
 const world=new C.World();world.gravity.set(0,-9.8,0);world.allowSleep=true;
 world.solver.iterations=24;world.solver.tolerance=1e-8;
 const floor=new C.Body({mass:0});floor.addShape(new C.Plane());floor.quaternion.setFromEuler(-Math.PI/2,0,0);world.addBody(floor);
 let maxRows=0,callbackCount=0,iteration=0;
 let largeNativeCalls=0;
 if(optimized){
  const native=world.solver.solve;
  world.solver.solve=function(dt,w){
   if(this.equations.length>=128)largeNativeCalls++;
   return native.call(this,dt,w);
  };
  installDense(world.solver);
 }
 const solve=world.solver.solve;
 world.solver.solve=function(dt,w){
  maxRows=Math.max(maxRows,this.equations.length);
  if(observeImpulse&&this.equations.length>=128){
   const eq=this.equations[0],apply=eq.addToWlambda;
   eq.addToWlambda=function(d){callbackCount++;return apply.call(this,d);};
   try{return iteration=solve.call(this,dt,w);}finally{delete eq.addToWlambda;}
  }
  return iteration=solve.call(this,dt,w);
 };
 for(let i=0;i<36;i++){
  const b=new C.Body({mass:.7+i%5*.35});
  b.addShape(new C.Box(new C.Vec3(.045,.04,.048)));b.position.set((i%6)*.088,.037+Math.floor(i/18)*.077,(Math.floor(i/6)%3)*.092);
  b.quaternion.setFromEuler(.015*(i%3),.02*(i%7),-.004*i);b.velocity.set(.003*i,0,-.06);
  b.angularVelocity.set(.25,-.12,.02*i);
  if(i===2)b.sleep();world.addBody(b);
 }
 return {world,largeNativeCalls:()=>largeNativeCalls,meta:()=>[maxRows,callbackCount,iteration]};
}
function snapshot(run){
 const {world}=run;
 return [
  run.meta()[2],
  world.bodies.map(b=>[...b.position.toArray(),...b.quaternion.toArray(),...b.velocity.toArray(),...b.angularVelocity.toArray(),...b.vlambda.toArray(),...b.wlambda.toArray(),b.sleepState]),
  world.contacts.map(c=>[c.bi.index,c.bj.index,...c.ni.toArray(),...c.ri.toArray(),...c.rj.toArray()]),
 ];
}
const compiled=sandbox.QBitsContactModule;
for(const wasm of [false,true])for(const observeImpulse of [false,true])test((wasm?'Wasm: ':'JS: ')+(observeImpulse?'a custom per-iteration impulse callback observes every impulse in a dense pile':'dense contact and friction sweeps match native Cannon at every step, including lambdas'),()=>{
 sandbox.QBitsContactModule=wasm?compiled:null;
 const original=scene(false,observeImpulse),optimized=scene(true,observeImpulse);
 for(let i=0;i<14;i++){
  original.world.step(1/120);optimized.world.step(1/120);
  assert.deepEqual(snapshot(optimized),snapshot(original));
 }
 assert(original.meta()[0]>=128);assert.deepEqual(original.meta(),optimized.meta());
 if(observeImpulse){assert(optimized.meta()[1]>0);assert(optimized.largeNativeCalls()>0);}
 else assert.equal(optimized.largeNativeCalls(),0);
});
