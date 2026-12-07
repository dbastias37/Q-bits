// Q-bits' patched Cannon solver clamps accumulated impulse. Jolt motors take
// force or torque per second. The conversion therefore uses the actual substep.
export function createConstraints({J, C, world, physics, guardCallback, native, motorImpulse, solverBudget, hingeIterations, coldStartBodies, scale = 1}) {
  const records = new Map();
  let releasedArticulation = false, stepListener;
  const activeMotors = [];
  const vec = new J.Vec3(), point = new J.RVec3();
  const dot = (a, b) => a.x*b.x + a.y*b.y + a.z*b.z;
  const pair = (a, b) => a.id < b.id ? a.id + ':' + b.id : b.id + ':' + a.id;
  const toLocal = (body, vector) => body.vectorToLocalFrame(vector);

  function put(settings, field, v) {
    vec.Set(v.x, v.y, v.z);
    settings[field] = vec;
  }
  function anchor(settings, field, v, raw) {
    const com = raw.GetShape().GetCenterOfMass();
    point.Set(v.x*scale-com.GetX(), v.y*scale-com.GetY(), v.z*scale-com.GetZ());
    settings[field] = point;
  }
  function add(settings, bodyA, bodyB, type) {
    try {
      const a = native(bodyA), b = native(bodyB);
      const constraint = settings.Create(a, b);
      if (!J.getPointer(constraint)) throw Error('Jolt no pudo crear la restricción.');
      physics.AddConstraint(constraint);
      return {handle: J.castObject(constraint, type), bodyA, bodyB};
    } finally { J.destroy(settings); }
  }
  function remove(record) {
    if (record.articulatedGrip) releasedArticulation = true;
    for (const item of record.items) physics.RemoveConstraint(item.handle);
  }
  function createHinge(joint, brake) {
    const s = new J.HingeConstraintSettings();
    s.mSpace = J.EConstraintSpace_LocalToBodyCOM;
    anchor(s, 'mPoint1', joint.pivotA, native(joint.bodyA));
    anchor(s, 'mPoint2', joint.pivotB, native(joint.bodyB));
    put(s, 'mHingeAxis1', joint.axisA); put(s, 'mHingeAxis2', joint.axisB);
    const normal = new C.Vec3(), spare = new C.Vec3();
    joint.axisA.tangents(normal, spare); normal.normalize();
    put(s, 'mNormalAxis1', normal);
    const other = toLocal(joint.bodyB, joint.bodyA.vectorToWorldFrame(normal));
    const projected = other.vsub(joint.axisB.scale(dot(other,joint.axisB)));
    if (projected.lengthSquared() < 1e-12) joint.axisB.tangents(projected, spare);
    projected.normalize(); put(s, 'mNormalAxis2', projected);
    if (brake) {
      // A stopped rotor pins only twist. Build its two perpendicular reference
      // vectors into the local frames and set a zero-width limit around that
      // physical angle. Other joints can still carry full loads in native Jolt.
      const localA = toLocal(joint.bodyA, brake.axisA);
      const localB = toLocal(joint.bodyB, brake.axisB).cross(joint.axisB);
      localA.normalize(); localB.normalize();
      put(s, 'mNormalAxis1', localA); put(s, 'mNormalAxis2', localB);
      s.mLimitsMin = 0; s.mLimitsMax = 0;
    }
    return add(s, joint.bodyA, joint.bodyB, J.HingeConstraint);
  }

  function angularRows(joint) {
    return joint.equations.filter(e => e instanceof C.RotationalEquation);
  }
  function createGrip(joint, rows) {
    const s = new J.SixDOFConstraintSettings();
    s.mSpace = J.EConstraintSpace_LocalToBodyCOM;
    // Jolt differentiates body 1's moving translation axes at the target
    // point. Keep those axes on the hand so the dynamic part receives its
    // impulse at its actual local pivot, as in Cannon PointToPoint.
    anchor(s, 'mPosition1', joint.pivotB, native(joint.bodyB));
    anchor(s, 'mPosition2', joint.pivotA, native(joint.bodyA));
    if (rows.length === 3) {
      put(s, 'mAxisX1', toLocal(joint.bodyB, rows[2].axisB));
      put(s, 'mAxisY1', toLocal(joint.bodyB, rows[0].axisB));
      put(s, 'mAxisX2', toLocal(joint.bodyA, rows[0].axisA));
      put(s, 'mAxisY2', toLocal(joint.bodyA, rows[1].axisA));
    }
    for (let axis=0; axis<6; ++axis) s.MakeFreeAxis(axis);
    return add(s, joint.bodyB, joint.bodyA, J.SixDOFConstraint);
  }
  function createGear(eq) {
    const s = new J.GearConstraintSettings();
    s.mSpace = J.EConstraintSpace_LocalToBodyCOM;
    put(s, 'mHingeAxis1', toLocal(eq.bi, eq.axisA));
    put(s, 'mHingeAxis2', toLocal(eq.bj, eq.axisB));
    // Cannon's velocity row is dot(wA, axisA) - dot(wB, axisB) = 0.
    s.mRatio = -1;
    return add(s, eq.bi, eq.bj, J.GearConstraint);
  }
  function rowSettings(settings, eq, dt, rotation) {
    const factor = (rotation ? scale*scale : scale) / dt;
    if (rotation) {
      settings.mMinTorqueLimit = eq.minForce * factor;
      settings.mMaxTorqueLimit = eq.maxForce * factor;
    } else {
      settings.mMinForceLimit = eq.minForce * factor;
      settings.mMaxForceLimit = eq.maxForce * factor;
    }
    // Match the row bias a and softness eps used in this very step.
    const spring = settings.mSpringSettings;
    const unit = rotation ? scale*scale : 1;
    spring.mMode = J.ESpringMode_StiffnessAndDamping;
    spring.mStiffness = eq.a * unit/(dt*eq.eps);
    spring.mDamping = Math.max(0,1-dt*eq.a) * unit/(dt*eq.eps);
  }
  function gripMotor(joint, record, rows, dt) {
    const grip = record.items[0].handle;
    const equations = [joint.equationX, joint.equationY, joint.equationZ, ...rows];
    for (let axis=0; axis<equations.length; ++axis) {
      const eq = equations[axis];
      if (eq.enabled) rowSettings(grip.GetMotorSettings(axis), eq, dt, axis >= 3);
      grip.SetMotorState(axis, eq.enabled ? J.EMotorState_Position : J.EMotorState_Off);
    }
  }
  function hingeMotor(joint, record, auxiliaryBrake, dt) {
    const hinge = record.items[0].handle, motor = joint.motorEquation;
    const stop = joint.stopBrake?.equation;
    const brake = auxiliaryBrake?.enabled ? auxiliaryBrake : stop?.enabled ? stop : null;
    if (brake) {
      hinge.SetMotorState(J.EMotorState_Off);
    } else if (motor.enabled) {
      const settings = hinge.GetMotorSettings();
      settings.mMinTorqueLimit = -motor.maxForce * scale*scale/dt;
      settings.mMaxTorqueLimit = -motor.minForce * scale*scale/dt;
      hinge.SetMotorState(J.EMotorState_Velocity);
      hinge.SetTargetAngularVelocity(-motor.targetVelocity);
    } else hinge.SetMotorState(J.EMotorState_Off);
  }

  function syncMotorMeter(steps) {
    if (motorImpulse && steps > 1 && activeMotors.length) {
      if (stepListener) return;
      stepListener = new J.PhysicsStepListenerJS();
      stepListener.OnStep = guardCallback(pointer => {
        const context = J.wrapPointer(pointer,J.PhysicsStepListenerContext);
        if (context.mIsFirstStep) return;
        // At the start of the next substep the previous motor impulse is
        // complete. The last one is collected after the native update returns.
        for (const r of activeMotors) r.partialImpulse += r.items[0].handle.GetTotalLambdaMotor();
      });
      physics.AddStepListener(stepListener);
    } else if (stepListener) {
      physics.RemoveStepListener(stepListener); J.destroy(stepListener); stepListener = null;
    }
  }
  function sync(dt, minimumHz = 0) {
    activeMotors.length = 0;
    let heldChain = false, contactBodies, contactSteps = 1;
    const auxiliary = new Map(), wanted = new Set(world.constraints);
    for (const [joint, record] of records) if (!wanted.has(joint)) {
      remove(record); records.delete(joint);
    }
    for (const joint of wanted) {
      joint.update();
      if (!(joint instanceof C.PointToPointConstraint) &&
          joint.equations.length === 1 && joint.equations[0] instanceof C.RotationalEquation)
        auxiliary.set(pair(joint.bodyA,joint.bodyB), joint.equations[0]);
    }
    const hinges = new Set();
    // Native Jolt uses position and velocity iterations. Keep the extra work
    // inside the same small articulated scenes the game already refines.
    const rowCount = world.contacts.length*3 + world.constraints.reduce((n, c) => n+c.equations.length, 0);
    const budget = solverBudget?.(dt,rowCount) || 0;
    for (const joint of wanted) {
      let record = records.get(joint);
      if (joint.bodyA.invMass === 0 && joint.bodyB.invMass === 0 &&
          !joint.equations.some(eq => eq.bi.invMass || eq.bj.invMass)) {
        if (record) { remove(record); records.delete(joint); }
        // Neither body accepts impulse. The logical joint and its motor
        // command remain available to the game's stall/timeout detector.
        if(joint instanceof C.HingeConstraint) hinges.add(pair(joint.bodyA,joint.bodyB));
        continue;
      }
      if (joint instanceof C.HingeConstraint) {
        const key = pair(joint.bodyA, joint.bodyB);
        hinges.add(key);
        const brake = auxiliary.get(key) || (joint.stopBrake?.equation.enabled ? joint.stopBrake.equation : null);
        if (!record || record.brake !== brake) {
          if (record) { remove(record); records.delete(joint); }
          record = {items:[createHinge(joint, brake)], brake}; records.set(joint,record);
        }
        // Removing the hand resets the gameplay velocities. Let the remaining
        // hinges finish that first unloaded solve at their previous precision,
        // so their warm-start impulses cancel before ordinary iterations resume.
        const hingeBudget = Math.max(budget, hingeIterations?.get(joint) || 0);
        if (record.budget !== hingeBudget && !(releasedArticulation && record.budget > hingeBudget)) {
          const hinge = record.items[0].handle;
          hinge.SetNumVelocityStepsOverride(hingeBudget);
          hinge.SetNumPositionStepsOverride(Math.ceil(hingeBudget/4));
          record.budget = hingeBudget;
        }
        hingeMotor(joint, record, auxiliary.get(key), dt);
        if (motorImpulse && joint.motorEquation.enabled && !record.brake) {
          record.motor = joint.motorEquation; record.partialImpulse = 0; activeMotors.push(record);
        }
      } else if (joint instanceof C.PointToPointConstraint) {
        const rows = angularRows(joint);
        const signature = [joint.pivotA.x,joint.pivotA.y,joint.pivotA.z,
          joint.pivotB.x,joint.pivotB.y,joint.pivotB.z,rows.length].join(',');
        if (record?.signature !== signature) {
          if (record) { remove(record); records.delete(joint); }
          record = {items:[createGrip(joint, rows)],signature}; records.set(joint,record);
        }
        gripMotor(joint, record, rows, dt);
        // A moving hand supplies a new angular target every game tick.
        // Carrying the previous motor impulse into that solve biases a
        // loaded wrist, especially when other contacts fill the solve budget.
        if (rows.some(eq => eq.enabled)) record.items[0].handle.ResetWarmStart();
        // A fast hand increases positional response without increasing its
        // force cap. Resolve contact at that rate near obstacles.
        if (joint.qbitsGrabSpeed > contactSteps) {
          if (!contactBodies) {
            contactBodies = new Set();
            for (const c of world.contacts) if (c.enabled) { contactBodies.add(c.bi); contactBodies.add(c.bj); }
          }
          if (contactBodies.has(joint.bodyA)) contactSteps = Math.ceil(joint.qbitsGrabSpeed);
        }
        record.articulatedGrip = rows.length === 3 && joint.bodyB.type === C.Body.KINEMATIC && rows.some(eq => eq.enabled);
        if (record.articulatedGrip) heldChain = true;
      } else if (joint.equations.every(eq => eq instanceof C.RotationalMotorEquation)) {
        if (!record) {
          record = {items:[]}; records.set(joint,record);
          for (const eq of joint.equations) record.items.push(createGear(eq));
        }
        joint.equations.forEach((eq,i) => record.items[i].handle.SetEnabled(eq.enabled));
      } else if (!auxiliary.has(pair(joint.bodyA,joint.bodyB))) {
        throw Error('La restricción personalizada no tiene traducción a Jolt.');
      }
    }
    // Cannon starts its projected-impulse rows at zero each tick. On a
    // flying arm, a cached joint impulse draws spurious torque/current at
    // reversals, starving the carrier of thrust. Reset only that mechanism.
    const airborne = coldStartBodies?.();
    if (airborne) for (const record of records.values()) {
      for (const item of record.items) {
        if (airborne.has(item.bodyA) || airborne.has(item.bodyB)) item.handle.ResetWarmStart();
      }
    }
    for (const key of auxiliary.keys()) if (!hinges.has(key))
      throw Error('El freno angular requiere su bisagra.');
    // A manual grip can transmit the inertia of a full chain through a small
    // wrist. While it is held, subdivide the native world update at Q-bits'
    // original 240 Hz precision. Gameplay and the JS clock still tick once.
    releasedArticulation = false;
    const requestedHz = Math.max(minimumHz,heldChain ? 240 : 0);
    const steps = Math.max(contactSteps,Math.ceil(dt * requestedHz - 1e-8));
    syncMotorMeter(steps);
    return steps;
  }
  return {
    sync,
    afterStep() {
      for (const record of activeMotors) {
        const motor = record.motor;
        // WASM f32 can round a saturated cap above the f64 torque budget.
        const impulse = -(record.partialImpulse + record.items[0].handle.GetTotalLambdaMotor())/(scale*scale);
        motorImpulse(motor, Math.max(motor.minForce,Math.min(motor.maxForce,impulse)));
      }
    },
    detachBody(body) {
      for (const [joint, record] of records) if (record.items.some(item => item.bodyA === body || item.bodyB === body)) {
        remove(record); records.delete(joint);
      }
    },
    dispose() {
      syncMotorMeter(1);
      for (const record of records.values()) remove(record);
      records.clear(); J.destroy(vec); J.destroy(point);
    }
  };
}
