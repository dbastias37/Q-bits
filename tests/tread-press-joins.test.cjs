const test=require('node:test');
const assert=require('node:assert/strict');
const press=require('../assets/js/tread-press.js');
const crawler=require('../assets/js/crawler-track.js');

const part=id=>({id,shape:'cube',weight:1,mood:{energy:.25+id/1000}});
const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
const stock=(start,count)=>Array.from({length:count},(_,i)=>part(start+i));

function straight(parts,from,to){
 const nodes=Array.from({length:parts.length*4+1},(_,i)=>[0,.3,from+(to-from)*i/(parts.length*4)]);
 return press.looseState(parts,nodes,[1,0,0]);
}
test('all four tip pairings preserve factory lengths, Q-bits and the hand at a shared hinge',()=>{
 for(const reverseA of [false,true])for(const reverseB of [false,true]){
  const a=straight(stock(1,2),reverseA?0:-.72,reverseA?-.72:0);
  const b=straight(stock(3,3),reverseB?1.13:.05,reverseB?.05:1.13);
  const aEnd=reverseA?0:8,bEnd=reverseB?12:0;
  b.grip=bEnd;b.distance=.75;b.pressed=true;
  const before=JSON.stringify([a.nodes,b.nodes]);
  const joined=press.joinLoose(a,aEnd,b,bEnd);
  assert(joined);assert.equal(joined.nodes.length,21);assert.deepEqual(joined.sections,[2,3]);
  const ids=joined.parts.map(p=>p.id);
  assert.deepEqual(ids,(reverseA?[2,1]:[1,2]).concat(reverseB?[5,4,3]:[3,4,5]));
  assert.equal(joined.grip,8);assert.equal(joined.distance,.75);assert(joined.pressed);
  assert.equal(JSON.stringify([a.nodes,b.nodes]),before);assert(press.validLoose(joined));
  const sections=press.shakeLoose(joined);
  assert.deepEqual(sections.map(s=>s.parts.length),[2,3]);assert(press.shakeLoose(sections[0])===null);
  assert.deepEqual(sections.flatMap(s=>s.parts),joined.parts);
  assert.deepEqual(sections.filter(s=>s.grip!==null).map(s=>s.grip),[8]);
  assert(sections.every(s=>press.validLoose(s)));
  assert(distance(sections[0].nodes.at(-1),sections[1].nodes[0])>.001);
  for(const s of sections)assert.equal(press.packStrip(s),s.parts);
 }
});

test('a first shake opens a closed loop, a second releases only the original manually joined strips',()=>{
 const parts=stock(1,5),nodes=press.ringNodes(5,[0,1,0],[1,0,0]);
 const open=press.looseState(parts,nodes,[1,0,0],[2,1,2]);open.grip=20;open.distance=.8;
 const closed=press.closeLoose(open);
 assert(closed.closed);assert.equal(closed.grip,0);assert.equal(press.joinLoose(closed,0,open,20),null);
 const packed=JSON.parse(JSON.stringify(press.packStrip(closed)));
 assert(press.validStoredStrip(packed));assert.equal(press.stripKey(packed),'aro-wincha-unida-5');
 assert.equal(press.lengthOf(press.stripKey(packed)),5);assert.deepEqual(press.material([], [packed], []),parts);
 const [released]=press.shakeLoose(closed);assert(!released.closed);
 assert.equal(released.grip,0);assert(distance(released.nodes[0],released.nodes.at(-1))>.001);
 assert.equal(press.stripKey(press.packStrip(released)),'wincha-unida-5');
 assert.deepEqual(press.shakeLoose(released).map(s=>s.parts.map(p=>p.id)),[[1,2],[3],[4,5]]);
 assert.deepEqual(closed.parts,parts);assert.equal(closed.closed,true);
});

test('a closed belt keeps a single physical seam and continuous mesh while held, dropped and at rest',()=>{
 const count=8,parts=stock(10,count),center=[0,1.2,0],axis=[1,0,0];
 const nodes=press.ringNodes(count,center,axis);
 for(let i=1;i<nodes.length;i++)assert(Math.abs(distance(nodes[i-1],nodes[i])-.09)<1e-8);
 const s=press.looseState(parts,nodes,axis,[4,4],true),bounds={floor:.0002,ceiling:4,x:4,z:4};
 const faces=count*4,template=crawler.mesh(faces),size=press.ribbonVertexCount(faces,true);
 assert.equal(size,faces*24);const vertices=new Float32Array(12*size),frames=new Float32Array(nodes.length*6);
 s.grip=faces;s.distance=1;
 for(let i=0;i<210;i++){
  const pin=i<80?[.4*Math.sin(i/9),.9,.3*Math.cos(i/12)]:null;
  if(!pin)s.grip=null;
  press.chainStep(s,pin,bounds,1/60);assert(press.validLoose({...s,distance:pin?1:undefined}));
  assert.deepEqual(s.nodes[0],s.nodes.at(-1));
  assert.equal(press.looseMesh(template,vertices,nodes,s.axis,frames,s.contact,true),size);
  assert.deepEqual(Array.from(frames.subarray(0,6)),Array.from(frames.subarray(-6)));
  for(let j=1;j<vertices.length;j+=12)assert(vertices[j]>=0);
 }
 assert(s.asleep);
});

test('legacy batches and old tracks without seam records cannot be split, and damaged records fail validation',()=>{
 const batch=stock(20,4),s=straight(batch,0,1.44);
 assert(press.validStoredStrip(batch));assert.deepEqual(press.stripSections(batch),[4]);
 assert.equal(press.stripKey(batch),'wincha-4');assert.equal(press.shakeLoose(s),null);
 const old=straight(stock(30,8),0,2.88);
 assert(press.validStoredStrip(press.packStrip(old)));assert.equal(press.splitLoose(old),null);
 for(const sections of [[5,2],[],[0,8],[3.5,4.5]]){
  assert(!press.validStoredStrip({parts:old.parts,sections,closed:false}));
  assert(!press.validLoose({...old,sections}));
 }
 assert(!press.validStoredStrip([...batch,batch[1]]));
 assert(!press.validStoredStrip({parts:[batch[0],batch[0]],sections:[1,1],closed:false}));
 assert(!press.validLoose({...old,closed:true}));
 assert(!press.closeLoose(s));assert(!press.joinLoose(s,0,s,s.nodes.length-1));
 assert(!press.joinLoose(s,1,old,0));assert(!press.joinLoose(s,0,straight(batch,0,1.44),0));
});

test('bringing a long straight strip back along itself preserves a visible opening and a loadable pose',()=>{
 const s=straight(stock(100,16),0,5.76),bounds={floor:.0002,ceiling:4,x:8,z:8};
 for(const p of s.nodes)p[1]=.0042;
 s.previous=s.nodes.map(p=>p.slice());s.grip=0;
 let ring=null;
 for(let i=0;i<100&&!ring;i++){
  press.chainStep(s,s.nodes.at(-1).slice(),bounds,1/60);
  assert(press.validLoose(s));ring=press.closeLoose(s);
 }
 assert(ring&&press.validLoose(ring));ring.grip=null;
 for(let i=0;i<300;i++){press.chainStep(ring,null,bounds,1/60);assert(press.validLoose(ring));}
 assert(ring.asleep);
 // Project the ring resting on the floor and measure its enclosed area.
 let area=0;
 for(let i=1;i<ring.nodes.length;i++){
  const a=ring.nodes[i-1],b=ring.nodes[i];area+=a[0]*b[2]-b[0]*a[2];
 }
 assert(Math.abs(area)/2>press.width**2);
 for(let i=1;i<ring.nodes.length;i++)assert(Math.abs(distance(ring.nodes[i],ring.nodes[i-1])-.09)<.004);
});
