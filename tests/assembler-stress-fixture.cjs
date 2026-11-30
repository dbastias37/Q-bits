// Shared by the Node/Cannon benchmark and Chromium; no game code is patched.
function assemblerStressFixture(t, doc, dispatch) {
  const check = (ok, message) => { if (!ok) throw Error(message); };
  const positions = [[-2,-2],[0,-2],[2,-2],[-2,0],[0,0],[2,0]];
  let stationIds = [];

  function setup() {
    t.clearNarrativeScene();
    Object.assign(t.story, {ready:true, started:true, scene:'lab', mode:'playing', phase:'idle'});
    t.settings.maxCarry = 256;
    const template = t.assemblerBlueprintTemplate();
    for (const [x,z] of positions) {
      check(t.spawnSavedMechanism(template, t.V(x,0,z)), 'Stock Acoplador could not be placed');
    }
    stationIds = t.assemblerStations().map(s => s.C.baseId);
    check(stationIds.length === 6, 'Expected six stock stations with all three lanes');
    const stationPieces = t.scenePartCount();
    const floorCubes = 2000 - stationPieces;
    for (let i=0; i<floorCubes; i++) {
      t.addQubit([-2.5 + (i%42)*.12, .045, -4.7 + Math.floor(i/42)*.12]);
    }
    for (const g of t.groups) g.body.sleep();
    t.setMultiSelection([]);
    t.setSelected(null);
    t.position.splice(0,3,0,1.7,4);
    t.setLook({camera:[0,1.7,4], yaw:0, pitch:-.32});
    check(t.scenePartCount() === 2000, 'Scene capacity');
    return {stations:stationIds.length, stationPieces, floorCubes};
  }

  function material() {
    const parts = t.groups.flatMap(g => g.parts);
    for (const job of t.disassemblyJobs) parts.push(...job.parts.slice(job.cursor));
    return parts.map(p=>[p.id,p.shape,p.weight,p.mood.name,p.mood.energy]).sort((a,b)=>a[0]-b[0]);
  }

  function activity() {
    const dynamic = t.world.bodies.filter(b => b.type === 1);
    return {pieces:t.scenePartCount(), groups:t.groups.length, physicalBodies:t.world.bodies.length,
      awake:dynamic.filter(b => b.sleepState !== 2).length,
      sleeping:dynamic.filter(b => b.sleepState === 2).length, contacts:t.world.contacts.length,
      constraints:t.world.constraints.length, conveyors:t.conveyors.length};
  }

  function release(mode='instant') {
    check(doc.pointerLockElement === t.canvas, 'Live dismantling requires pointer lock');
    const initialMaterial = JSON.stringify(material());
    const actionMs = [], grabMs = [], totalStart = performance.now();
    for (const [index,id] of stationIds.entries()) {
      const hit = t.rotorPart(id);
      // Reproduce a mechanism held overhead at release, with the 476 other
      // loose cubes at rest. No simulated time passes between the six drops.
      for (const g of t.rotorConnectedGroups([hit.g])) {
        g.body.position.y += .42;
        g.body.aabbNeedsUpdate = true;
      }
      const raised = t.rotorPart(id);
      const beforeGrab = performance.now();
      t.setMultiSelection([]);
      t.grabQubit({...raised, point:raised.p.clone(), distance:.8});
      check(t.getHeld(), 'Acoplador could not be held');
      grabMs.push(performance.now()-beforeGrab);
      t.getHeld().age = .4;
      dispatch('keydown', {code:'ShiftLeft', repeat:false});
      for (let j=0; j<5; j++) {
        const event = {movementX:j%2 ? -50 : 50, movementY:0, timeStamp:1000+index*1000+j*70};
        const before = performance.now();
        dispatch('mousemove', event);
        if (j===4) actionMs.push(performance.now()-before);
      }
      dispatch('keyup', {code:'ShiftLeft'});
      if (mode==='staged') {
        check(t.getHeld()===null && t.disassemblyJobs.length===index+1, 'Shake did not queue station');
      } else {
        check(t.getHeld()?.g.parts.length === 1 && t.getHeld().part.id === id, 'Shake did not release station');
        t.releaseQubit();
      }
    }
    const sixActionsMs = performance.now()-totalStart;
    check(t.scenePartCount()===2000, 'Lost bank inventory');
    if (mode==='staged') check(t.pendingDisassemblyCount()===1524, 'Expected six complete queued stations');
    else check(t.groups.length===2000 && t.groups.every(g=>g.parts.length===1), 'Expected 2000 independent physical pieces');
    check(t.conveyors.length === 0 && t.rotors.length === 0 && t.world.constraints.length === 0, 'Leaked machine constraints or conveyors');
    check(JSON.stringify(material()) === initialMaterial, 'Lost identity, mass, shape, name or energy during dismantling');
    return {actionMs, grabMs, sixActionsMs};
  }

  // Controlled idle measurement: physically supported, separated, with zero
  // momentum. This isolates steady state from the duration of natural settling.
  function placeAtRest() {
    const spacing = .16;
    check(t.groups.length===2000, 'Rest measurement requires all loose pieces');
    for (const [i,g] of t.groups.entries()) {
      const b=g.body;
      b.quaternion.set(0,0,0,1);
      b.position.set(-4+(i%50)*spacing, t.unitGroundHeight(g.parts[0].shape), -4+Math.floor(i/50)*spacing);
      b.velocity.setZero();
      b.angularVelocity.setZero();
      b.aabbNeedsUpdate = true;
      b.sleep();
    }
  }
  return {setup, release, material, activity, placeAtRest};
}
module.exports = assemblerStressFixture;
