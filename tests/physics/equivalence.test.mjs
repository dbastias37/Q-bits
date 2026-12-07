// Node runs the shipped game and actual solvers. DOM, audio and GPU are stubbed.
// QBITS_TEST_ENGINE=cannon node --test tests/physics/equivalence.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fixtures from '../cpu-audit-fixtures.cjs';
import { openLab, useEngine } from './engine-fixture.mjs';

const engines = process.env.QBITS_TEST_ENGINE ? [process.env.QBITS_TEST_ENGINE] : ['cannon', 'jolt'];
const dt = 1 / 60;
function steps(t, count, after) {
  for (let i = 0; i < count; i++) {
    t.stepSimulation(dt);
    if (after?.(i)) break;
  }
}

async function run(name, fixture, observe) {
  const game = openLab();
  const engine = await useEngine(game, name);
  try { return fixture(game, observe); } catch (error) {
    error.message = `${name}: ${error.message}`;
    throw error;
  } finally { engine.dispose(); }
}

test('a fast cube passing beside a parked Jolt hinge leaves the whole joint asleep', async () => {
  const game = openLab(), {t} = game;
  const engine = await useEngine(game,'jolt');
  try {
    const rotor=t.spawnRotor(t.V(0,0,0)), members=t.rotorGroups(rotor);
    steps(t,180);
    assert(members.every(g=>g.body.sleepState===2));
    // The ten-millimetre side gap is smaller than one tick of travel.
    const cube=t.addQubit([-.28,.22,.1]);
    cube.body.velocity.set(2,0,0);
    cube.body.wakeUp();
    steps(t,24,()=>{assert(members.every(g=>g.body.sleepState===2));});
  } finally { engine.dispose(); }
});

function fall({ t }) {
  const cube = t.addQubit([0, 2, 0]);
  cube.body.velocity.x = .2;
  const id = cube.parts[0].id, mass = cube.body.mass, trace = [];
  let contact = false;
  steps(t, 180, frame => {
    if (frame < 24) trace.push({ p: cube.body.position.toArray(), v: cube.body.velocity.toArray() });
    contact ||= t.world.contacts.some(c => c.bi === cube.body || c.bj === cube.body);
  });
  assert(contact, 'a floor impact is visible to the game');
  assert.equal(cube.body.mass, mass);
  assert.equal(cube.parts[0].id, id);
  assert(Math.abs(cube.body.position.y - .045) <= .002, `cube center after settling ${cube.body.position.y} m`);
  return { trace, id, mass };
}

function conveyor({ t }, observe) {
  const { c, cargo } = fixtures(t).belt(0, 0, true);
  const base = t.rotorPart(c.baseId);
  const end = base.p.vadd(base.q.vmult(c.path.at(-1)));
  const ids = Array.from(t.groups, g => Array.from(g.parts, p => p.id));
  let arrived = false, ticks = 0;
  const charge = t.externalBatterySummary(base.g).storedJ;
  steps(t, 480, () => {
    ticks++;
    const pos = cargo.body.position;
    arrived = Math.hypot(pos.x - end.x, pos.z - end.z) < .035 && pos.y > end.y;
    return arrived;
  });
  assert(arrived, `cargo ${cargo.body.position} failed to reach ${end}`);
  const joules = charge - t.externalBatterySummary(base.g).storedJ;
  assert(joules > 0);
  observe({ arrivalSeconds: ticks * dt, batteryDebitJ: joules });
  assert.deepEqual(Array.from(t.groups, g => Array.from(g.parts, p => p.id)), ids);
  return { id: cargo.parts[0].id, direction: c.direction, ids };
}

function wrist({ t }, observe) {
  assert(t.spawnSavedMechanism(t.robotArmBlueprintTemplate(), t.V()));
  const arm = t.robotArms[0], tip = t.rotorPart(arm.gripperId);
  t.setSelected({ g: tip.g, part: tip.part });
  t.configureRobotArm(arm, { repeat: false });
  const cargo = t.addQubit([tip.p.x + .09, .046, tip.p.z + .09]);
  t.configureGripper(arm.gripperId, { mode: 'piece', targetId: cargo.parts[0].id });
  const model = t.robotKinematics(arm), pose = arm.poses.place;
  const angles = t.robotArmRotors(arm).map((r, i) => t.robotTargetError(r, pose[i]));
  for (const link of model.chain) angles[link.index] *= link.sign;
  const goal = t.robotKinematicSample(model, angles).point;
  assert(t.startRobotArm(arm));
  let captured = false, ticks = 0;
  steps(t, 3600, () => {
    ticks++;
    captured ||= t.robotGrips.get(arm.gripperId)?.g === cargo;
    return !arm.running;
  });
  assert(captured, arm.status);
  assert.equal(arm.running, false, arm.status);
  assert.equal(arm.cycles, 1, arm.status);
  assert.equal(t.robotGrips.size, 0);
  const error = Math.hypot(cargo.body.position.x - goal.x, cargo.body.position.z - goal.z);
  // Existing wrist acceptance radius is half one Q-bit (robot-wrist-sensor.test.cjs).
  assert(error < .045, `release error ${error} m`);
  observe({ cycleSeconds: ticks * dt, releaseErrorM: error });
  return { arm: arm.gripperId, cargo: cargo.parts[0].id, cycles: arm.cycles };
}

function plant({ t, api }, observe) {
  Object.assign(t.story, { started: false, mode: 'menu' });
  assert(api.factory.open());
  const plant = t.getFactoryPlant();
  assert(api.factory.play());
  const receipts = [];
  for (let frame = 0; frame < 140 * 60 && plant.phase === 'running'; frame++) {
    t.advanceSimulation(1 / 60);
    if (plant.tray.done > receipts.length) receipts.push(plant.credits);
  }
  observe({ seconds: plant.clock, credits: plant.credits, receipts, phase: plant.phase });
  assert.equal(plant.phase, 'complete', `factory phase ${plant.phase}, credits ${plant.credits}, trays ${plant.tray.done}`);
  assert.deepEqual(receipts, [2, 4, 18]);
  const ids = [...plant.issued[0], ...plant.issued[1]];
  assert.equal(new Set(ids).size, 6);
  for (const id of ids) assert.equal(!!t.rotorPart(id), false);
  assert.equal(plant.service.returned, 1);
  assert.equal(plant.service.installed, 1);
  return { ids, receipts, returned: plant.service.returned, installed: plant.service.installed };
}

for (const [name, fixture] of Object.entries({ fall, conveyor, wrist, plant })) {
  test(`60 Hz ${name} (${engines.join(' and ')})`, async context => {
    const outcomes = [];
    for (const engine of engines) outcomes.push(await run(engine, fixture, values => context.diagnostic(JSON.stringify({ engine, ...values }))));
    if (outcomes.length < 2) return;
    const [reference, candidate] = outcomes;
    if (name !== 'fall') { assert.deepEqual(candidate, reference); return; }
    assert.equal(candidate.id, reference.id);
    assert.equal(candidate.mass, reference.mass);
    // Free-flight samples precede first impact. A millimetre is ~1% cube width.
    // 1 cm/s amounts to 1 mm of drift in 100 ms, well below the 9 cm grid.
    for (const [i, sample] of reference.trace.entries()) {
      for (const [field, tolerance] of [['p', .001], ['v', .01]]) {
        const error = Math.hypot(...sample[field].map((n, axis) => n - candidate.trace[i][field][axis]));
        assert(error <= tolerance, `tick ${i + 1}, ${field} error ${error} > ${tolerance}`);
      }
    }
  });
}
