import {loadJolt} from '../../vendor/jolt/runtime.mjs';
import {createShapeStore} from './jolt-shapes.mjs';
import {createConstraints} from './jolt-constraints.mjs?v=20261207-fixed-60';
import {createContacts} from './jolt-contacts.mjs?v=20261207-fixed-60';

function makeInterface(J, workers) {
  const pair = new J.ObjectLayerPairFilterTable(2);
  pair.EnableCollision(0, 1);
  pair.EnableCollision(1, 1);
  const broad = new J.BroadPhaseLayerInterfaceTable(2, 2);
  for (let i = 0; i < 2; i++) {
    const layer = new J.BroadPhaseLayer(i);
    broad.MapObjectToBroadPhaseLayer(i, layer);
    J.destroy(layer);
  }
  const settings = new J.JoltSettings();
  settings.mMaxWorkerThreads = workers;
  settings.mObjectLayerPairFilter = pair;
  settings.mBroadPhaseLayerInterface = broad;
  settings.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(broad, 2, pair, 2);
  try { return new J.JoltInterface(settings); }
  finally { J.destroy(settings); }
}

function setVec(v, src) { v.Set(src.x, src.y, src.z); return v; }
function setQuat(q, src) {
  const n = Math.hypot(src.x, src.y, src.z, src.w);
  if (!(n > 0 && Number.isFinite(n))) throw new Error('Orientación física inválida.');
  q.Set(src.x/n, src.y/n, src.z/n, src.w/n);
  return q;
}
function different(a, b) { return a.x !== b.x || a.y !== b.y || a.z !== b.z; }
function finitePose(b) {
  for (const v of [b.position, b.quaternion, b.velocity, b.angularVelocity]) {
    if (!(Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z))) return false;
  }
  return Number.isFinite(b.quaternion.w);
}

// Both the conveyor editor and the crawler replace compound geometry in place.
function captureShapeLayout(b) {
  const layout = new Float64Array(b.shapes.length*7);
  for (let i=0;i<b.shapes.length;i++) {
    const p=b.shapeOffsets[i], q=b.shapeOrientations[i], at=7*i;
    layout[at]=p.x; layout[at+1]=p.y; layout[at+2]=p.z;
    layout[at+3]=q.x; layout[at+4]=q.y; layout[at+5]=q.z; layout[at+6]=q.w;
  }
  return layout;
}
function geometryChanged(b,r,C) {
  if (r.type !== b.type || (b.type===C.Body.DYNAMIC && r.zeroMass !== (b.mass===0)) || r.shapes.length !== b.shapes.length) return true;
  for (let i=0;i<b.shapes.length;i++) {
    const at=7*i,p=b.shapeOffsets[i],q=b.shapeOrientations[i],s=r.layout;
    if(r.shapes[i]!==b.shapes[i]||s[at]!==p.x||s[at+1]!==p.y||s[at+2]!==p.z||
      s[at+3]!==q.x||s[at+4]!==q.y||s[at+5]!==q.z||s[at+6]!==q.w)return true;
  }
  return false;
}

export async function createJoltAdapter(world, C, hooks = {}, progress = () => {}) {
  const started = performance.now();
  return createJoltAdapterWithRuntime(await loadJolt(),world,C,hooks,progress,started);
}

export function createJoltAdapterWithRuntime({J,workers,version},world,C,hooks = {},progress = () => {},started = performance.now()) {
  const jolt = makeInterface(J, workers);
  const physics = jolt.GetPhysicsSystem(), bodyInterface = physics.GetBodyInterface();
  const records = new Map(), pointers = new Map();
  const s = {p:new J.RVec3(), q:new J.Quat(0,0,0,1), v:new J.Vec3(), w:new J.Vec3()};
  // Single-precision Jolt exposes its Vec3, RVec3 and Quat as contiguous
  // floats. Check the actual loaded ABI before using one read per vector.
  const layoutMatches = (value, components) => {
    const start = J.getPointer(value) >>> 2;
    return components.every((v,i)=>J.HEAPF32[start+i] === v);
  };
  s.p.Set(3,-5,7); s.v.Set(2,-3,4); s.q.Set(.5,-.5,.5,.5);
  const packed = layoutMatches(s.p,[3,-5,7]) && layoutMatches(s.v,[2,-3,4]) && layoutMatches(s.q,[.5,-.5,.5,.5]);
  function readVector(value,dst,at,count,heap) {
    if (packed) {
      const index = J.getPointer(value) >>> 2;
      dst[at] = heap[index]; dst[at+1] = heap[index+1]; dst[at+2] = heap[index+2];
      if (count===4) dst[at+3] = heap[index+3];
    } else {
      dst[at]=value.GetX(); dst[at+1]=value.GetY(); dst[at+2]=value.GetZ();
      if (count===4) dst[at+3]=value.GetW();
    }
  }
  const shapes = createShapeStore(J, C, s);
  let callbackError;
  // A JS exception must not unwind the native solver while its bodies are
  // locked. Finish the update and surface the error before publishing poses.
  function guardCallback(callback, fallback) {
    return (a,b,c,d) => {
      if (callbackError) return fallback;
      try { return callback(a,b,c,d); }
      catch (error) {
        callbackError = error instanceof Error ? error : new Error(String(error));
        return fallback;
      }
    };
  }
  const ctx = {J, C, world, physics, bodyInterface, guardCallback, scale:1, native:b => records.get(b)?.body,
    lookupNative:pointer => pointers.get(pointer), readVector, solverBudget:hooks.solverBudget, hingeIterations:hooks.hingeIterations, coldStartBodies:hooks.coldStartBodies, motorImpulse:hooks.motorImpulse, contactPolicy:hooks.contactPolicy, pairPolicy:hooks.pairPolicy, internalContact:hooks.internalContact};
  let constraints, contacts, disposed = false, published = false;
  const stats = {version, threads:1 + workers, stepMs:0, syncMs:0, bodyCreationMs:0, initMs:0};
  const inactive = J.EActivation_DontActivate;
  const modes = new Map([[C.Body.STATIC,J.EMotionType_Static],[C.Body.DYNAMIC,J.EMotionType_Dynamic],[C.Body.KINEMATIC,J.EMotionType_Kinematic]]);
  const settings = physics.GetPhysicsSettings();
  // A Q-bit is 90 mm across. Both tolerances are below one millimetre.
  settings.mPenetrationSlop = .0001;
  // Recompute the manifold when relative motion can move a Q-bit corner by
  // the contact slop. Jolt's defaults reuse it across 1 mm or 2 degrees,
  // enough to miss a slowly rotating face and change a wheel's support.
  settings.mBodyPairCacheMaxDeltaPositionSq = settings.mPenetrationSlop ** 2;
  const cubeSize = .09;
  settings.mBodyPairCacheCosMaxDeltaRotationDiv2 = Math.cos(settings.mPenetrationSlop / (2 * cubeSize));
  const contactDistance = .0005;
  let activeDistance = contactDistance;
  settings.mSpeculativeContactDistance = contactDistance;
  // The 1 mm upstream coplanarity threshold spans ten penetration slops at
  // Q-bit scale; it merges distinct support faces as a passive arm settles.
  settings.mManifoldTolerance = settings.mPenetrationSlop / 10;
  // Restitution is selected per contact by Q-bits, including its quiet-ground
  // threshold. Jolt's separate default 1 m/s cutoff would override that rule.
  settings.mMinVelocityForRestitution = 0;
  settings.mNumVelocitySteps = world.solver.iterations;
  physics.SetPhysicsSettings(settings);
  let lastGravity = {x:NaN, y:NaN, z:NaN};

  function updateGravity() {
    if (!different(lastGravity, world.gravity)) return;
    physics.SetGravity(setVec(s.v, world.gravity));
    lastGravity = world.gravity.clone();
  }
  function create(b, batch) {
    if (!modes.has(b.type) || !finitePose(b)) throw new Error('Cuerpo inválido en el escenario (' + b.id + ').');
    const zeroMass = b.type === C.Body.DYNAMIC && b.mass === 0;
    if (b.type === C.Body.DYNAMIC && !(Number.isFinite(b.mass) && b.mass >= 0))
      throw new Error('Masa dinámica inválida (' + b.id + ').');
    // Q-bits can keep a formally dynamic servo link at zero inverse mass
    // when it is blocked. Jolt represents prescribed motion as kinematic.
    const start = performance.now(), shape = shapes.create(b);
    const mode = zeroMass ? J.EMotionType_Kinematic : modes.get(b.type);
    let creation;
    try { creation = new J.BodyCreationSettings(shape, setVec(s.p,b.position), setQuat(s.q,b.quaternion), mode, b.type === C.Body.STATIC ? 0 : 1); }
    finally { shape.Release(); }
    let body;
    try {
      creation.mIsSensor = !b.collisionResponse;
      // A Cannon compound exposes each child's contact to directional sensors
      // and load-bearing support hulls. Jolt otherwise merges coplanar leaves.
      creation.mUseManifoldReduction = b.shapes.length <= 1;
      creation.mUserData = b.id;
      creation.mAllowSleeping = false; // The game owns independent sleep speed/time thresholds for each body.
      creation.mLinearDamping = 0;
      creation.mAngularDamping = 0;
      creation.mLinearVelocity = setVec(s.v, b.velocity);
      creation.mAngularVelocity = setVec(s.w, b.angularVelocity);
      creation.mApplyGyroscopicForce = false;
      if (zeroMass) creation.mCollideKinematicVsNonDynamic = true;
      if (b.type === C.Body.DYNAMIC && !zeroMass) {
        creation.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia;
        creation.mMassPropertiesOverride.mMass = b.mass;
        creation.mMotionQuality = J.EMotionQuality_LinearCast;
      }
      body = bodyInterface.CreateBody(creation);
      if (!J.getPointer(body)) throw new Error('Jolt agotó la capacidad de cuerpos.');
    } finally { J.destroy(creation); }
    const id = body.GetID();
    const r = {body, id, type:b.type, zeroMass, mass:NaN, fixed:null, sensor:!b.collisionResponse, group:b.collisionFilterGroup,mask:b.collisionFilterMask,shapes:b.shapes.slice(),layout:captureShapeLayout(b),
      p:b.position.clone(), q:b.quaternion.clone(), v:b.velocity.clone(), w:b.angularVelocity.clone(), sleep:b.sleepState,
      inv:b.invInertia.clone(), initialized:false, state:new Float64Array(13), moved:false};
    r.source = b; r.nativeId = id.GetIndexAndSequenceNumber();
    pointers.set(J.getPointer(body), r);
    records.set(b, r);
    const active = b.type !== C.Body.STATIC && b.sleepState !== C.Body.SLEEPING;
    if (batch) batch[Number(active)].push(r);
    else { bodyInterface.AddBody(id, active ? J.EActivation_Activate : inactive); r.added = true; }
    stats.bodyCreationMs += performance.now() - start;
    return r;
  }
  function remove(b, r) {
    constraints?.detachBody(b);
    pointers.delete(J.getPointer(r.body));
    if (r.added) bodyInterface.RemoveBody(r.id);
    bodyInterface.DestroyBody(r.id);
    records.delete(b);
  }
  function insertBatch(bodies) {
    const batch = [[],[]];
    for (const b of bodies) create(b,batch);
    for (let active=0; active<2; active++) {
      const entries = batch[active];
      if (!entries.length) continue;
      const array = new J.ArrayBodyID();
      try {
        array.reserve(entries.length);
        for (const r of entries) array.push_back(r.id);
        const ptr = array.data(), prepared = bodyInterface.AddBodiesPrepare(ptr, entries.length);
        bodyInterface.AddBodiesFinalize(ptr, entries.length, prepared, active ? J.EActivation_Activate : inactive);
        for (const r of entries) r.added = true;
      } finally { J.destroy(array); }
    }
  }
  function topology() {
    for (const [b, r] of records) if (b.world !== world || world.bodies[b.index] !== b) remove(b, r);
    let missing;
    for (const b of world.bodies) {
      let r = records.get(b);
      if (r && geometryChanged(b,r,C)) { remove(b, r); r = null; }
      if (!r) (missing ||= []).push(b);
    }
    if (missing?.length > 1) insertBatch(missing);
    else if (missing) create(missing[0]);
  }
  function send(b, r, dt) {
    const dynamic = b.type === C.Body.DYNAMIC && !r.zeroMass;
    // The shared rotor projection reads the effective solver mass of both
    // anchors. Mirror Cannon's sleeping/kinematic rules before every solve.
    if (world.constraints.length) b.updateSolveMassProperties();
    if (dynamic && (r.mass !== b.mass || r.fixed !== b.fixedRotation || different(r.inv, b.invInertia))) {
      const mp = r.body.GetMotionProperties();
      mp.SetInverseMass(b.invMass);
      setVec(s.v, b.invInertia);
      if (b.fixedRotation) s.v.Set(0,0,0);
      s.q.Set(0,0,0,1);
      mp.SetInverseInertia(s.v, s.q);
      r.mass = b.mass; r.fixed = b.fixedRotation; r.inv.copy(b.invInertia);
    }
    if (r.group !== b.collisionFilterGroup || r.mask !== b.collisionFilterMask) {
      r.group=b.collisionFilterGroup; r.mask=b.collisionFilterMask;
      bodyInterface.InvalidateContactCache(r.id);
    }
    if (r.sensor !== !b.collisionResponse) {
      r.sensor = !b.collisionResponse;
      bodyInterface.SetIsSensor(r.id, r.sensor);
    }
    if (different(r.p, b.position) || different(r.q, b.quaternion) || r.q.w !== b.quaternion.w) {
      bodyInterface.SetPositionAndRotation(r.id, setVec(s.p,b.position), setQuat(s.q,b.quaternion), inactive);
      r.p.copy(b.position); r.q.copy(b.quaternion);
    }
    if (b.type === C.Body.STATIC) return;
    if (b.sleepState === C.Body.SLEEPING) {
      if (!r.initialized || r.sleep !== C.Body.SLEEPING) bodyInterface.DeactivateBody(r.id);
      r.sleep = b.sleepState; r.initialized = true;
      return;
    }
    if (r.sleep === C.Body.SLEEPING) bodyInterface.ActivateBody(r.id);
    const mp = r.body.GetMotionProperties();
    if (dynamic && (r.linearDamping !== b.linearDamping || r.angularDamping !== b.angularDamping || r.dt !== dt)) {
      // Jolt uses (1 - k * dt), Cannon uses (1 - k) ** dt.
      mp.SetLinearDamping(-Math.expm1(Math.log1p(-b.linearDamping) * dt)/dt);
      mp.SetAngularDamping(-Math.expm1(Math.log1p(-b.angularDamping) * dt)/dt);
      r.linearDamping = b.linearDamping; r.angularDamping = b.angularDamping; r.dt = dt;
    }
    if (r.zeroMass) {
      const linear = Math.pow(1-b.linearDamping,dt), angular = Math.pow(1-b.angularDamping,dt);
      s.v.Set(b.velocity.x*linear,b.velocity.y*linear,b.velocity.z*linear);
      s.w.Set(b.angularVelocity.x*angular,b.angularVelocity.y*angular,b.angularVelocity.z*angular);
      bodyInterface.SetLinearAndAngularVelocity(r.id,s.v,s.w);
    } else if (different(r.v,b.velocity) || different(r.w,b.angularVelocity)) {
      bodyInterface.SetLinearAndAngularVelocity(r.id, setVec(s.v,b.velocity), setVec(s.w,b.angularVelocity));
    }
    if (dynamic && (b.force.x || b.force.y || b.force.z || b.torque.x || b.torque.y || b.torque.z)) {
      bodyInterface.AddForceAndTorque(r.id,setVec(s.v,b.force),setVec(s.w,b.torque),J.EActivation_Activate);
    }
    r.sleep = b.sleepState; r.initialized = true;
  }
  function readNative(b, r, heap) {
    r.moved = b.type !== C.Body.STATIC && r.body.IsActive();
    if (!r.moved) return;
    // Jolt can reactivate an entire native island. Q-bits wakes a parked
    // body only on explicit gameplay actions or qualifying real impacts.
    if (b.sleepState === C.Body.SLEEPING && !contacts.shouldWake(b)) {
      bodyInterface.SetPositionAndRotation(r.id,setVec(s.p,b.position),setQuat(s.q,b.quaternion),inactive);
      bodyInterface.DeactivateBody(r.id);
      r.moved = false;
      return;
    }
    // Validate the entire step before publishing its first transform. A
    // failed native step leaves every shared body at its last valid pose.
    const state = r.state;
    readVector(r.body.GetPosition(),state,0,3,heap);
    readVector(r.body.GetRotation(),state,3,4,heap);
    readVector(r.body.GetLinearVelocity(),state,7,3,heap);
    readVector(r.body.GetAngularVelocity(),state,10,3,heap);
    for (let i=0;i<state.length;i++) if (!Number.isFinite(state[i]))
      throw new Error('Jolt produjo un estado inválido en el cuerpo ' + b.id + '.');
  }
  function receive(b, r) {
    if (!r.moved) return;
    if (b.sleepState === C.Body.SLEEPING) {
      b.wakeUp();
      if (world.constraints.length) b.updateSolveMassProperties();
    }
    const a = r.state;
    b.position.set(a[0],a[1],a[2]); b.quaternion.set(a[3],a[4],a[5],a[6]);
    b.velocity.set(a[7],a[8],a[9]); b.angularVelocity.set(a[10],a[11],a[12]);
    r.p.copy(b.position); r.q.copy(b.quaternion); r.v.copy(b.velocity); r.w.copy(b.angularVelocity);
    b.aabbNeedsUpdate = true;
    b.updateInertiaWorld();
  }
  function finishPreparation() {
    updateGravity();
    progress('Restaurando mecanismos');
    constraints.sync(world.dt > 0 ? world.dt : 1/60);
    if (physics.GetNumBodies() !== world.bodies.length) throw new Error('No coincide el número de cuerpos.');
    stats.initMs = performance.now() - started;
  }
  function prepare() {
    progress('Reconstruyendo cuerpos');
    topology(); finishPreparation();
  }
  async function prepareAsync(yieldFrame) {
    const bodies = world.bodies.slice();
    for (let i=0; i<bodies.length; i+=128) {
      progress('Reconstruyendo cuerpos · ' + i + ' / ' + bodies.length);
      await yieldFrame();
      insertBatch(bodies.slice(i,i+128));
    }
    finishPreparation();
  }
  // The game projects hinge anchors into exact coincidence for its logical
  // geometry. Jolt has already projected the same anchors in its native
  // solve. Reapplying a sub-contact-distance correction as an external
  // teleport every tick discards stable contacts on articulated assemblies.
  function hingeProjection(b,gap,fraction) {
    const r=records.get(b);
    // The rolling constraints of a continuous track use the corrected wheel
    // centers to transfer steering torque between every axle. Publish their
    // projected transforms even when the corrections are submillimetre.
    if(!r || b.crawlerWheel || Math.abs(fraction)*gap.length()>contactDistance)return;
    const p=b.position;
    if(Math.abs(p.x-fraction*gap.x-r.p.x)>1e-10 ||
       Math.abs(p.y-fraction*gap.y-r.p.y)>1e-10 ||
       Math.abs(p.z-fraction*gap.z-r.p.z)>1e-10)return;
    r.p.copy(p);
  }
  const notifiedSubsystems = [], notifiedBodies = [];
  let notifiedWorld = false;
  function resumeWithCannon(dt, advance) {
    // A native failure can happen after a subsystem, world or body callback.
    // Those callbacks may have already added forces or changed gameplay. Run
    // the stock step with only the still-pending notifications, then restore
    // the original listeners for every subsequent Cannon step.
    const dispatch = world.dispatchEvent;
    const ownDispatch = Object.hasOwn(world,'dispatchEvent');
    const skipPreStep = function(event) {
      if (event.type !== 'preStep') return dispatch.call(this,event);
    };
    const skipped = [], noop = {update(){}};
    const restoreBodies = [];
    try {
      if (notifiedWorld) world.dispatchEvent = skipPreStep;
      for (const system of notifiedSubsystems) {
        const index = world.subsystems.indexOf(system);
        if (index < 0) continue;
        world.subsystems[index] = noop;
        skipped.push(system);
      }
      for (const [body,handler] of notifiedBodies) if (body.preStep === handler) {
        body.preStep = null; restoreBodies.push([body,handler]);
      }
      advance(dt);
    } finally {
      if (world.dispatchEvent === skipPreStep) {
        if (ownDispatch) world.dispatchEvent = dispatch;
        else delete world.dispatchEvent;
      }
      for (const system of skipped) {
        const index = world.subsystems.indexOf(noop);
        if (index >= 0) world.subsystems[index] = system;
      }
      for (const [body,handler] of restoreBodies) if (body.preStep === null) body.preStep = handler;
    }
  }
  function step(dt) {
    notifiedSubsystems.length = notifiedBodies.length = 0;
    notifiedWorld = false;
    world.qbitsHingeProjection=hingeProjection;
    published = false;
    let start = performance.now();
    topology(); updateGravity();
    for (const subsystem of world.subsystems) {
      notifiedSubsystems.push(subsystem);
      subsystem.update();
    }
    if (world._listeners?.preStep?.length) {
      notifiedWorld = true;
      world.dispatchEvent({type:'preStep'});
    }
    const walking = hooks.beforeStep?.(dt);
    // The gait loads only feet that reach the floor. The vertical distance
    // available under gravity within a fixed step scales with dt squared.
    const distance = walking ? contactDistance*Math.min(1,(60*dt)**2) : contactDistance;
    if (distance !== activeDistance) {
      settings.mSpeculativeContactDistance = distance;
      physics.SetPhysicsSettings(settings);
      activeDistance = distance;
    }
    const trace = hooks.trace;
    if (trace) trace('constraints.sync');
    const collisionSteps = constraints.sync(dt, hooks.contactHz?.() || 0);
    for (const [b, r] of records) {
      if (b.preStep) {
        notifiedBodies.push([b,b.preStep]);
        b.preStep();
      }
      send(b,r,dt);
    }
    contacts.sync(dt);
    const syncStart = start;
    start = performance.now();
    world.dt = dt;
    callbackError = null;
    if (trace) trace('JoltInterface.Step');
    jolt.Step(dt,collisionSteps);
    if (callbackError) throw callbackError;
    const ended = performance.now();
    stats.stepMs = ended - start;
    const active = physics.GetNumActiveBodies(J.EBodyType_RigidBody);
    if (active) {
      const heap = J.HEAPF32;
      for (const [b, r] of records) readNative(b,r,heap);
    }
    published = true;
    try {
      if (active) for (const [b, r] of records) receive(b,r);
      if (trace) trace('contacts.afterStep');
      contacts.afterStep(dt);
      constraints.afterStep(dt);
      if (!active) hooks.afterInactiveStep?.();
    } finally {
      // A collision callback may throw after every transform has advanced.
      // The next engine must see the consumed force and the completed tick.
      world.clearForces();
      world.broadphase.dirty = true;
      world.time += dt;
      world.stepnumber++;
      world.dispatchEvent({type:'postStep'});
      for (const b of world.bodies) {
        if (b.postStep) b.postStep();
        if (world.allowSleep) b.sleepTick(world.time);
      }
    }
    stats.syncMs = (start - syncStart) + performance.now() - ended;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    if(world.qbitsHingeProjection===hingeProjection)delete world.qbitsHingeProjection;
    constraints?.dispose();
    constraints = null;
    contacts?.dispose();
    for (const [b, r] of records) remove(b,r);
    shapes.dispose();
    for (const obj of Object.values(s)) J.destroy(obj);
    J.destroy(jolt);
  }
  try {
    contacts = createContacts(ctx);
    constraints = createConstraints(ctx);
    return {prepare,prepareAsync,step,dispose,resumeWithCannon,get published(){return published;},metrics:() => ({...stats,wasmBytes:J.HEAP8.buffer.byteLength})};
  } catch (error) { dispose(); throw error; }
}
