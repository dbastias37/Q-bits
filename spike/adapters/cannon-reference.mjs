// Only the A/B tools supply this adapter with the actual, already patched game
// world. The spike page and production entry point never load a second engine.
export function cannonReference(t, scene, hz, keepAwake=false) {
  const bodies = t.world.bodies, original = scene.bodies;
  if (keepAwake) for (const b of bodies) if (b.mass>0) {b.allowSleep=false;b.wakeUp();}
  if (bodies.length !== original.length || t.rotors.length !== scene.joints.length) throw Error('Inventario Cannon distinto');
  const components=['x','y','z','w'];
  const matches=(value,array)=>array.every((n,i)=>Math.abs(value[components[i]]-n)<1e-9);
  original.forEach(([,p,q],i)=>{
    if (!matches(bodies[i].position,p) || !matches(bodies[i].quaternion,q)) throw Error('Pose inicial distinta en el cuerpo '+i);
  });
  scene.joints.forEach((s,i)=>{
    const j=t.rotors[i].constraint;
    if (j.bodyA!==bodies[s.a] || j.bodyB!==bodies[s.b] || !matches(j.axisA,s.axisA) || !matches(j.axisB,s.axisB) ||
        !matches(j.pivotA,s.anchorA) || !matches(j.pivotB,s.anchorB)) throw Error('Anclajes distintos en la bisagra '+i);
  });
  const dt = 1/hz;
  return {
    pose(i) {const b=bodies[i]; return {p:b.position, q:b.quaternion};},
    velocity(i) {return bodies[i].velocity;},
    angular(i) {return bodies[i].angularVelocity;},
    sleeping(i) {return bodies[i].sleepState===2;},
    drive(i, speed, torque) {
      const j=t.rotors[i].constraint;
      j.setMotorSpeed(speed);
      j.setMotorMaxForce(torque*dt); // Cannon 0.6.2 caps impulse per step.
      j.bodyA.wakeUp(); j.bodyB.wakeUp();
    },
    reset(i) {
      const b=bodies[i], [,p,q]=original[i];
      b.position.set(...p); b.quaternion.set(...q);
      b.velocity.set(0,0,0); b.angularVelocity.set(0,0,0);
      b.force.set(0,0,0); b.torque.set(0,0,0); b.aabbNeedsUpdate=true; b.wakeUp();
      t.world.broadphase.dirty=true;
    },
    step() {t.world.step(dt);},
    dispose() {}
  };
}
