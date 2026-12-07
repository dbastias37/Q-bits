import assert from 'node:assert/strict';
import createGame from '../game-harness.cjs';

export function openLab() {
  let hooks;
  const game = createGame({ graphics: false, physics: { attach(_world, callbacks) { hooks = callbacks; } } });
  assert(hooks, 'Q-bits registered its production physics callbacks');
  game.physicsHooks = hooks;
  game.t.clearNarrativeScene();
  Object.assign(game.t.story, { ready: true, started: true, scene: 'lab', mode: 'playing', phase: 'idle' });
  game.sandbox.document.body.dataset.booting = 'false';
  game.sandbox.document.pointerLockElement = game.t.canvas;
  game.t.applyPreferences({ physicsHz: 60 });
  assert.equal(game.t.getPhysicsStep(), 1 / 60);
  return game;
}

export async function useEngine(game, name) {
  if (name === 'cannon') return { dispose() {}, metrics: () => ({}) };
  assert.equal(name, 'jolt');
  const { createJoltAdapter } = await import('../../assets/js/physics/jolt-adapter.mjs');
  const world = game.t.world;
  const oldStep = world.internalStep;
  const adapter = await createJoltAdapter(world, game.sandbox.CANNON, game.physicsHooks);
  try {
    adapter.prepare();
  } catch (error) {
    adapter.dispose();
    throw error;
  }
  world.internalStep = dt => adapter.step(dt);
  return { metrics: adapter.metrics, dispose() { world.internalStep = oldStep; adapter.dispose(); } };
}
