import assert from 'node:assert/strict';
import test from 'node:test';
import {openLab} from './engine-fixture.mjs';
import {loadJolt} from '../../assets/vendor/jolt/runtime.mjs';
import {createJoltAdapterWithRuntime} from '../../assets/js/physics/jolt-adapter.mjs';

test('50 world lifecycles return the native free heap to its warmed size',async()=>{
  const runtime=await loadJolt(), game=openLab();
  const {world}=game.t;
  let freeAfterWarmup;
  for (let cycle=0;cycle<50;cycle++) {
    const cube=game.t.addQubit([0,.046,0]);
    const adapter=createJoltAdapterWithRuntime(runtime,world,game.sandbox.CANNON,game.physicsHooks);
    try {
      adapter.prepare();
      for (let step=0;step<12;step++) adapter.step(1/120);
      game.t.removeGroup(cube);
      adapter.step(1/120);
    } finally { adapter.dispose(); }
    const free=runtime.J.JoltInterface.prototype.sGetFreeMemory();
    if (cycle===1) freeAfterWarmup=free;
    if (cycle>1) assert.equal(free,freeAfterWarmup,'free WASM heap after cycle '+cycle);
  }
});

test('destroying a world with an active motor step listener releases its handler and native memory',async()=>{
  const runtime=await loadJolt(),J=runtime.J;
  const count=type=>Object.keys(J.getCache(type)).length;
  const initial=count(J.PhysicsStepListenerJS);
  let warmFree, warmContexts;
  for(let cycle=0;cycle<24;cycle++){
    const {t,sandbox,physicsHooks}=openLab(),{world}=t;
    sandbox.document.querySelector('#panel').hidden=true;
    t.settings.gravity=0;world.gravity.set(0,0,0);
    const rotor=t.spawnRotor(t.V(3,1,0),{mount:'fixed'});
    assert(t.spawnSavedMechanism(t.robotArmBlueprintTemplate(),t.V(0,2,0)));
    const group=t.rotorPart(t.robotArms[0].gripperId).g;
    assert(t.configureRotor(rotor,{enabled:true}));
    const adapter=createJoltAdapterWithRuntime(runtime,world,sandbox.CANNON,physicsHooks);
    const original=world.internalStep;
    world.internalStep=dt=>adapter.step(dt);
    try {
      adapter.prepare();
      t.grabQubit({g:group,part:group.parts[0],point:group.body.position.clone(),distance:1});
      const hand=t.getHeld();assert(hand);
      t.keys.add('ShiftLeft');
      const turn=t.Q();turn.setFromAxisAngle(t.V(0,1,0),-.3);hand.rotation=turn.mult(hand.initialRotation);
      for(let tick=0;tick<3;tick++)t.stepPhysics(1/60);
      assert.equal(count(J.PhysicsStepListenerJS),initial+1);
      if(cycle%2){
        t.keys.clear();t.releaseQubit();t.stepPhysics(1/60);
        assert.equal(count(J.PhysicsStepListenerJS),initial);
      }
    } finally {
      world.internalStep=original;adapter.dispose();
    }
    const free=J.JoltInterface.prototype.sGetFreeMemory();
    assert.equal(count(J.PhysicsStepListenerJS),initial);
    if(cycle===1){warmFree=free;warmContexts=count(J.PhysicsStepListenerContext);}
    if(cycle>1){
      assert.equal(free,warmFree);
      assert.equal(count(J.PhysicsStepListenerContext),warmContexts);
    }
  }
});
