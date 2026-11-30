// Test-only entry to the shipping world. These functions are also injected by
// the Chromium runner into its own response; the shipped page has no hooks.
const auditFixtures = require('../../tests/cpu-audit-fixtures.cjs');
const {wheeledCar} = require('../../tests/trajectory-fixtures.cjs');
const createGame = require('../../tests/game-harness.cjs');

function buildOriginal(t, id, hz, auditFixtures, wheeledCar) {
  t.clearNarrativeScene();
  Object.assign(t.story, {ready:true, started:true, scene:'lab', mode:'playing', phase:'idle'});
  t.applyPreferences({physicsHz:hz, music:false, shadows:'off', guideVoice:false, footsteps:false, joinSounds:false});
  if (t.getPhysicsStep() !== 1/hz) throw Error('Paso físico distinto del solicitado');
  if (id === 'sleep') {
    auditFixtures(t).scene('independent', 2000);
    for (const g of t.groups) g.body.sleep();
  } else if (id === 'rotors') {
    auditFixtures(t).scene('many-mechanisms', 500, true);
  } else if (id === 'pile') {
    // Ten by ten footprints, four tiers. The stagger keeps square stacks
    // in contact after impact. Each run releases the same 400 cubes.
    for (let y=0; y<4; y++) for (let z=0; z<10; z++) for (let x=0; x<10; x++) {
      t.addQubit([(x-4.5)*.091 + (y%2)*.003, .24+y*.14, (z-4.5)*.091]);
    }
  } else if (id === 'chassis') {
    const {motors} = wheeledCar(t);
    for (const motor of motors) {
      if (!t.configureRotor(motor, {enabled:true, direction:Math.sign(t.rotorPart(motor.aId).p.z)})) throw Error('Rueda apagada');
    }
  } else throw Error('Escena desconocida: '+id);
  if (t.rotors.length) t.updateRotorMotors(1/hz);
}

function setupOriginal(id, hz) {
  const {t} = createGame({graphics:false});
  buildOriginal(t, id, hz, auditFixtures, wheeledCar);
  return t;
}

function browserHook() {
  // Only the setup functions the shared fixtures use. No save or campaign UI.
  const keys = 'clearNarrativeScene story applyPreferences groups world rotors addQubit makeGroup allocateUnitId V Q spawnRotor configureRotor rotorPart updateRotorMotors connectRotorTips rotorConnectedGroups physicalGroupBounds';
  return 'window.__originalSpike=(id,hz)=>{const t={getPhysicsStep:()=>FIXED_STEP,'+keys.split(' ').join(',')+'};'+
    'const assert=(v)=>{if(!v)throw Error("Chasis incompleto")};'+
    '('+buildOriginal+')(t,id,hz,'+auditFixtures+','+wheeledCar+');return t;};';
}
module.exports = {setupOriginal, browserHook};
