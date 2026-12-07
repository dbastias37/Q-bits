// Q-bits' patched Cannon solver clamps accumulated impulse. Jolt motors take
// force or torque per second. The conversion therefore uses the actual substep.
export function createConstraints({J, C, world, physics, native, motorImpulse, solverBudget, scale = 1}) {
  const records = new Map();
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
    anchor(s, 'mPosition1', joint.pivotA, native(joint.bodyA));
    anchor(s, 'mPosition2', joint.pivotB, native(joint.bodyB));
    if (rows.length === 3) {
      // The game's lock keeps A.x perpendicular to B.y, A.y to B.z and
      // A.z to B.x. Recover its target frames even halfway through a grab.
      put(s, 'mAxisX1', toLocal(joint.bodyA, rows[0].axisA));
      put(s, 'mAxisY1', toLocal(joint.bodyA, rows[1].axisA));
      put(s, 'mAxisX2', toLocal(joint.bodyB, rows[2].axisB));
      put(s, 'mAxisY2', toLocal(joint.bodyB, rows[0].axisB));
    }
    for (let axis=0; axis<6; ++axis) s.MakeFreeAxis(axis);
    return add(s, joint.bodyA, joint.bodyB, J.SixDOFConstraint);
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
    // Recover the physical stiffness and damping time from the published
    // SPOOK parameters. For Q-bits rows these are set at its fixed timestep.
    const relaxation = eq.qbitsSpook?.relaxation ?? eq.b / (4*(1-eq.b));
    const stiffness = eq.qbitsSpook?.stiffness ?? 4/(eq.eps*dt*dt*(1+4*relaxation));
    const spring = settings.mSpringSettings;
    spring.mMode = J.ESpringMode_StiffnessAndDamping;
    spring.mStiffness = stiffness * (rotation ? scale*scale : 1);
    spring.mDamping = spring.mStiffness * relaxation * dt;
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

  function sync(dt) {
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
      if (joint instanceof C.HingeConstraint) {
        const key = pair(joint.bodyA, joint.bodyB);
        hinges.add(key);
        const brake = auxiliary.get(key) || (joint.stopBrake?.equation.enabled ? joint.stopBrake.equation : null);
        if (!record || record.brake !== brake) {
          if (record) { remove(record); records.delete(joint); }
          record = {items:[createHinge(joint, brake)], brake}; records.set(joint,record);
        }
        if (record.budget !== budget) {
          const hinge = record.items[0].handle;
          hinge.SetNumVelocityStepsOverride(budget);
          hinge.SetNumPositionStepsOverride(Math.ceil(budget/4));
          record.budget = budget;
        }
        hingeMotor(joint, record, auxiliary.get(key), dt);
      } else if (joint instanceof C.PointToPointConstraint) {
        const rows = angularRows(joint);
        const signature = [joint.pivotA.x,joint.pivotA.y,joint.pivotA.z,
          joint.pivotB.x,joint.pivotB.y,joint.pivotB.z,rows.length].join(',');
        if (record?.signature !== signature) {
          if (record) { remove(record); records.delete(joint); }
          record = {items:[createGrip(joint, rows)],signature}; records.set(joint,record);
        }
        gripMotor(joint, record, rows, dt);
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
    for (const key of auxiliary.keys()) if (!hinges.has(key))
      throw Error('El freno angular requiere su bisagra.');
  }
  return {
    sync,
    afterStep() {
      if (!motorImpulse) return;
      for (const [joint, record] of records) {
        const motor = joint.motorEquation;
        if (!motor?.enabled || record.brake) continue;
        // WASM f32 can round a saturated cap above the f64 torque budget.
        const impulse = -record.items[0].handle.GetTotalLambdaMotor()/(scale*scale);
        motorImpulse(motor, Math.max(motor.minForce,Math.min(motor.maxForce,impulse)));
      }
    },
    detachBody(body) {
      for (const [joint, record] of records) if (record.items.some(item => item.bodyA === body || item.bodyB === body)) {
        remove(record); records.delete(joint);
      }
    },
    dispose() {
      for (const record of records.values()) remove(record);
      records.clear(); J.destroy(vec); J.destroy(point);
    }
  };
}
