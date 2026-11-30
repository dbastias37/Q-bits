const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const createGame=require('./game-harness.cjs');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/game.js'),'utf8');
const marker='installMaterialContactHulls();';
function game(mode){
 const {t,sandbox}=createGame({graphics:false,contactWasm:mode==='wasm',gameSource:mode==='native'?source.replace(marker,''):source});
 t.clearNarrativeScene();return {C:sandbox.CANNON,t};
}
function shapes({C,t}){
 const result=[];
 for(const name of ['cube','pyramid','tetra','coupler']){
  const group=t.makeGroup([{id:t.allocateUnitId(),shape:name,weight:1,p:t.V(0,1,0),q:t.Q()}]);
  const s=group.body.shapes[0];result.push(s.convexPolyhedronRepresentation||s);
 }
 return result;
}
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

for(const mode of ['js','wasm'])test('material SAT and clipping preserve every reference contact in '+mode,()=>{
 const left=game('native'),right=game(mode);
 const a=shapes(left),b=shapes(right),otherA=shapes(left),otherB=shapes(right);
 // Distinct bodies, including identical topologies, translated and rotated
 // across successive calls. Compare signed zero, the normal and contact order.
 for(let i=0;i<a.length;i++)for(let j=0;j<a.length;j++)for(let k=0;k<80;k++){
  const expected=contact(left.C,a[i],otherA[j],k),value=contact(right.C,b[i],otherB[j],k);
  assert.deepEqual(value,expected,'shapes '+i+'/'+j+', pose '+k);
 }
 assert(b.every(h=>h.materialContactCache),'production material hulls used');
 if(mode==='wasm')assert(b.every(h=>h.materialContactCache.packet),'WASM packets populated');
});
