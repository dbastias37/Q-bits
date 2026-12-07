// Jolt reports native contacts while bodies are locked. Copy the manifold here
// and deliver the game's JS events only after native Step has returned.
export function createContacts({J, C, world, physics, facade, contactPolicy, pairPolicy, internalContact, scale = 1}) {
  const listener = new J.ContactListenerJS();
  const disabled = new Set();
  const current = new Map();
  let activePairs = new Set(world.contacts.map(c => key(c.bi.id,c.bj.id)));
  let stepSeconds = 0;
  const pool = [];

  function key(a, b) {
    return a < b ? a + ':' + b : b + ':' + a;
  }

  function shapeAt(body, raw, id) {
    if (body.shapes.length <= 1) return body.shapes[0];
    let shape = raw.GetShape();
    while (shape.GetType() === J.EShapeType_Decorated) {
      shape = J.castObject(shape, J.DecoratedShape).GetInnerShape();
    }
    if (shape.GetType() !== J.EShapeType_Compound) throw Error('Forma física compuesta sin índice.');
    const compound = J.castObject(shape, J.CompoundShape);
    const count = compound.GetNumSubShapes();
    // Jolt puts the root compound's index in the low bits. Compound children
    // retain the source Cannon index even when the native BVH changes order.
    const index = id.GetValue() & (2 ** Math.ceil(Math.log2(count)) - 1);
    return body.shapes[compound.GetSubShape(index).mUserData];
  }

  function allowed(a, b) {
    // The game's tread uses overlapping wheel supports to carry a continuous
    // belt. The original narrowphase skips contacts within the same belt.
    return a && b && !(a.crawlerWheel && a.crawlerWheel === b.crawlerWheel) &&
      (a.collisionFilterGroup & b.collisionFilterMask) !== 0 &&
      (b.collisionFilterGroup & a.collisionFilterMask) !== 0 && !disabled.has(key(a.id, b.id));
  }

  listener.OnContactValidate = (p1, p2) => {
    const a = facade(J.wrapPointer(p1, J.Body).GetID().GetIndexAndSequenceNumber());
    const b = facade(J.wrapPointer(p2, J.Body).GetID().GetIndexAndSequenceNumber());
    return allowed(a, b) ? J.ValidateResult_AcceptAllContactsForThisBodyPair :
      J.ValidateResult_RejectAllContactsForThisBodyPair;
  };

  function manifoldKey(a, subA, b, subB) {
    return a + ':' + subA + '/' + b + ':' + subB;
  }

  function copyContact(p1, p2, pManifold, pSettings) {
    const rawA = J.wrapPointer(p1, J.Body), rawB = J.wrapPointer(p2, J.Body);
    const idA = rawA.GetID().GetIndexAndSequenceNumber(), idB = rawB.GetID().GetIndexAndSequenceNumber();
    const a = facade(idA), b = facade(idB);
    const settings = J.wrapPointer(pSettings, J.ContactSettings);
    if (!allowed(a, b)) { settings.mIsSensor = true; return; }
    const manifold = J.wrapPointer(pManifold, J.ContactManifold);
    const subA = manifold.mSubShapeID1, subB = manifold.mSubShapeID2;
    const si = shapeAt(a, rawA, subA), sj = shapeAt(b, rawB, subB);
    const matA = si?.material || a.material, matB = sj?.material || b.material;
    const pair = (matA && matB && world.getContactMaterial(matA, matB)) || world.defaultContactMaterial;
    settings.mCombinedFriction = matA?.friction >= 0 && matB?.friction >= 0 ?
      matA.friction * matB.friction : pair.friction;
    settings.mCombinedRestitution = matA?.restitution >= 0 && matB?.restitution >= 0 ?
      matA.restitution * matB.restitution : pair.restitution;
    pairPolicy?.(a,b,settings);
    const response = !!(a.collisionResponse && b.collisionResponse && si?.collisionResponse && sj?.collisionResponse);
    settings.mIsSensor = !response;
    const manifoldId = manifoldKey(idA, subA.GetValue(), idB, subB.GetValue());
    const contacts = current.get(manifoldId) || [];
    const n = manifold.mWorldSpaceNormal, nx = n.GetX(), ny = n.GetY(), nz = n.GetZ();
    const posA = rawA.GetPosition(), ax = posA.GetX(), ay = posA.GetY(), az = posA.GetZ();
    const posB = rawB.GetPosition(), bx = posB.GetX(), by = posB.GetY(), bz = posB.GetZ();
    const count = manifold.mRelativeContactPointsOn1.size();
    let written = 0, hidden = count > 0;
    for (let i = 0; i < count; ++i) {
      const pa = manifold.GetWorldSpaceContactPointOn1(i);
      const x = pa.GetX(), y = pa.GetY(), z = pa.GetZ();
      const pb = manifold.GetWorldSpaceContactPointOn2(i);
      const u = pb.GetX(), v = pb.GetY(), w = pb.GetZ();
      // Speculative points before physical contact can solve in Jolt, but must
      // never make the game fire a conveyor, weight sensor or collision sound.
      if ((u-x)*nx + (v-y)*ny + (w-z)*nz > 1e-6 * scale) continue;
      const contact = contacts[written] || pool.pop() || new C.ContactEquation(a, b);
      contact.bi = a; contact.bj = b; contact.si = si; contact.sj = sj;
      contact.ni.set(nx, ny, nz);
      contact.ri.set((x-ax)/scale, (y-ay)/scale, (z-az)/scale);
      contact.rj.set((u-bx)/scale, (v-by)/scale, (w-bz)/scale);
      contact.enabled = response;
      contact.restitution = settings.mCombinedRestitution;
      hidden = hidden && !!internalContact?.(contact);
      contactPolicy?.(contact, stepSeconds, settings);
      contacts[written++] = contact;
    }
    if (hidden && written === count) {
      settings.mIsSensor = true;
      written = 0;
    }
    while (contacts.length > written) pool.push(contacts.pop());
    if (written) current.set(manifoldId, contacts);
    else current.delete(manifoldId);
  }
  listener.OnContactAdded = copyContact;
  listener.OnContactPersisted = copyContact;
  listener.OnContactRemoved = pointer => {
    const pair = J.wrapPointer(pointer, J.SubShapeIDPair);
    const id = manifoldKey(pair.GetBody1ID().GetIndexAndSequenceNumber(), pair.GetSubShapeID1().GetValue(),
      pair.GetBody2ID().GetIndexAndSequenceNumber(), pair.GetSubShapeID2().GetValue());
    const old = current.get(id);
    if (old) { for (const c of old) pool.push(c); current.delete(id); }
  };
  physics.SetContactListener(listener);

  return {
    sync(dt) {
      stepSeconds = dt;
      disabled.clear();
      for (const link of world.constraints) {
        if (!link.collideConnected) disabled.add(key(link.bodyA.id, link.bodyB.id));
      }
    },
    afterStep() {
      const pairs = new Set(), events = [];
      world.collisionMatrixTick();
      world.contacts.length = 0;
      for (const contacts of current.values()) {
        for (const c of contacts) {
          if (!allowed(c.bi, c.bj) || c.bi.world !== world || c.bj.world !== world) continue;
          world.contacts.push(c);
          world.collisionMatrix.set(c.bi,c.bj,true);
          const pair = key(c.bi.id, c.bj.id);
          if (!activePairs.has(pair) && !pairs.has(pair)) events.push(c);
          pairs.add(pair);
        }
      }
      activePairs = pairs;
      for (const contact of events) {
        const {bi, bj} = contact;
        bi.dispatchEvent({type: 'collide', body: bj, contact});
        bj.dispatchEvent({type: 'collide', body: bi, contact});
      }
    },
    dispose() {
      physics.SetContactListener(J.NULL);
      J.destroy(listener);
      current.clear(); activePairs.clear(); pool.length = 0;
    }
  };
}
