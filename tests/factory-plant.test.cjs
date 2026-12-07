const test = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('./game-harness.cjs');

function openPlant(hz) {
  const records = new Map([['qbits.campaign.v1', '{"level":1}']]);
  const storage = {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => records.set(key, String(value)),
    removeItem: key => records.delete(key)
  };
  const game = createGame({ graphics: false, storage, seed: 13 });
  if (hz) game.t.applyPreferences({physicsHz:hz});
  Object.assign(game.t.story, { ready: true, mode: 'menu', started: false });
  game.sandbox.document.body.dataset.booting = 'false';
  assert.equal(game.api.factory.open(), true);
  assert.equal(game.t.getFactoryPlant().phase, 'ready');
  return { ...game, f: game.t.getFactoryPlant(), records };
}

function verifyPlantRoute(hz) {
  const { t, api, f, records } = openPlant(hz);
  if (hz) assert.equal(t.getPhysicsStep(), 1/hz);
  const originalSaves = [...records], originalWallet = JSON.stringify(t.getWorkshopProfile());
  const fresh = f.rack.bays[0].group.parts[0].id;
  const tube = new Set(), rail = new Set(), pairs = new Set(), finalBelt = new Set(), service = new Set();
  const receipts = [];
  let overlap = false, paused = false;
  assert.equal(f.tray.done, 0);
  assert.equal(t.advanceSimulation(1/60), 0);
  assert.equal(api.factory.play(), true);
  for (let step = 0; step < 140 * 60 && f.phase === 'running'; step++) {
    if (hz) t.advanceSimulation(1/60);
    else t.stepSimulation(1/60);
    if (step % 3 !== 0) continue;
    for (const ride of f.line.rides) tube.add(ride.id);
    const held = id => t.robotGrips.get(id)?.g;
    const cube = held(f.arm.gripperId), pack = held(f.delivery.grip), cell = held(f.service.gripId);
    if (cube) rail.add(cube.parts[0].id);
    if (cell) service.add(cell.parts[0].id);
    if (pack) {
      for (const part of t.assemblerOriginals(pack)) pairs.add(part.id);
      if (f.issued[0].length > f.tray.done + 1) overlap = true;
    }
    for (const item of t.conveyorContactLoads(f.final)) {
      for (const part of t.assemblerOriginals(item.body.qubitGroup) || []) finalBelt.add(part.id);
    }
    if (f.tray.done > receipts.length) receipts.push(f.credits);
    if (!paused && cube) {
      api.factory.pause();
      const clock = f.clock, pos = cube.body.position.clone();
      for (let i = 0; i < 60; i++) t.advanceSimulation(1/60);
      assert.equal(f.clock, clock);
      assert.equal(cube.body.position.distanceTo(pos), 0);
      assert.equal(api.factory.play(), true);
      paused = true;
    }
  }
  assert.equal(f.phase, 'complete');
  assert.equal(f.delivery.flight.enabled, false);
  assert.equal(tube.size, 3);
  assert.deepEqual(tube, new Set(f.issued[0]));
  assert.deepEqual(rail, tube);
  const all = new Set([...f.issued[0], ...f.issued[1]]);
  assert.equal(all.size, 6);
  assert.deepEqual(pairs, all);
  assert.deepEqual(finalBelt, all);
  assert.deepEqual(receipts, [2, 4, 18]);
  for (const id of all) assert.equal(Boolean(t.rotorPart(id)), false);
  assert(paused && overlap);
  assert.deepEqual(service, new Set([f.usedId, fresh]));
  assert.equal(f.service.returned, 1);
  assert.equal(f.service.installed, 1);
  assert(f.rack.bays.some(b => b.group?.parts[0].id === f.usedId && b.group.parts[0].mood.energy > .10));
  assert.equal(t.rotorPart(fresh).g, t.rotorPart(f.final.baseId).g);
  const remaining=t.rotorPart(fresh).part.mood.energy;
  assert(remaining>0 && remaining<1, 'the installed spare powered the delivery belt');
  assert(t.getFarm().round >= 1);
  assert.equal(t.saveCurrentGame().ok, false);
  api.factory.open();
  assert.equal(t.getFactoryPlant().credits, 0);
  api.factory.leave();
  assert.equal(t.getFactoryPlant(), null);
  assert.equal(t.story.mode, 'menu');
  assert.deepEqual([...records], originalSaves);
  assert.equal(JSON.stringify(t.getWorkshopProfile()), originalWallet);
}
test('the autonomous plant carries all issued IDs through the native machines and settles three HUB receipts', () => verifyPlantRoute());
for (const hz of [60,120,240]) {
  test('the production rail and HUB complete all three receipts at '+hz+' Hz', () => verifyPlantRoute(hz));
}

test('a rack with no charged spare waits for real charge before sending its drone', () => {
  const { t, api, f } = openPlant();
  for (const bay of f.rack.bays) if (bay.group) bay.group.parts[0].mood.energy = .01;
  assert(api.factory.play());
  for (let i = 0; i < 6 * 60; i++) t.stepSimulation(1/60);
  assert.equal(f.service.phase, 'watch');
  assert.equal(f.service.flight.enabled, false);
  assert.match(f.service.status, /Esperando una batería/);
  assert.equal(f.service.installed, 0);
  assert.equal(t.rotorPart(f.usedId).g, t.rotorPart(f.final.baseId).g);
  const saved = t.captureLabRuntime();
  assert.equal(saved.batteryServices[0].base, f.final.baseId);
  t.batteryFlights.clear();
  // Only restore the assignment here. The foreground mechanisms are still live.
  assert(t.restoreLabRuntime({version: 1, batteryServices: saved.batteryServices}).ok);
  assert.equal(t.batteryFlights.get(f.service.gripId).rack, f.rack);
});
