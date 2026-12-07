// Reuse the unmodified mechanical integration tests against the official WASM.
// node --import ./tests/physics/preload-jolt.mjs --test tests/conveyor-runtime.test.cjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { afterEach, after } from 'node:test';
import { createJoltAdapterWithRuntime } from '../../assets/js/physics/jolt-adapter.mjs';
import { loadJolt } from '../../assets/vendor/jolt/runtime.mjs';

const require = createRequire(import.meta.url);
const file = require.resolve('../game-harness.cjs');
const createGame = require(file);
const runtime = await loadJolt();
const live = new Set();

function createJoltGame(options = {}) {
  let hooks;
  const game = createGame({ ...options, physics: { attach(world, callbacks) {
    options.physics?.attach?.(world,callbacks);
    hooks = callbacks;
  } } });
  assert(hooks, 'game registered its material and motor callbacks');
  const world = game.t.world;
  let adapter;
  function dispose() {
    adapter?.dispose();
    adapter = null;
    live.delete(dispose);
  }
  world.internalStep = dt => {
    if (!adapter) {
      adapter = createJoltAdapterWithRuntime(runtime, world, game.sandbox.CANNON, hooks);
      live.add(dispose);
      adapter.prepare();
    }
    adapter.step(dt);
  };
  return game;
}

Object.assign(createJoltGame, createGame);
require.cache[file].exports = createJoltGame;
function release() { for (const dispose of live) dispose(); }
afterEach(release);
after(release);
