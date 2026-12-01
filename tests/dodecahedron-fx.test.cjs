'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fx=require('../assets/js/dodecahedron-fx.js');
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
test('essence is a regular dodecahedron: twelve pentagons, twenty vertices and thirty shared edges',()=>{
 const {vertices,faces,normals,edges}=fx.geometry;
 assert.equal(vertices.length,20);assert.equal(faces.length,12);assert.equal(edges.length,30);
 const use=new Map(),degree=new Array(20).fill(0);
 for(const v of vertices)assert(Math.abs(Math.hypot(...v)-1)<1e-12);
 for(let i=0;i<faces.length;i++){
  const face=faces[i],normal=normals[i];assert.equal(face.length,5);assert.equal(new Set(face).size,5);
  const dot=v=>v.reduce((sum,x,k)=>sum+x*normal[k],0),plane=dot(vertices[face[0]]);
  assert(plane>0);for(const index of face)assert(Math.abs(dot(vertices[index])-plane)<1e-12);
  for(const vertex of vertices)assert(dot(vertex)<=plane+1e-12);
  const [a,b,c]=face.slice(0,3).map(index=>vertices[index]),u=b.map((n,k)=>n-a[k]),v=c.map((n,k)=>n-a[k]);
  assert(dot([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]])>0);
  for(let k=0;k<5;k++){const key=[face[k],face[(k+1)%5]].sort((a,b)=>a-b).join(',');use.set(key,(use.get(key)||0)+1);}
 }
 const lengths=edges.map(([a,b])=>{degree[a]++;degree[b]++;return Math.hypot(...vertices[a].map((n,k)=>n-vertices[b][k]));});
 assert([...use.values()].every(n=>n===2));assert(degree.every(n=>n===3));assert(Math.max(...lengths)-Math.min(...lengths)<1e-12);
});
test('large and simultaneous awards use a bounded pool and never create one object per currency unit',()=>{
 const effects=fx.create(),origin={x:2,y:.7,z:-4};
 assert.equal(effects.capacity,32);assert.equal(effects.emit(origin,1000000),12);
 for(let i=0;i<100;i++)effects.emit(origin,1000000);
 assert.equal(effects.count,32);assert.equal(effects.snapshot().length,32);
 const ids=effects.snapshot().map(p=>p.id);assert.equal(new Set(ids).size,32);
 assert.equal(fx.create({capacity:2000}).capacity,64);
 assert.equal(effects.emit(origin,0),0);assert.equal(effects.emit(origin,-2),0);assert.equal(effects.emit(origin,Infinity),0);
 assert.equal(effects.emit({x:NaN,y:0,z:0},10),0);assert.equal(effects.count,32);
});
test('crystals spin, follow the current player position and freeze while playable time is zero',()=>{
 const moving=fx.create({capacity:4}),fixed=fx.create({capacity:4}),origin={x:0,y:1,z:-4},target={x:0,y:1.6,z:0};
 for(const effects of [moving,fixed]){effects.emit(origin,4);effects.tick(.4,target);}
 const before=moving.snapshot();assert(before.some(p=>distance(p.p,origin)>.1));
 moving.tick(0,{x:20,y:4,z:20});assert.deepEqual(moving.snapshot(),before);
 moving.tick(-1,target);moving.tick(NaN,target);moving.tick(.5,{x:0,y:Infinity,z:0});assert.deepEqual(moving.snapshot(),before);
 const newTarget={x:4,y:1.6,z:0};moving.tick(.1,newTarget);fixed.tick(.1,target);
 const a=moving.snapshot(),b=fixed.snapshot();assert(a.every((p,i)=>p.p.x>b[i].p.x));assert(a.every((p,i)=>p.spin!==before[i].spin));
 assert(a.every((p,i)=>distance(p.p,newTarget)<distance(b[i].p,newTarget)));
 for(let i=0;i<180;i++)moving.tick(1/60,{x:4+i*.005,y:1.6,z:0});assert.equal(moving.count,0);
});
test('renderer receives finite game-native triangles, flat translucent facets and inset white strokes',()=>{
 const effects=fx.create({capacity:2});effects.emit([0,1,-2],1);effects.tick(.2,[0,1.6,0]);
 const full=effects.batches();assert.equal(full.triangles.reduce((n,b)=>n+b.count,0),2*108);
 const frame=effects.batches([0,1.6,0]);assert.equal(frame.count,2);assert.equal(frame.triangles.length,3);assert.equal(frame.glints.length,8);
 const counts=frame.triangles.reduce((n,b)=>n+b.count,0);assert(counts>0&&counts<216);
 for(const batch of frame.triangles){
  assert(batch.data instanceof Float32Array);assert.equal(batch.count%9,0);assert(batch.color[3]>0&&batch.color[3]<1);
  for(let i=0;i<batch.count*6;i+=6){assert([...batch.data.subarray(i,i+6)].every(Number.isFinite));assert(Math.abs(Math.hypot(...batch.data.subarray(i+3,i+6))-1)<1e-6);}
 }
 assert(frame.glintColor.slice(0,3).every(n=>n>=.95));assert(frame.glints.every(p=>[p.x,p.y,p.z].every(Number.isFinite)));
 const buffers=frame.triangles.map(b=>b.data),points=frame.glints.slice();effects.tick(1/60,[0,1.6,0]);
 assert.equal(effects.batches([0,1.6,0]),frame);assert(frame.triangles.every((b,i)=>b.data===buffers[i]));assert(frame.glints.every((p,i)=>p===points[i]));
});
test('clear removes pending bursts and geometry without discarding pooled storage',()=>{
 const effects=fx.create();effects.emit({x:0,y:0,z:0},20);const frame=effects.batches(),buffers=frame.triangles.map(b=>b.data);
 effects.clear();assert.equal(effects.count,0);assert.equal(effects.tick(1,{x:2,y:2,z:2}),false);
 assert(frame.triangles.every(b=>b.count===0));assert.equal(frame.glints.length,0);
 effects.emit({x:0,y:0,z:0},1);effects.tick(.1,{x:2,y:2,z:2});effects.batches();assert(frame.triangles.every((b,i)=>b.data===buffers[i]));
 effects.tick(20,{x:2,y:2,z:2});assert.equal(effects.count,0);assert(effects.batches().triangles.every(b=>b.count===0));
});
