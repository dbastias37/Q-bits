const test=require('node:test');
const assert=require('node:assert/strict');
const press=require('../assets/js/tread-press.js');
const crawler=require('../assets/js/crawler-track.js');

const vec=(data,vertex,offset=0)=>Array.from(data.subarray(vertex*12+offset,vertex*12+offset+3));
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} differs from ${b}`);

test('a strip retains its sealed eight-millimetre profile from the outlet to the hand',()=>{
 assert.equal(press.ribbonVertexCount(0),0);
 for(const length of [.3,4,8,12,16]){
  const path=press.hanging(length,.16),faces=path.length-1,template=crawler.mesh(faces);
  const count=press.ribbonVertexCount(faces),outlet=new Float32Array(count*12),held=new Float32Array(count*12);
  assert.equal(press.ribbon(template,outlet,path),count);
  assert.equal(press.looseMesh(template,held,path.map(([y,z])=>[0,y,z]),[1,0,0],new Float32Array(path.length*6)),count);
  assert.deepEqual(held,outlet);
  assert.equal(count,faces*24+12);
  for(let f=0;f<faces;f++){
   const v=f*24;
   near(Math.hypot(...sub(vec(held,v),vec(held,v+11))),.008);
   near(Math.hypot(...sub(vec(held,v),vec(held,v+5))),.09);
   for(let j=0;j<24;j++)assert.deepEqual(Array.from(held.subarray((v+j)*12+6,(v+j+1)*12)),template.slice((v+j)*6,(v+j+1)*6));
   if(f+1===faces)break;
   for(const [end,start] of [[1,0],[2,5],[7,6],[8,11]])assert.deepEqual(vec(held,v+end),vec(held,v+24+start));
  }
  for(let i=faces*24;i<count;i+=3){
   const a=vec(held,i),b=vec(held,i+1),c=vec(held,i+2),normal=cross(sub(b,a),sub(c,a));
   near(Math.hypot(...normal),.09*.008);
   const declared=vec(held,i,3);
   for(let k=0;k<3;k++)near(normal[k],declared[k]*.09*.008);
   const end=i>=count-6,from=end?faces-1:0,to=end?faces:1;
   const tangent=sub(path[to],path[from]),span=Math.hypot(...tangent);
   for(let k=0;k<2;k++)near(declared[k+1],tangent[k]/span*(end?1:-1));
  }
 }
});

test('the inventory scales the complete shell and the piston stops on the finished stock',()=>{
 const nodes=press.inside(.32),template=crawler.mesh(4),count=press.ribbonVertexCount(4);
 const room=new Float32Array(count*12),icon=new Float32Array(count*12);
 press.ribbon(template,room,nodes);press.ribbon(template,icon,nodes,1,.37);
 for(let i=0;i<count;i++)for(let k=0;k<3;k++)near(icon[i*12+k],room[i*12+k]*.37);
 const pose=press.pose({job:{parts:[{}],bays:[0],time:2.15}});
 near(pose.cubeH,press.thickness);near(pose.cubeY-pose.cubeH/2,press.deck);
 near(pose.ram,pose.cubeY+pose.cubeH/2);
});
