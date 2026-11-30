import R from '../vendor/rapier/rapier.mjs';

let initialization;
export function initPhysics() {return initialization ??= R.init();}
export const engineVersion = () => R.version();
const v = ([x,y,z]) => ({x,y,z});
const q = ([x,y,z,w]) => ({x,y,z,w});
const zero = {x:0,y:0,z:0}, identity = {...zero,w:1};
const dot = (a,b) => a.x*b.x+a.y*b.y+a.z*b.z;
const scaled = (a,s) => ({x:a.x*s,y:a.y*s,z:a.z*s});
const minus = (a,b) => ({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
function product(a,b) {
  return {x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y, y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,
    z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w, w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z};
}
const inverse = a => ({x:-a.x,y:-a.y,z:-a.z,w:a.w});
const rotated = (r,a) => product(product(r,{...a,w:0}),inverse(r));

function colliderFor(s) {
  if (s.kind === 'plane') return new R.ColliderDesc(new R.HalfSpace({x:0,y:0,z:1}));
  if (s.kind === 'box') return R.ColliderDesc.cuboid(...s.half);
  if (s.kind === 'hull') {
    const desc=R.ColliderDesc.convexHull(Float32Array.from(s.vertices.flat()));
    if (desc) return desc;
  }
  throw Error('Forma física no válida: '+s.kind);
}

// Body and joint IDs belong to this adapter. Collider and WASM handles stay here.
export function createPhysics({gravity=[0,-9.8,0],friction=.38,restitution=.12,hz=60}={}) {
  const world=new R.World(v(gravity));
  world.timestep=1/hz;
  const bodies=[], initial=[], joints=[], belts=new Map();
  function body(id) {return bodies[id];}
  function addBody(type, p, rotation=[0,0,0,1], asleep=false) {
    const desc=type.kind==='dynamic'?R.RigidBodyDesc.dynamic():
      type.kind==='kinematic'?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.fixed();
    desc.setTranslation(...p).setRotation(q(rotation)).setSleeping(asleep);
    if (type.kind==='dynamic') {
      if (type.canSleep===false) desc.setCanSleep(false);
      // Cannon's damping is exponential per second. Rapier uses a rate.
      desc.setLinearDamping(-Math.log1p(-(type.linearDamping??0)));
      desc.setAngularDamping(-Math.log1p(-(type.angularDamping??0)));
      if (type.inertia) desc.setAdditionalMassProperties(type.mass,zero,v(type.inertia),identity);
    }
    const b=world.createRigidBody(desc), id=bodies.length;
    bodies.push(b); b.userData=id; initial.push({p:v(p),q:q(rotation)});
    for (const s of type.shapes) {
      const c=colliderFor(s).setTranslation(...(s.p??[0,0,0])).setRotation(q(s.q??[0,0,0,1]));
      c.setFriction(type.friction??friction).setRestitution(type.restitution??restitution);
      if (type.inertia) c.setDensity(0);
      else if (type.mass != null && type.shapes.length===1) c.setMass(type.mass);
      world.createCollider(c,b);
    }
    if (asleep) b.sleep();
    return id;
  }
  function hinge(spec) {
    const d=R.JointData.revoluteWithAxes(v(spec.anchorA),v(spec.anchorB),v(spec.axisA),v(spec.axisB));
    const j=world.createImpulseJoint(d,body(spec.a),body(spec.b),true);
    j.setContactsEnabled(false);
    return j;
  }
  function fixed(a,b,anchorA,anchorB) {
    const aligned=product(inverse(body(b).rotation()),body(a).rotation());
    const d=R.JointData.fixed(v(anchorA),identity,v(anchorB),aligned);
    const j=world.createImpulseJoint(d,body(a),body(b),true);
    j.setContactsEnabled(false);
    return j;
  }
  function contacts(id, visit) {
    const b=body(id);
    for (let i=0;i<b.numColliders();i++) {
      const c=b.collider(i);
      world.contactPairsWith(c,other=>world.contactPair(c,other,(m,flipped)=>{
        // A persistent solver manifold may retain its initial predictive
        // distance after a falling cube has landed. Check the current solids.
        if (!m.numSolverContacts() || !c.contactCollider(other,.001)) return;
        const normal=scaled(m.normal(),flipped?-1:1);
        let count=0, impulse=0, x=0,y=0,z=0;
        for (let k=0;k<m.numContacts();k++) impulse+=m.contactImpulse(k);
        for (let k=0;k<m.numSolverContacts();k++) {
          const p=m.solverContactPoint(k);
          if (p) {x+=p.x;y+=p.y;z+=p.z;count++;}
        }
        if (count) visit({other:other.parent().userData,normal,point:{x:x/count,y:y/count,z:z/count},impulse});
      }));
    }
  }
  function driveSurface(id, {speed,traction}) {
    const base=body(id), rotation=base.rotation();
    const up=rotated(rotation,{x:0,y:1,z:0}), forward=rotated(rotation,{x:1,y:0,z:0});
    contacts(id,({other,normal,point,impulse})=>{
      const load=body(other);
      if (!load.isDynamic() || dot(normal,up)<.85 || impulse<=0) return;
      const relative=minus(load.velocityAtPoint(point),base.velocityAtPoint(point));
      const error=minus(scaled(forward,speed),minus(relative,scaled(normal,dot(relative,normal))));
      const magnitude=Math.hypot(error.x,error.y,error.z);
      if (magnitude<1e-6) return;
      const push=scaled(error,Math.min(load.mass(),traction*impulse/magnitude));
      load.applyImpulseAtPoint(push,point,true);
      if (base.isDynamic()) base.applyImpulseAtPoint(scaled(push,-1),point,true);
    });
  }
  return {
    addBody,
    addHinge(spec) {return joints.push({spec,raw:hinge(spec),braked:false})-1;},
    drive(i,speed,torque) {
      const {raw,braked}=joints[i];
      if (braked) throw Error('Motor frenado');
      raw.configureMotorVelocity(-speed,1e5); // Cannon target is omegaA minus omegaB.
      raw.setMotorMaxForce(torque); // N·m on an angular DOF, independent of dt.
      raw.body1().wakeUp(); raw.body2().wakeUp();
    },
    brake(i,engaged) {
      const j=joints[i], s=j.spec;
      if (j.braked===engaged) return;
      world.removeImpulseJoint(j.raw,true);
      j.raw=engaged?fixed(s.a,s.b,s.anchorA,s.anchorB):hinge(s);
      j.braked=engaged;
    },
    lock(a,b,anchorA=[0,0,0],anchorB=[0,0,0]) {
      return joints.push({raw:fixed(a,b,anchorA,anchorB)})-1;
    },
    release(i) {world.removeImpulseJoint(joints[i].raw,true);joints[i]=null;},
    moveAnchor(i,p) {body(i).setNextKinematicTranslation(v(p));},
    pose(i) {const b=body(i);return {p:b.translation(),q:b.rotation()};},
    angular(i) {return body(i).angvel();}, velocity(i) {return body(i).linvel();},
    sleeping(i) {return body(i).isSleeping();}, sleep(i) {body(i).sleep();},
    impulse(i,force) {body(i).applyImpulse(v(force),true);},
    twist(i,impulse) {body(i).applyTorqueImpulse(v(impulse),true);},
    ray(origin,direction,max) {
      const hit=world.castRay(new R.Ray(v(origin),v(direction)),max,true);
      return hit?{id:hit.collider.parent().userData,distance:hit.timeOfImpact}:null;
    },
    overlap(p,half) {
      const ids=new Set();
      world.intersectionsWithShape(v(p),identity,new R.Cuboid(...half),c=>{ids.add(c.parent().userData);return true;});
      return [...ids];
    },
    contacts,
    belt(i,speed,traction=.7) {
      const b=body(i);
      if (b.numColliders()!==1) throw Error('La banda requiere su propia superficie');
      const c=b.collider(0);
      const old=belts.get(i)??{friction:c.friction(),rule:c.frictionCombineRule()};
      if (!speed) {
        c.setFriction(old.friction); c.setFrictionCombineRule(old.rule); belts.delete(i);
      } else {
        belts.set(i,{...old,speed,traction});
        c.setFriction(0); c.setFrictionCombineRule(R.CoefficientCombineRule.Min);
        contacts(i,({other})=>body(other).wakeUp());
      }
    },
    reset(i) {
      const b=body(i), state=initial[i];
      b.setTranslation(state.p,true);b.setRotation(state.q,true);b.setLinvel(zero,true);b.setAngvel(zero,true);
    },
    jointCount() {return world.impulseJoints.len();},
    step() {
      for (const [id,belt] of belts) driveSurface(id,belt);
      world.step();
    },
    dispose() {world.free();}
  };
}
