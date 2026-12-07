(() => {
  'use strict';
  const managerURL = new URL(document.currentScript.src);
  const adapterURL = new URL('jolt-adapter.mjs' + managerURL.search, managerURL).href;
  let world, hooks, original, adapter = null, busy = false, cannonMs = null;
  let transitioning = false;
  function cannonStep(dt) {
    const start = performance.now();
    try { return original.call(world, dt); }
    finally { cannonMs = performance.now() - start; }
  }
  function metrics() {
    if (!world) return {};
    const counts = {bodies:world.bodies.length,activeBodies:0,sleepingBodies:0,constraints:world.constraints.length,contacts:world.contacts.length};
    for (const body of world.bodies) {
      if (body.type === CANNON.Body.STATIC) continue;
      if (body.sleepState === CANNON.Body.SLEEPING) counts.sleepingBodies++;
      else counts.activeBodies++;
    }
    const shared = {engine:adapter ? 'jolt' : 'cannon', heapBytes:performance.memory?.usedJSHeapSize ?? null, ...counts};
    return adapter ? {...shared,...adapter.metrics()} : {...shared,version:'0.6.2',threads:1,stepMs:cannonMs,syncMs:0,wasmBytes:null,initMs:null,bodyCreationMs:null};
  }
  function activateCannon() {
    const previous = adapter;
    world.internalStep = cannonStep;
    adapter = null;
    // Seed the stock collision matrix with the most recent genuine contacts
    // before Cannon rotates it into "previous" on the next substep.
    world.collisionMatrix.reset();
    for (const c of world.contacts) {
      if (c.bi.world === world && c.bj.world === world) world.collisionMatrix.set(c.bi,c.bj,true);
    }
    world.frictionEquations.length = 0;
    world.broadphase.dirty = true;
    try { previous?.dispose(); }
    catch (error) { console.error('Q-bits: error al liberar Jolt después de recuperar Cannon.',error); }
  }
  function joltStep(dt) {
    try { adapter.step(dt); }
    catch (error) {
      const failed = adapter;
      activateCannon();
      if (!failed.published) failed.resumeWithCannon(dt,cannonStep);
      window.dispatchEvent(new CustomEvent('qbits-physics-recovery',{detail:{
        message:'Se recuperó el escenario con Cannon.js. ' + error.message
      }}));
      // Do not replay a partially completed substep or dispatch gameplay events twice.
    }
  }
  function attach(current, callbacks) {
    if (world) throw new Error('El mundo físico ya está registrado.');
    world = current; hooks = callbacks; original = world.internalStep;
    world.internalStep = cannonStep;
  }
  function checkpoint() {
    const bodies = world.bodies.map(b => ({
      b, p:b.position.clone(), q:b.quaternion.clone(), v:b.velocity.clone(), w:b.angularVelocity.clone(),
      type:b.type, sleep:b.sleepState, mass:b.mass
    }));
    return {bodies, constraints:world.constraints.slice(), time:world.time, steps:world.stepnumber};
  }
  const same = (v,w) => v.x === w.x && v.y === w.y && v.z === w.z && v.w === w.w;
  function verify(saved) {
    if (saved.time !== world.time || saved.steps !== world.stepnumber ||
      saved.bodies.length !== world.bodies.length || saved.constraints.length !== world.constraints.length ||
      saved.constraints.some((c,i)=>world.constraints[i] !== c) ||
      saved.bodies.some(({b,p,q,v,w,type,sleep,mass},i)=> b !== world.bodies[i] || !same(p,b.position) ||
        !same(q,b.quaternion) || !same(v,b.velocity) || !same(w,b.angularVelocity) ||
        type !== b.type || sleep !== b.sleepState || mass !== b.mass)) {
      throw new Error('El escenario cambió durante la carga. Se conserva el motor anterior.');
    }
  }
  async function switchTo(name, progress = () => {}, beforeCommit = () => {}) {
    if (!world || transitioning || !['cannon','jolt'].includes(name)) throw new Error('Cambio de motor no disponible.');
    if (name === (adapter ? 'jolt' : 'cannon')) { beforeCommit(); return; }
    busy = transitioning = true;
    let candidate;
    try {
      progress('Guardando estado físico');
      const saved = checkpoint();
      // Yield for the real progress dialog before the potentially large import.
      const yieldFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
      await yieldFrame();
      if (name === 'jolt') {
        progress('Inicializando Jolt Physics');
        const {createJoltAdapter} = await import(adapterURL);
        candidate = await createJoltAdapter(world,CANNON,hooks,progress);
        await candidate.prepareAsync(yieldFrame);
      } else {
        progress('Restaurando Cannon.js');
      }
      progress('Verificando integridad');
      verify(saved);
      beforeCommit();
      if (candidate) {
        world.frictionEquations.length = 0;
        adapter = candidate;
        world.internalStep = joltStep;
        candidate = null;
      } else activateCannon();
    } finally {
      try { candidate?.dispose(); } finally { busy = transitioning = false; }
    }
  }
  window.QBitsPhysics = {attach, switchTo, metrics, get active(){return adapter ? 'jolt' : 'cannon';}, get busy(){return busy;}};
})();
