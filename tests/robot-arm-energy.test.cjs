const test = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('./game-harness.cjs');

function bench() {
  const {t} = createGame();
  t.clearNarrativeScene();
  Object.assign(t.story, {ready: true, scene: 'lab', mode: 'playing', phase: 'idle'});
  assert(t.spawnSavedMechanism(t.robotArmBlueprintTemplate(), t.V()));
  return {t, arm: t.robotArms[0]};
}

for (const external of [false, true]) {
  test('waiting with joint brakes preserves ' + (external ? 'external' : 'internal') + ' energy and resumes on pickup', () => {
    const {t, arm} = bench();
    const rotors = t.robotArmRotors(arm);
    const reservoirs = rotors.flatMap(rotor => [t.rotorPart(rotor.aId).part, t.rotorPart(rotor.bId).part]);
    const cell = t.rotorPart(arm.baseId).part;
    if (external) cell.mood.externalBattery = {version: 1, ownerId: cell.id, packId: cell.id, enabled: true};
    const supply = external ? [cell] : reservoirs;
    t.configureRobotArm(arm, {repeat: false});
    assert(t.startRobotArm(arm));
    const dt = t.getPhysicsStep();
    for (let i = 0; i < 2/dt && arm.state !== 'wait'; i++) t.stepPhysics(dt);
    assert.equal(arm.state, 'wait', arm.status);
    const before = supply.map(part => part.mood.energy);
    for (let i = 0; i < 1/dt; i++) t.stepPhysics(dt);
    assert.equal(arm.jointBrakes.size, rotors.length);
    assert.deepEqual(supply.map(part => part.mood.energy), before);
    assert(rotors.every(rotor => rotor.power.inputWatts === 0));
    const hit = t.rotorPart(arm.gripperId);
    t.addQubit([hit.p.x, .046, hit.p.z]);
    for (let i = 0; i < 15/dt && arm.running; i++) t.stepPhysics(dt);
    assert.equal(arm.cycles, 1, arm.status);
    assert(supply.some((part, i) => part.mood.energy < before[i]));
  });
}

test('stalled shoulder bills measured shaft torque and keeps the configured force available', () => {
  const {t, arm} = bench();
  const rotor = t.robotArmRotors(arm)[1];
  const stalled = {...rotor, enabled: true, stalled: true, actualTorque: 6, actualRpm: 0};
  const power = t.rotorPowerState(stalled);
  assert.equal(power.mechanicalWatts, 0);
  assert.equal(power.heatWatts, 20); // 6 N·m output through 3:1 reduction = 2 N·m on the motor.
  assert.equal(power.maxTorque, rotor.maxTorque);
  const atLimit = t.rotorPowerState({...stalled, actualTorque: rotor.maxTorque * 3});
  assert.equal(atLimit.heatWatts, 5 * rotor.maxTorque ** 2);
});
