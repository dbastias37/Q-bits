const test = require('node:test');
const assert = require('node:assert/strict');
const native = require('../assets/js/cannon.min.js');
const createGame = require('./game-harness.cjs');

test('pruning opposite hull edges preserves Cannon SAT normals, depth and ordered contact points', () => {
  const {t, sandbox} = createGame({graphics:false});
  const C = sandbox.CANNON;
  const names = ['cube','pyramid','tetra','coupler'];
  function hull(api, shape) {
    if (shape === 'cube') return new api.Box(new api.Vec3(.045,.045,.045)).convexPolyhedronRepresentation;
    const profile = t.unitProfile(shape);
    return new api.ConvexPolyhedron(Array.from(profile.vertices,v=>new api.Vec3(v.x,v.y,v.z)),Array.from(profile.faces,f=>Array.from(f)));
  }
  const old = names.map(name=>hull(native,name)), current = names.map(name=>hull(C,name));
  assert.equal(old[0].uniqueEdges.length,6);
  assert.equal(current[0].uniqueEdges.length,3);
  function contact(api, a, b, i) {
    const origin = new api.Vec3(.103,.21,-.156), center = new api.Vec3(origin.x+(i%7)*.018,origin.y+.005,origin.z-.023);
    const q = new api.Quaternion(), r = new api.Quaternion();
    if(i%4) q.setFromEuler(i*.133,i*.27,i*.041);
    if(i%3) r.setFromEuler(i*.237,i*.071,-i*.113);
    const axis = new api.Vec3();
    if(!a.findSeparatingAxis(b,origin,q,center,r,axis)) return null;
    const points = [];
    a.clipAgainstHull(origin,q,b,center,r,axis,-100,100,points);
    return [axis.x,axis.y,axis.z,...points.flatMap(p=>[p.depth,p.point.x,p.point.y,p.point.z,p.normal.x,p.normal.y,p.normal.z])];
  }
  for(let a=0;a<names.length;a++) for(let b=0;b<names.length;b++) for(let i=0;i<64;i++){
    assert.deepEqual(contact(C,current[a],current[b],i),contact(native,old[a],old[b],i),names[a]+' / '+names[b]+' pose '+i);
  }
});
