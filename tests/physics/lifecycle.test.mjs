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
