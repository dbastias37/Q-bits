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
  let hooks, adapter;
  const data = new Map();
  const storage = options.storage || {
    getItem: key => data.get(key) ?? null,
    setItem: (key,value) => data.set(key,String(value)),
    removeItem: key => data.delete(key)
  };
  const game = createGame({ ...options, storage, physics: {
    ...options.physics,
    get active() { return adapter ? 'jolt' : (options.physics?.active || 'cannon'); },
    attach(world, callbacks) {
      options.physics?.attach?.(world,callbacks);
      hooks = callbacks;
    }
  } });
  assert(hooks, 'game registered its material and motor callbacks');
  const world = game.t.world;
  function dispose() {
    adapter?.dispose();
    adapter = null;
    live.delete(dispose);
  }
  function selectJolt() {
    if (adapter) return;
    adapter = createJoltAdapterWithRuntime(runtime, world, game.sandbox.CANNON, hooks);
    live.add(dispose);
    adapter.prepare();
    // Settings read the saved selection when opening, just as they do after
    // a successful browser switch. Only commit after the native world exists.
    const preferences = game.sandbox.QBitsPreferences.transaction(game.sandbox.localStorage);
    preferences.draft.physicsEngine = 'jolt';
    preferences.save();
  }
  // UI fixtures start in the original engine. Boot completes the test's
  // engine selection before benchmark sessions take their initial snapshot.
  // Logic fixtures that bypass boot select it on their first physical step.
  const prepareGame = game.api.prepare;
  game.api.prepare = async function(...args) {
    await prepareGame.apply(this,args);
    selectJolt();
  };
  world.internalStep = dt => {
    selectJolt();
    adapter.step(dt);
  };
  return game;
}

Object.assign(createJoltGame, createGame);
require.cache[file].exports = createJoltGame;
function release() { for (const dispose of live) dispose(); }
afterEach(release);
after(release);
