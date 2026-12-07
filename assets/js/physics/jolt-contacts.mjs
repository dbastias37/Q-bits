// Jolt reports native contacts while bodies are locked. Copy the manifold here
// and deliver the game's JS events only after native Step has returned.
export function createContacts({J, C, world, physics, guardCallback, lookupNative, native, bodyInterface, readVector, contactPolicy, pairPolicy, internalContact, scale = 1}) {
  const listener = new J.ContactListenerJS();
  const disabled = new Set(), waking = new Set();
  const constrained = new Set();
  const current = new Map();
  let activePairs = new Set(world.contacts.map(c => key(c.bi.id,c.bj.id)));
  let stepSeconds = 0;
  const pool = [];
  const coordinates = new Float64Array(15);

  function key(a, b) {
    const lo = Math.min(a,b), hi = Math.max(a,b);
    return hi < 0x4000000 ? hi*(hi+1)/2+lo : lo+':'+hi;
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
      (b.collisionFilterGroup & a.collisionFilterMask) !== 0 && (!disabled.size || !disabled.has(key(a.id,b.id)));
  }

  listener.OnContactValidate = guardCallback((p1, p2) => {
    const a = lookupNative(p1)?.source, b = lookupNative(p2)?.source;
    return allowed(a, b) ? J.ValidateResult_AcceptAllContactsForThisBodyPair :
      J.ValidateResult_RejectAllContactsForThisBodyPair;
  }, J.ValidateResult_RejectAllContactsForThisBodyPair);

  function manifoldKey(a, subA, b, subB) {
    return a + ':' + subA + '/' + b + ':' + subB;
  }

  function centeredFloorImpact(body,shape,normal) {
    if (body.type!==C.Body.DYNAMIC || constrained.has(body) || body.shapes.length!==1 || shape?.type!==C.Shape.types.BOX ||
        body.shapeOffsets[0].norm2()!==0 || body.angularVelocity.norm2()>1e-15 || body.torque.norm2()>1e-15) return false;
    const thrust=body.force.dot(normal);
    if (body.force.norm2()-thrust*thrust>1e-12) return false;
    const speed=body.velocity.dot(normal);
    if (body.velocity.norm2()-speed*speed>1e-12 || Math.abs(speed)<.35) return false;
    const local=body.shapeOrientations[0].conjugate().vmult(body.vectorToLocalFrame(normal));
    return Math.max(Math.abs(local.x),Math.abs(local.y),Math.abs(local.z))>1-1e-10;
  }
  // Jolt chooses its active constraints before it adds bodies awakened by a
  // collision. For an overlap or an incoming hit within this step, wake
  // the connected dynamic bodies together so the hinge shares that impulse.
  const sleepingLinks = new Map(), movers = new Map();
  let impactQuery, queryTargets, castTarget;
  // A fast incoming body can cover the whole gap within one 60 Hz step.
  // Confirm the sweep against the parked body's actual shapes before waking its joints.
  function reachesLink(mover, link, q) {
    if (mover.velocity.norm2() === 0) return false;
    const raw = native(mover), target = native(link);
    const v = raw.GetLinearVelocity();
    q.travel.Set(v.GetX()*stepSeconds, v.GetY()*stepSeconds, v.GetZ()*stepSeconds);
    const cast = new J.RShapeCast(raw.GetShape(), q.scale, raw.GetCenterOfMassTransform(), q.travel);
    castTarget = target.GetID().GetIndexAndSequenceNumber();
    try {
      q.castHits.Reset();
      physics.GetNarrowPhaseQuery().CastShape(cast,q.castSettings,q.origin,q.castHits,q.broad,q.layer,q.body,q.shape);
      const hits = q.castHits.mHits;
      for (let i=0; i<hits.size(); i++) {
        const hit = hits.at(i);
        if (shapeAt(mover,raw,hit.mSubShapeID1)?.collisionResponse &&
            shapeAt(link,target,hit.mSubShapeID2)?.collisionResponse) return true;
      }
      return false;
    } finally {
      castTarget = undefined;
      J.destroy(cast);
    }
  }
  function activateImpactIslands() {
    sleepingLinks.clear(); movers.clear();
    if (!constrained.size) return;
    for (const body of constrained) {
      if (body.type === C.Body.DYNAMIC && body.sleepState === C.Body.SLEEPING && body.allowSleep &&
          body.collisionResponse && !body.qbitsContactWake)
        sleepingLinks.set(native(body).GetID().GetIndexAndSequenceNumber(), body);
    }
    if (!sleepingLinks.size) return;
    let maxSpeed2 = 0;
    for (const body of world.bodies) {
      if (body.type !== C.Body.STATIC && body.sleepState === C.Body.AWAKE && body.collisionResponse &&
          body.velocity.norm2()+body.angularVelocity.norm2() >= 2*body.sleepSpeedLimit**2) {
        movers.set(native(body).GetID().GetIndexAndSequenceNumber(), body);
        maxSpeed2 = Math.max(maxSpeed2,body.velocity.norm2());
      }
    }
    if (!movers.size) return;
    // Query the smaller set so a single parked rotor costs two queries even
    // in a room full of moving parts, and one projectile costs only one.
    const fromSleepers = sleepingLinks.size < movers.size;
    const sources = fromSleepers ? sleepingLinks : movers;
    queryTargets = fromSleepers ? movers : sleepingLinks;
    let wake;
    for (const source of sources.values()) {
      // Use Jolt's own narrowphase for transformed compound shapes. Merely
      // passing near a parked mechanism must not interrupt its rest.
      if (!impactQuery) {
        const filter = new J.BodyFilterJS();
        filter.ShouldCollide = ptr => {
          const id = J.wrapPointer(ptr,J.BodyID).GetIndexAndSequenceNumber();
          return castTarget === undefined ? queryTargets.has(id) : id === castTarget;
        };
        filter.ShouldCollideLocked = () => true;
        impactQuery = {settings:new J.CollideShapeSettings(), hits:new J.CollideShapeAllHitCollisionCollector(),
          castSettings:new J.ShapeCastSettings(), castHits:new J.CastShapeAllHitCollisionCollector(), travel:new J.Vec3(),
          scale:new J.Vec3(1,1,1), origin:new J.RVec3(), broad:new J.BroadPhaseLayerFilter(),
          layer:new J.ObjectLayerFilter(), body:filter, shape:new J.ShapeFilter()};
      }
      const q = impactQuery, raw = native(source);
      q.settings.mMaxSeparationDistance = stepSeconds*Math.sqrt(fromSleepers ? maxSpeed2 : source.velocity.norm2())*scale;
      q.hits.Reset();
      physics.GetNarrowPhaseQuery().CollideShape(raw.GetShape(), q.scale, raw.GetCenterOfMassTransform(),
        q.settings, q.origin, q.hits, q.broad, q.layer, q.body, q.shape);
      const hits = q.hits.mHits;
      for (let i=0; i<hits.size(); i++) {
        const hit = hits.at(i), other = queryTargets.get(hit.mBodyID2.GetIndexAndSequenceNumber());
        if (!allowed(source,other)) continue;
        if (hit.mPenetrationDepth <= 0) {
          const mover=fromSleepers?other:source, link=fromSleepers?source:other;
          if (!wake?.has(link) && reachesLink(mover,link,q)) (wake ||= new Set()).add(link);
          continue;
        }
        if (shapeAt(source,raw,hit.mSubShapeID1)?.collisionResponse &&
            shapeAt(other,native(other),hit.mSubShapeID2)?.collisionResponse) (wake ||= new Set()).add(fromSleepers ? source : other);
      }
    }
    if (!wake) return;
    for (const body of wake) {
      bodyInterface.ActivateBody(native(body).GetID());
      for (const joint of world.constraints) {
        const other = joint.bodyA === body ? joint.bodyB : joint.bodyB === body ? joint.bodyA : null;
        if (other?.type === C.Body.DYNAMIC && other.sleepState === C.Body.SLEEPING &&
            joint.equations.some(row => row.enabled)) wake.add(other);
      }
    }
  }
  function contactWake(sleeper, other, contact) {
    if (sleeper.sleepState !== C.Body.SLEEPING || !sleeper.allowSleep ||
        other.type === C.Body.STATIC || other.sleepState !== C.Body.AWAKE) return;
    const speed2 = other.velocity.norm2()+other.angularVelocity.norm2();
    if (speed2 >= 2*other.sleepSpeedLimit**2 &&
        (!sleeper.qbitsContactWake || sleeper.qbitsContactWake(other,contact))) waking.add(sleeper);
  }

  function copyContact(p1, p2, pManifold, pSettings) {
    const recordA = lookupNative(p1), recordB = lookupNative(p2);
    const rawA = recordA.body, rawB = recordB.body;
    const idA = recordA.nativeId, idB = recordB.nativeId;
    const a = recordA.source, b = recordB.source;
    const settings = J.wrapPointer(pSettings, J.ContactSettings);
    if (!allowed(a, b)) { settings.mIsSensor = true; return; }
    const manifold = J.wrapPointer(pManifold, J.ContactManifold);
    const subA = manifold.mSubShapeID1, subB = manifold.mSubShapeID2;
    const si = shapeAt(a, rawA, subA), sj = shapeAt(b, rawB, subB);
    const matA = si?.material || a.material, matB = sj?.material || b.material;
    const shapePair = si?.material && sj?.material && world.getContactMaterial(si.material, sj.material);
    const bodyPair = !shapePair && a.material && b.material && world.getContactMaterial(a.material, b.material);
    const pair = shapePair || bodyPair || world.defaultContactMaterial;
    settings.mCombinedFriction = matA?.friction >= 0 && matB?.friction >= 0 ?
      matA.friction * matB.friction : pair.friction;
    settings.mCombinedRestitution = matA?.restitution >= 0 && matB?.restitution >= 0 ?
      matA.restitution * matB.restitution : pair.restitution;
    pairPolicy?.(a,b,settings,si,sj);
    const response = !!(a.collisionResponse && b.collisionResponse && si?.collisionResponse && sj?.collisionResponse);
    settings.mIsSensor = !response;
    const manifoldId = manifoldKey(idA, subA.GetValue(), idB, subB.GetValue());
    const contacts = current.get(manifoldId) || [];
    const heap = J.HEAPF32;
    readVector(manifold.mWorldSpaceNormal,coordinates,0,3,heap);
    readVector(rawA.GetPosition(),coordinates,3,3,heap);
    readVector(rawB.GetPosition(),coordinates,6,3,heap);
    const nx=coordinates[0], ny=coordinates[1], nz=coordinates[2];
    const ax=coordinates[3], ay=coordinates[4], az=coordinates[5];
    const bx=coordinates[6], by=coordinates[7], bz=coordinates[8];
    const count = manifold.mRelativeContactPointsOn1.size();
    let written = 0, hidden = count > 0;
    for (let i = 0; i < count; ++i) {
      readVector(manifold.GetWorldSpaceContactPointOn1(i),coordinates,9,3,heap);
      readVector(manifold.GetWorldSpaceContactPointOn2(i),coordinates,12,3,heap);
      const x=coordinates[9], y=coordinates[10], z=coordinates[11];
      const u=coordinates[12], v=coordinates[13], w=coordinates[14];
      const separation = ((u-x)*nx + (v-y)*ny + (w-z)*nz) / scale;
      const contact = contacts[written] || pool.pop() || new C.ContactEquation(a, b);
      contact.bi = a; contact.bj = b; contact.si = si; contact.sj = sj;
      contact.ni.set(nx, ny, nz);
      contact.ri.set((x-ax)/scale, (y-ay)/scale, (z-az)/scale);
      contact.rj.set((u-bx)/scale, (v-by)/scale, (w-bz)/scale);
      // Reject the internal side of a plate even when a neighboring point
      // is only speculative. Its premature normal impulse can block a seam.
      hidden = hidden && !!internalContact?.(contact);
      // The linear cast may reflect both bodies before intersecting their
      // endpoint poses. Publish a speculative point only when its closing
      // speed actually sweeps across the measured gap within this substep.
      // A stationary near miss (especially a sensor) remains separated.
      if (separation > 1e-6) {
        let travel=contact.getImpactVelocityAlongNormal()*stepSeconds;
        // The facade still has the pre-step velocity. A resting articulated
        // support can carry load when gravity alone closes its small floor gap.
        if (si?.type===C.Shape.types.PLANE && b.invMass && constrained.has(b))
          travel-=.5*world.gravity.dot(contact.ni)*stepSeconds*stepSeconds;
        else if (sj?.type===C.Shape.types.PLANE && a.invMass && constrained.has(a))
          travel+=.5*world.gravity.dot(contact.ni)*stepSeconds*stepSeconds;
        if (!response || travel < separation) {
          if (contacts[written] !== contact) pool.push(contact);
          continue;
        }
      }
      contact.enabled = response;
      // A linear cast can reduce a perfectly centered plane/box impact to
      // one corner. The symmetric face's net torque about its center is zero.
      if (i===0 && response) {
        if (si?.type===C.Shape.types.PLANE && centeredFloorImpact(b,sj,contact.ni)) settings.mInvInertiaScale2=0;
        if (sj?.type===C.Shape.types.PLANE && centeredFloorImpact(a,si,contact.ni)) settings.mInvInertiaScale1=0;
      }
      contactPolicy?.(contact, stepSeconds, settings, written === 0);
      if (a.sleepState === C.Body.SLEEPING) contactWake(a,b,contact);
      if (b.sleepState === C.Body.SLEEPING) contactWake(b,a,contact);
      contacts[written++] = contact;
    }
    // Cannon computes zero solve mass/inertia for a body that remains asleep.
    if (a.sleepState === C.Body.SLEEPING && !waking.has(a) && !constrained.has(a))
      settings.mInvMassScale1 = settings.mInvInertiaScale1 = 0;
    if (b.sleepState === C.Body.SLEEPING && !waking.has(b) && !constrained.has(b))
      settings.mInvMassScale2 = settings.mInvInertiaScale2 = 0;
    if (hidden) {
      settings.mIsSensor = true;
      written = 0;
    }
    while (contacts.length > written) pool.push(contacts.pop());
    // Native settings cover the manifold, including material overrides that
    // were selected from its points. Publish the value the solver received.
    const restitution = settings.mCombinedRestitution;
    for (const c of contacts) c.restitution = restitution;
    if (written) current.set(manifoldId, contacts);
    else current.delete(manifoldId);
  }
  listener.OnContactAdded = listener.OnContactPersisted = guardCallback(copyContact);
  listener.OnContactRemoved = guardCallback(pointer => {
    const pair = J.wrapPointer(pointer, J.SubShapeIDPair);
    const id = manifoldKey(pair.GetBody1ID().GetIndexAndSequenceNumber(), pair.GetSubShapeID1().GetValue(),
      pair.GetBody2ID().GetIndexAndSequenceNumber(), pair.GetSubShapeID2().GetValue());
    const old = current.get(id);
    if (old) { for (const c of old) pool.push(c); current.delete(id); }
  });
  physics.SetContactListener(listener);

  return {
    shouldWake(body) { return waking.has(body) || constrained.has(body); },
    sync(dt) {
      waking.clear();
      stepSeconds = dt;
      disabled.clear(); constrained.clear();
      for (const link of world.constraints) {
        constrained.add(link.bodyA); constrained.add(link.bodyB);
        if (!link.collideConnected) disabled.add(key(link.bodyA.id, link.bodyB.id));
      }
      activateImpactIslands();
    },
    afterStep() {
      const pairs = new Set(), events = [];
      world.collisionMatrixTick();
      world.contacts.length = 0;
      for (const contacts of current.values()) {
        for (const c of contacts) {
          if (!allowed(c.bi, c.bj) || c.bi.world !== world || c.bj.world !== world) continue;
          world.contacts.push(c);
          const pair = key(c.bi.id, c.bj.id);
          if (!pairs.has(pair)) {
            world.collisionMatrix.set(c.bi,c.bj,true);
            if (!activePairs.has(pair)) events.push(c);
            pairs.add(pair);
          }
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
      if (impactQuery) for (const item of Object.values(impactQuery)) J.destroy(item);
      sleepingLinks.clear(); movers.clear();
      current.clear(); activePairs.clear(); pool.length = 0;
    }
  };
}
