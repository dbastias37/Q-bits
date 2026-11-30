const test = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('./game-harness.cjs');

function setup({ single = false, mixed = false } = {}) {
  const game = createGame(), { t, sandbox } = game;
  t.clearNarrativeScene();
  Object.assign(t.story, { ready: true, scene: 'lab', mode: 'playing', phase: 'idle' });
  sandbox.document.body.dataset.booting = 'false';
  sandbox.document.pointerLockElement = t.canvas;
  const C = .09, turn = t.Q(); turn.setFromAxisAngle(t.V(0, 1, 0), Math.PI);
  const parts = [{ id: 101, weight: 1, shape: 'cube', p: t.V(0, 1, 0), q: t.Q() }];
  if (!single) {
    if (mixed) parts.push(
      { id: 102, weight: .8, shape: 'tetra', p: t.V(C / 8, 1 + C / 2 + C / 8, -C / 8), q: t.Q() },
      { id: 103, weight: 1.2, shape: 'tetra', p: t.V(-C / 8, 1 + C / 2 + C / 8, C / 8), q: turn }
    );
    else for (let i = 1; i < 3; i++) parts.push({ id: 101 + i, weight: 1, shape: 'cube', p: t.V(i * C, 1, 0), q: t.Q() });
  }
  const group = t.makeGroup(parts);
  const point = t.worldParts(group)[0].p;
  t.grabQubit({ g: group, part: group.parts[0], point, distance: .8 });
  t.getHeld().age = .4;
  return { ...game, group };
}
function press(game) { game.sandbox.document.dispatchEvent({ type: 'keydown', code: 'ShiftLeft', repeat: false }); }
function releaseShift(game) { game.sandbox.document.dispatchEvent({ type: 'keyup', code: 'ShiftLeft' }); }
function move(game, amount, time, vertical = false) {
  game.sandbox.document.dispatchEvent({ type: 'mousemove', movementX: vertical ? 0 : amount, movementY: vertical ? amount : 0, timeStamp: time });
}
function burst(game, { start = 1000, gap = 70, count = 5, amount = 50, vertical = false } = {}) {
  for (let i = 0; i < count; i++) move(game, amount * (i % 2 ? -1 : 1), start + i * gap, vertical);
}
function unchanged(game) { assert.equal(game.t.groups.length, 1); assert.equal(game.t.groups[0], game.group); }

for (const vertical of [false, true]) test(`rapid repeated ${vertical ? 'vertical' : 'horizontal'} Shift shaking separates a mixed compound and keeps the picked unit held`, () => {
  const game = setup({ mixed: true }), { t, group } = game;
  group.parts.forEach((part, index) => { part.mood.energy = .31 + index * .2; part.mood.name = 'Original ' + part.id; });
  group.body.velocity.set(5, -3, 4); group.body.angularVelocity.set(10, -20, 7);
  const before = t.worldParts(group), oldJoint = t.getHeld().joint, oldAnchor = t.getHeld().anchorBody;
  t.getHeld().latched = true; press(game); burst(game, { vertical });
  assert.equal(t.groups.length, 3);
  assert(t.groups.every(fragment => fragment.parts.length === 1));
  assert(!t.groups.includes(group)); assert(!t.world.bodies.includes(group.body));
  assert(!t.world.bodies.includes(oldAnchor)); assert(!t.world.constraints.includes(oldJoint));
  const held = t.getHeld(); assert(held);
  assert.equal(held.part.id, 101); assert.equal(held.distance, .8); assert.equal(held.latched, true);
  assert.equal(t.world.constraints.length, 1, 'only the retained picked unit is constrained');
  for (const original of before) {
    const fragment = t.groups.find(g => g.parts[0].id === original.id), after = t.worldParts(fragment)[0];
    assert.equal(after.shape, original.shape); assert.equal(after.weight, original.weight);
    assert.equal(after.mood.energy, original.mood.energy); assert.equal(after.mood.name, original.mood.name);
    assert(after.p.distanceTo(original.p) < 1e-9);
    assert(Math.abs(['x','y','z','w'].reduce((sum, key) => sum + after.q[key] * original.q[key], 0)) > 1 - 1e-9);
    assert(fragment.body.velocity.norm() <= .450001); assert(fragment.body.angularVelocity.norm() <= 2.000001);
  }
  assert.equal(t.findSnap(), null, 'holding Shift after the shake cannot instantly weld the pieces again');
  releaseShift(game); assert.equal(held.shakeSeparated, false);
});

test('single pieces, multi-selection grips and non-Shift motion never dismantle', () => {
  const ordinary = setup(); burst(ordinary); unchanged(ordinary);
  const single = setup({ single: true }); press(single); burst(single); unchanged(single);
  const many = setup(); press(many); many.t.getHeld().items.push({ g: many.group }); burst(many); unchanged(many);
});

test('one swipe, jitter, slow reversals, too few reversals and a fresh pickup are ignored', () => {
  const one = setup(); press(one); for (let i = 0; i < 10; i++) move(one, 100, 1000 + i * 30); unchanged(one);
  const jitter = setup(); press(jitter); burst(jitter, { count: 40, amount: 4, gap: 15 }); unchanged(jitter);
  const slow = setup(); press(slow); burst(slow, { count: 8, gap: 300 }); unchanged(slow);
  const fewer = setup(); press(fewer); burst(fewer, { count: 4, amount: 100 }); unchanged(fewer);
  const fresh = setup(); fresh.t.getHeld().age = .1; press(fresh); burst(fresh); unchanged(fresh);
});

test('Shift release and pause discard partial gestures even when the grip is preserved', () => {
  for (const paused of [false, true]) {
    const game = setup(); press(game); burst(game, { count: 4 });
    if (paused) {
      game.t.pause(false);
      game.sandbox.document.pointerLockElement = game.t.canvas;
      Object.assign(game.t.story, { mode: 'playing', preserveGrip: false });
    } else releaseShift(game);
    press(game); move(game, 50, 1250); unchanged(game);
    burst(game, { start: 1500 }); assert.equal(game.t.groups.length, 3);
  }
});

test('unlock, hidden document and blocked menu input cannot accumulate a breaking gesture', () => {
  for (const kind of ['unlock', 'hidden', 'panel']) {
    const game = setup(); press(game); burst(game, { count: 4 });
    if (kind === 'unlock') {
      game.t.story.preserveGrip = true; game.t.story.intentionalUnlock = true;
      game.sandbox.document.pointerLockElement = null;
      game.sandbox.document.dispatchEvent({ type: 'pointerlockchange' });
    } else if (kind === 'hidden') game.sandbox.document.hidden = true;
    else game.sandbox.document.querySelector('#panel').hidden = false;
    burst(game, { start: 1250 }); unchanged(game);
    game.sandbox.document.pointerLockElement = game.t.canvas;
    game.sandbox.document.hidden = false; game.sandbox.document.querySelector('#panel').hidden = true;
    press(game); move(game, 50, 1500); unchanged(game);
  }
});

test('release and a new pickup never inherit a previous compound gesture', () => {
  const game = setup(); press(game); burst(game, { count: 4 });
  const { t, group } = game; t.releaseQubit();
  t.grabQubit({ g: group, part: group.parts[0], point: t.worldParts(group)[0].p, distance: .8 });
  t.getHeld().age = .4; move(game, 50, 1250); unchanged(game);
  burst(game, { start: 1500 }); assert.equal(t.groups.length, 3);
});

test('the dismantling gesture works with character dialogue disabled', () => {
  const game = setup();
  const toggle = game.sandbox.document.querySelector('#dialogues-enabled');
  toggle.checked = false; toggle.dispatchEvent({ type: 'change' });
  press(game); burst(game);
  assert.equal(game.t.groups.length, 3);
  assert.equal(game.t.getHeld().part.id, 101);
});

for(const kind of ['straight','left','right','arm','rotor'])test(`shaking the ${kind} mechanism recovers every original piece and removes controllers and invisible surfaces`,()=>{
 const game=setup({single:true}),{t,sandbox}=game;t.releaseQubit();t.removeGroup(game.group);t.settings.maxCarry=256;
 if(kind==='rotor')assert(t.spawnRotor(t.V(0,1,0)));
 else assert(t.spawnSavedMechanism(kind==='arm'?t.robotArmBlueprintTemplate():t.conveyorBlueprintTemplate(kind),t.V()));
 const originals=t.groups.slice();originals.forEach((g,i)=>{g.body.position.y+=.6;g.parts.forEach((p,j)=>{p.mood.energy=.2+(i+j)%5*.1;p.mood.name='Recovered '+p.id;});t.drawGroupSolid(g);});
 // Pick a tip/roller, not only the main chassis, including a one-part rotor end.
 const picked=t.rotorPart(t.rotors[0].bId),before=originals.flatMap(g=>t.worldParts(g)),buffers=originals.flatMap(g=>g.rigidCubeBatch?.batches.map(b=>b.buffer)||[]);
 t.setMultiSelection([]);t.grabQubit({...picked,point:picked.p.clone(),distance:.9});assert(t.getHeld());t.getHeld().age=.4;
 const anchors=t.getHeld().items.map(i=>i.anchorBody);press(game);burst(game);
 assert.equal(t.groups.length,before.length);assert(t.groups.every(g=>g.parts.length===1));assert.equal(t.rotors.length,0);assert.equal(t.conveyors.length,0);assert.equal(t.robotArms.length,0);assert.equal(t.robotGrips.size,0);
 assert.equal(t.getHeld().part.id,picked.part.id);assert.equal(t.getHeld().distance,.9);assert.equal(t.getHeld().items.length,1);assert.equal(t.world.constraints.length,1);
 for(const anchor of anchors)assert(!t.world.bodies.includes(anchor));for(const buffer of buffers)assert(!game.buffers.has(buffer));
 for(const original of before){const g=t.groups.find(g=>g.parts[0].id===original.id),after=t.worldParts(g)[0];assert.equal(g.body.shapes.length,1,'no invisible conveyor skin');assert.equal(after.shape,original.shape);assert.equal(after.weight,original.weight);assert.equal(after.mood.energy,original.mood.energy);assert.equal(after.mood.name,original.mood.name);assert(after.p.distanceTo(original.p)<1e-9);assert(Math.abs(['x','y','z','w'].reduce((n,k)=>n+after.q[k]*original.q[k],0))>1-1e-9);}
 t.releaseQubit();t.stepPhysics(1/240);assert.equal(t.rotors.length,0,'coincident recovered tips must not reconnect automatically');
});

test('shaking unrelated selected assemblies leaves both intact',()=>{
 const game=setup(),{t}=game;t.releaseQubit();const other=t.makeGroup(t.worldParts(game.group).map(p=>({...p,id:t.allocateUnitId(),p:p.p.vadd(t.V(1,0,0))})));t.setMultiSelection([game.group,other]);t.grabQubit({g:game.group,part:game.group.parts[0],point:game.group.body.position.clone(),distance:.8});t.getHeld().age=.4;press(game);burst(game);assert.equal(t.groups.length,2);assert.equal(t.getHeld().items.length,2);
});

test('a battery pack retains charge, ownership and adaptations after the shake',()=>{
 const game=setup(),{t}=game;
 for(const p of game.group.parts){p.mood.externalBattery={version:1,ownerId:p.id,packId:game.group.parts[0].id,enabled:false};p.mood.workshop={version:1,ownerId:p.id,sensor:true,battery:1,lightweight:1,movement:1,baseWeight:1,ballast:0};p.mood.energy=.37;}
 const metadata=JSON.stringify(t.worldParts(game.group).map(p=>({id:p.id,weight:p.weight,battery:p.mood.externalBattery,workshop:p.mood.workshop,energy:p.mood.energy})));
 press(game);burst(game);assert.equal(t.groups.length,3);
 assert.equal(JSON.stringify(t.groups.flatMap(g=>t.worldParts(g)).map(p=>({id:p.id,weight:p.weight,battery:p.mood.externalBattery,workshop:p.mood.workshop,energy:p.mood.energy}))),metadata);
});

test('a shake transfers individual convexes and splits a merged box into independent cube colliders', () => {
  for (const mixed of [false, true]) {
    const game = setup({ mixed }), { t, group } = game;
    const originals = new Map(group.partShapes);
    press(game); burst(game);
    const colliders = t.groups.map(fragment => fragment.body.shapes[0]);
    assert.equal(new Set(colliders).size, 3);
    for (const fragment of t.groups) {
      const part = fragment.parts[0], shape = fragment.partShapes.get(part.id);
      assert.equal(fragment.body.shapes.length, 1);
      assert.equal(shape, fragment.body.shapes[0]);
      if (mixed) assert.equal(shape, originals.get(part.id));
      else assert.notEqual(shape, originals.get(part.id));
      if (part.shape === 'cube') assert.deepEqual(Array.from(shape.halfExtents.toArray()), [.045, .045, .045]);
    }
  }
});

test('released cubes retain native box geometry and independent collision caches', () => {
  const game = setup(), { t, sandbox } = game, C = sandbox.CANNON;
  press(game); burst(game);
  const [a, b] = t.groups.map(g => g.body.shapes[0]);
  const reference = new C.Box(new C.Vec3(.045, .045, .045));
  const hull = box => box.convexPolyhedronRepresentation;
  assert(a instanceof C.Box);
  assert(hull(a) instanceof C.ConvexPolyhedron);
  assert.notEqual(a.id, b.id);
  assert.notEqual(hull(a).id, hull(b).id);
  for (const field of ['vertices', 'faces', 'faceNormals', 'uniqueEdges']) {
    assert.deepEqual(hull(a)[field], hull(reference)[field]);
    assert.notEqual(hull(a)[field], hull(b)[field]);
    assert(hull(a)[field].every((v, i) => v !== hull(b)[field][i]));
  }
  const origin = new C.Vec3(2, 1, -2), rotation = t.Q();
  hull(a).computeWorldVertices(origin, rotation);
  hull(a).computeWorldFaceNormals(rotation);
  assert.equal(hull(b).worldVertices.length, 0);
  assert.equal(hull(b).worldFaceNormals.length, 0);
  a.halfExtents.set(.09, .045, .045);
  a.updateConvexPolyhedronRepresentation();
  assert.deepEqual(hull(a).vertices, hull(new C.Box(a.halfExtents.clone())).vertices);
});

for(const mode of ['families','pieces','floor','mechanism'])test('una sacudida convierte el montaje al destino '+mode,()=>{
 const g=setup({mixed:true}),{t}=g;
 t.applyPreferences({disassemblyMode:mode});press(g);burst(g);releaseShift(g);
 assert(t.getFamilyGroupingJob());let frames=0;
 while(t.getFamilyGroupingJob()){assert(++frames<1000);t.advanceFamilyGrouping();}
 assert.equal(t.groups.length,0);assert.equal(t.familyInventoryCount(),3);
 if(mode==='pieces'||mode==='mechanism')assert.equal(t.families[0].container,mode);
 if(mode==='floor')assert(t.getFamilyPlacement());
});
