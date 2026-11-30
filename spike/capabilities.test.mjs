import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhysics,initPhysics} from './adapters/rapier.mjs';
await initPhysics();
const box=(kind,half=[.05,.05,.05],props={})=>({kind,shapes:[{kind:'box',half}],...props});
const cube=()=>box('dynamic',undefined,{mass:1});
const grounded={gravity:[0,-9.8,0],friction:.6,restitution:0};
const free={gravity:[0,0,0],restitution:0};
const steps=(w,n)=>{for(let i=0;i<n;i++) w.step();};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const qdot=(a,b)=>Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w);
function hinge(w,a,b) {
  return w.addHinge({a,b,anchorA:[0,0,0],anchorB:[0,0,0],axisA:[0,0,1],axisB:[0,0,1]});
}
function withWorld(spec,check) {
  const w=createPhysics(spec);
  try {check(w);} finally {w.dispose();}
}
for (const hz of [60,240]) {
  test('Bisagra motorizada y torque en N·m a '+hz+' Hz',()=>{
    withWorld({...free,hz},w=>{
      const a=w.addBody(box('fixed'),[0,0,0]);
      const b=w.addBody(box('dynamic',undefined,{mass:1,inertia:[1,1,1]}),[0,0,0]);
      const j=hinge(w,a,b);
      let prev=0;
      for(let i=0;i<hz;i++) {
        w.drive(j,15,.4);
        w.step();
        const speed=w.angular(b).z;
        assert.ok(Math.abs(speed-prev)*hz<=.4005,'El impulso de un paso supera torque × dt');
        prev=speed;
      }
      assert.ok(Math.abs(prev+.4)<.003,'Aceleración angular bajo carga conocida');
      for(let i=0;i<hz;i++) {w.drive(j,-1,4);w.step();}
      assert.ok(Math.abs(w.angular(b).z-1)<.005,'Invierte y alcanza la velocidad pedida');
    });
  });
  test('Freno pasivo sujeta la postura y permite trasladar el montaje a '+hz+' Hz',()=>{
    withWorld({...free,hz},w=>{
      const type=box('dynamic',undefined,{mass:1,inertia:[1,1,1]});
      const a=w.addBody(type,[0,0,0]), b=w.addBody(type,[0,0,0]),j=hinge(w,a,b);
      for(let cycle=0;cycle<3;cycle++) {
        w.drive(j,2,4);steps(w,hz/2);
        const angleBefore=w.pose(a).q.z*w.pose(b).q.w-w.pose(a).q.w*w.pose(b).q.z;
        w.brake(j,true);assert.equal(w.jointCount(),1);
        const x=w.pose(a).p.x;
        w.impulse(a,[1,0,0]);
        for(let i=0;i<hz/2;i++) {w.twist(b,[0,0,.2/hz]);w.step();}
        const p=w.pose(a),q=w.pose(b);
        const angleAfter=p.q.z*q.q.w-p.q.w*q.q.z;
        assert.ok(Math.abs(angleAfter-angleBefore)<.003);
        assert.ok(distance(p.p,q.p)<.001 && p.p.x>x+.1);
        w.brake(j,false);assert.equal(w.jointCount(),1);
      }
    });
  });
  test('Unión rígida y agarre con ancla cinemática a '+hz+' Hz',()=>{
    withWorld({...grounded,hz},w=>{
      const hand=w.addBody(box('kinematic'),[0,.5,0]), a=w.addBody(cube(),[0,.4,0]);
      const b=w.addBody(cube(),[.1,.4,0]);
      w.lock(a,b,[.05,0,0],[-.05,0,0]);
      const grip=w.lock(hand,a,[0,-.1,0]);
      const original=w.pose(b).q;
      for(let i=1;i<=hz;i++) {w.moveAnchor(hand,[.3*i/hz,.5+.2*i/hz,0]);w.step();}
      steps(w,8);
      assert.ok(distance(w.pose(a).p,{x:.3,y:.6,z:0})<.002);
      assert.ok(Math.abs(distance(w.pose(a).p,w.pose(b).p)-.1)<.001);
      assert.ok(qdot(original,w.pose(b).q)>.9999);
      w.release(grip);steps(w,hz/2);
      assert.equal(w.jointCount(),1);
      assert.ok(w.pose(a).p.y<0 && w.pose(b).p.y<0);
    });
  });
}
test('Rayo más cercano y solapamiento consultan el sólido físico',()=>{
  withWorld(free,w=>{
    const a=w.addBody(box('fixed'),[0,1,0]), b=w.addBody(box('fixed'),[0,2,0]);
    w.step();
    const hit=w.ray([0,0,0],[0,1,0],4);
    assert.equal(hit.id,a);assert.ok(Math.abs(hit.distance-.95)<1e-5);
    assert.equal(w.ray([1,0,0],[0,1,0],4),null);
    assert.deepEqual(w.overlap([0,2,0],[.03,.03,.03]),[b]);
    assert.deepEqual(w.overlap([0,1.5,0],[.03,.03,.03]),[]);
  });
});
test('El material del piso controla la distancia de deslizamiento',()=>{
  function slide(friction) {
    let x;
    withWorld(grounded,w=>{
      w.addBody(box('fixed',[10,.05,2],{friction}),[0,-.05,0]);
      const b=w.addBody(box('dynamic',[.09,.025,.09],{mass:1,friction:0}),[0,.025,0]);
      steps(w,60);w.impulse(b,[1,0,0]);steps(w,60);x=w.pose(b).p.x;
    });
    return x;
  }
  assert.ok(slide(0)>.95);assert.ok(slide(.9)<.24);
});
test('El sueño pertenece al cuerpo y un impulso lo despierta',()=>{
  withWorld(grounded,w=>{
    w.addBody(box('fixed',[3,.05,2]),[0,-.05,0]);
    const a=w.addBody(cube(),[0,.2,0]), b=w.addBody(cube(),[1,.2,0]);
    steps(w,240);assert.ok(w.sleeping(a) && w.sleeping(b));
    w.impulse(a,[0,.8,0]);w.step();
    assert.ok(!w.sleeping(a) && w.sleeping(b) && w.velocity(a).y>0);
  });
});
test('Velocidad de superficie en apoyo real, inversión, parada y objeto fuera de alcance',()=>{
  withWorld(grounded,w=>{
    const belt=w.addBody(box('fixed',[1.5,.05,.22]),[0,-.05,0]);
    const a=w.addBody(cube(),[-.35,.05,0]), outside=w.addBody(cube(),[0,.5,.5]);
    steps(w,240);
    assert.ok(w.sleeping(a));
    const supported=[];w.contacts(belt,c=>supported.push(c.other));assert.ok(supported.includes(a));
    w.belt(belt,.3);steps(w,60);
    const forward=w.pose(a).p.x;
    assert.ok(forward>-.16 && w.velocity(a).x>.15,'Avance sobre la banda activa');
    w.belt(belt,-.3);steps(w,90);
    assert.ok(w.pose(a).p.x<forward-.23 && w.velocity(a).x<-.15,'Inversión');
    w.belt(belt,0);steps(w,120);
    assert.ok(Math.abs(w.velocity(a).x)<.005 && Math.abs(w.pose(belt).p.x)<1e-8);
    assert.ok(Math.abs(w.pose(outside).p.x)<1e-6);
  });
});
test('Un contacto en la cara lateral de la cinta no recibe el impulso de transporte',()=>{
  withWorld({...grounded,gravity:[0,0,-9.8]},w=>{
    const belt=w.addBody(box('fixed',[1,.12,.1]),[0,0,0]);
    const a=w.addBody(cube(),[0,0,.16]);
    w.belt(belt,.4);steps(w,90);
    const normals=[];w.contacts(belt,c=>{if(c.other===a) normals.push(c.normal);});
    assert.ok(normals.some(n=>n.z>.95));
    assert.ok(Math.abs(w.pose(a).p.x)<.003 && Math.abs(w.velocity(a).x)<.005);
  });
});
test('La banda admite una carga que cae sobre ella, con el transportador ya encendido',()=>{
  withWorld(grounded,w=>{
    const belt=w.addBody(box('fixed',[1.5,.05,.22]),[0,-.05,0]);
    const load=w.addBody(cube(),[0,.4,0]);
    w.belt(belt,.3);
    steps(w,6);assert.ok(Math.abs(w.pose(load).p.x)<1e-6);
    steps(w,84);assert.ok(w.pose(load).p.x>.2 && w.pose(load).p.y>.04);
  });
});
