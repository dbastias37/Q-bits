// Run each mode in its own Node process. A worker callback failure may abort WASM.
// node tests/physics/worker-contacts.mjs single|threaded-control|threaded-contacts
const mode = process.argv[2];
if (!['single','threaded-control','threaded-contacts'].includes(mode))
  throw Error('Choose single, threaded-control or threaded-contacts.');
const threaded = mode !== 'single', useListener = mode !== 'threaded-control';
const url = threaded ? '../../assets/vendor/jolt/jolt-physics.multithread.wasm.js' :
  '../../assets/vendor/jolt/jolt-physics.wasm.js';
const {default: init} = await import(url);
const J = await init();
const settings = new J.JoltSettings();
settings.mMaxWorkerThreads = threaded ? 2 : 0;
const pair = new J.ObjectLayerPairFilterTable(1);
pair.EnableCollision(0,0);
const broad = new J.BroadPhaseLayerInterfaceTable(1,1), layer = new J.BroadPhaseLayer(0);
broad.MapObjectToBroadPhaseLayer(0,layer);
J.destroy(layer);
settings.mObjectLayerPairFilter = pair;
settings.mBroadPhaseLayerInterface = broad;
settings.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(broad,1,pair,1);
const engine = new J.JoltInterface(settings);
J.destroy(settings);
const physics = engine.GetPhysicsSystem(), bodies = physics.GetBodyInterface();
const listener = useListener ? new J.ContactListenerJS() : null;
let callbacks = 0;
if (listener) {
  listener.OnContactValidate = () => J.ValidateResult_AcceptAllContactsForThisBodyPair;
  listener.OnContactAdded = listener.OnContactPersisted = () => { callbacks++; };
  listener.OnContactRemoved = () => {};
  physics.SetContactListener(listener);
}
const shape = new J.SphereShape(.5), position = new J.RVec3(), rotation = new J.Quat(0,0,0,1);
shape.AddRef();
const ids = [];
try {
  for (let i=0; i<2048; ++i) {
    position.Set((i%64)*.9, Math.floor(i/64)*.9, 0);
    const body = new J.BodyCreationSettings(shape,position,rotation,J.EMotionType_Dynamic,0);
    try {
      ids.push(bodies.CreateAndAddBody(body,J.EActivation_Activate).GetIndexAndSequenceNumber());
    } finally { J.destroy(body); }
  }
  for (let i=0; i<10; ++i) engine.Step(1/60,1);
  console.log(JSON.stringify({mode, bodies:physics.GetNumBodies(), steps:10, callbacks}));
  if (useListener && callbacks === 0) throw Error('No se recibieron contactos.');
} finally {
  if (listener) { physics.SetContactListener(J.NULL); J.destroy(listener); }
  for (const value of ids) {
    const id = new J.BodyID(value);
    bodies.RemoveBody(id); bodies.DestroyBody(id); J.destroy(id);
  }
  shape.Release();
  J.destroy(rotation); J.destroy(position); J.destroy(engine);
}
