const test = require('node:test');
const assert = require('node:assert/strict');
const { lab } = require('./flight-mechanism-fixture.cjs');

function step(t, hz, seconds) {
  for (let i = 0; i < Math.round(hz * seconds); i++) t.stepPhysics(1 / hz);
}

function pose(group) {
  const { position, quaternion } = group.body;
  return [...position.toArray(), ...quaternion.toArray()];
}

function atRest(group) {
  assert.equal(group.body.sleepState, 2);
  assert.equal(group.body.velocity.norm2(), 0);
  assert.equal(group.body.angularVelocity.norm2(), 0);
}

for (const hz of [60, 120, 240]) {
  test(`a drone rests through its ground stop and takes off for the next waypoint at ${hz} Hz`, () => {
    const { t } = lab({ graphics: false });
    const drone = t.spawnSavedMechanism(t.propellerBlueprintTemplate(true), t.V());
    const battery = drone.parts.find(t.isExternalBattery);
    battery.mood.energy = 1;
    battery.mood.externalBattery.enabled = true;
    const flight = t.flightForGroup(drone);
    t.configureFlight(flight, { height: .3, route: { loop: false, points: [
      { x: .25, z: 0, height: .3, action: 'land', wait: 5 },
      { x: 0, z: -.3, height: .3, action: 'pass', wait: 0 }
    ] } });
    assert(t.startFlight(flight), flight.status);
    let parkedAt, quietSteps = 0, tookOff = false;
    for (let i = 0; i < 25 * hz && flight.enabled; i++) {
      const phase = flight.trip?.phase;
      const supported = t.world.contacts.some(c => c.enabled !== false &&
        ((c.bi === drone.body && c.ni.y < -.85) || (c.bj === drone.body && c.ni.y > .85)));
      t.stepPhysics(1 / hz);
      if ((phase === 'descend' && flight.trip?.phase === 'ground') || !flight.enabled) {
        assert(supported, 'both landings reach real contact before switching off the propeller');
        assert(t.bounds(drone).min.y < .002);
      }
      if (flight.trip?.phase === 'ground' && flight.trip.remaining < 3) {
        parkedAt ??= pose(drone);
        assert.deepEqual(pose(drone), parkedAt);
        atRest(drone);
        assert.equal(flight.power.spentJoules, 0);
        quietSteps++;
      }
      if (flight.trip?.index === 1 && t.bounds(drone).min.y > .2) tookOff = true;
    }
    assert(quietSteps >= 2.9 * hz);
    assert(tookOff, 'the next waypoint wakes the resting chassis and restores thrust');
    assert.equal(flight.enabled, false, 'the route completes its final landing');
    step(t, hz, 2);
    atRest(drone);
    const impact = t.addQubit([drone.body.position.x - .24, .155, drone.body.position.z], 1, 'cube');
    const before = drone.body.position.clone();
    impact.body.velocity.x = 2.4;
    step(t, hz, .5);
    assert(drone.body.position.distanceTo(before) > .003, 'a real impact moves the unpowered drone');
  });
}

for (const surface of ['floor', 'workshop']) {
  for (const hz of [60, 240]) {
    test(`all four untracked wheels rest on the ${surface} and drive again at ${hz} Hz`, () => {
      const { t } = lab({ graphics: false });
      const where = surface === 'workshop' ? t.setupWorkshop().p : t.V();
      const tilt = t.Q();
      tilt.setFromAxisAngle(t.V(0, 0, 1), .055);
      assert(t.spawnSavedMechanism(t.crawlerChassisRecipe(), where.vadd(t.V(0, .065, 0)), tilt));
      assert.equal(t.crawlerTracks.length, 0);
      const chassis = t.rotorGroups(t.rotors[0])[0];
      const members = t.rotorConnectedGroups([chassis]);
      step(t, hz, 3);
      const parked = members.map(pose);
      for (let i = 0; i < 2 * hz; i++) {
        t.stepPhysics(1 / hz);
        members.forEach(atRest);
        assert.deepEqual(members.map(pose), parked);
      }
      for (const rotor of t.rotors) assert(t.configureRotor(rotor, { enabled: true }));
      const start = chassis.body.position.clone();
      step(t, hz, 1);
      assert(Math.hypot(chassis.body.position.x - start.x, chassis.body.position.z - start.z) > .02);
    });
  }
}
