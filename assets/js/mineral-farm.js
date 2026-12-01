/* Geometry is built once in local coordinates. The shader traces the symbols
 * and carries the torus surface around its tube without particle bodies. */
(function(root, factory) {
  'use strict';
  const farm = factory();
  if (typeof module === 'object' && module.exports) module.exports = farm;
  else root.QBitsMineralFarm = farm;
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';
  const ores = Object.freeze({
    copper:  {name:'Cobre', color:'#c17840', reward:1},
    silver:  {name:'Plata', color:'#bdcbd1', reward:5},
    gold:    {name:'Oro', color:'#efbc3e', reward:15},
    ruby:    {name:'Rubí', color:'#da204b', reward:25, glass:true},
    emerald: {name:'Esmeralda', color:'#15bc79', reward:35, glass:true},
    diamond: {name:'Diamante', color:'#99e9fa', reward:50, glass:true}
  });
  const kinds = Object.keys(ores), radius = .52, duration = 60, batch = 4, tau = Math.PI * 2;
  const version = 2, legacyDuration = 8;
  const fieldStart = 43;
  const torus = Object.freeze({majorRadius:.293, tubeRadius:.228, halfHeight:.265});
  const directions = [[0,-1],[1,0],[0,1],[-1,0],[0,0]];
  const limit = x => Math.max(0, Math.min(1, x));
  const empty = () => Object.fromEntries(kinds.map(k => [k,0]));
  function harvest(tutorial, random = Math.random) {
    const pick = () => kinds[Math.min(kinds.length-1, Math.floor(random()*kinds.length))];
    const vein = pick();
    return [vein, ...Array.from({length:4}, (_,i) => tutorial && i<3 ? vein : pick())];
  }
  function reveal(time, start, end) {
    const t=limit((time-start)/(end-start));
    return t*t*(3-2*t);
  }
  function phases(time) {
    const p=limit(time/duration);
    // Integrate the increasing pulse speed so the light never jumps phase.
    const held=Math.max(0,time-duration);
    const flow=duration*(.045*p+.07*p*p*p)+.255*held;
    const fieldAge=limit((time-fieldStart)/(duration-fieldStart));
    // Material begins at the throat. Integrate 0.065 to 0.175 poloidal turns/s.
    const turns=(duration-fieldStart)*fieldAge*(.065+.055*fieldAge)+.175*held;
    return {
      circle:reveal(time,0,14), pentagon:reveal(time,14,25), star:reveal(time,25,34),
      inner:reveal(time,34,40), spark:reveal(time,40,45), field:reveal(time,fieldStart,duration),
      flash:reveal(time,55,duration), intensity:p*(.35+.65*p), flow, turns
    };
  }
  function restore(saved) {
    const farm=JSON.parse(JSON.stringify(saved));
    if(farm.version===1){
      farm.time=duration*(farm.time/legacyDuration);
      farm.version=version;
    }
    return farm;
  }
  function roll(distance, side) {
    const steps=distance/side, face=Math.floor(steps), a=(steps-face)*Math.PI/2;
    // Rotate the centre about the leading bottom edge, including its lift.
    return {along:side*(face+(1+Math.sin(a)-Math.cos(a))*.5),
      height:side*.5*(Math.cos(a)+Math.sin(a)), angle:face*Math.PI/2+a};
  }
  function valid(s, snapshot) {
    if(!s||(s.version!==1&&s.version!==version)||!['forming','charging','harvest','waiting'].includes(s.phase)||
       ![s.x,s.z,s.time].every(Number.isFinite)||s.time<0||s.time>(s.version===1?legacyDuration:duration)||
       !['manual','edge','ramp'].includes(s.order)||!Number.isSafeInteger(s.round)||s.round<0||
       (s.nextOre!==undefined&&(!Number.isSafeInteger(s.nextOre)||s.nextOre<0))||
       !Number.isSafeInteger(s.available)||s.available<0||!Array.isArray(s.rolls)||s.rolls.length!==5||!s.rolls.every(k=>Object.hasOwn(ores,k)))return false;
    if(![s.bins,s.sold].every(map=>map&&Object.keys(map).length===kinds.length&&kinds.every(k=>Number.isSafeInteger(map[k])&&map[k]>=0)))return false;
    if(!Array.isArray(s.crew)||s.crew.length!==4||new Set(s.crew).size!==4||!s.crew.every(id=>Number.isSafeInteger(id)&&id>0))return false;
    const size=snapshot?.room;
    if(size&&(Math.abs(s.x)>size.width/2-1.38||Math.abs(s.z)>size.length/2-1.05))return false;
    if(snapshot){
      const cargo=(snapshot.cargos||[]).filter(c=>c.mineral);
      if(cargo.some(c=>!Object.hasOwn(ores,c.mineral)||c.color!==ores[c.mineral].color||c.side!==1||c.required!==1||!c.robotPhysical))return false;
      const accounted=kinds.reduce((n,k)=>n+s.bins[k]+batch*s.sold[k],cargo.length);
      if(accounted>s.round*5||s.available>kinds.reduce((sum,k)=>sum+s.sold[k]*ores[k].reward,0))return false;
    }
    return true;
  }

  function geometry() {
    const result={};
    function ribbon(name,paths,width,vertical=false){
      const data=[];
      for(const pts of paths)for(let i=1;i<pts.length;i++){
        const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[2]-a[2];
        // A triangular cross section keeps the filament visible edge-on.
        const len=Math.hypot(dx,dz)||1, sx=-dz/len*width, sz=dx/len*width;
        const end=(p,k)=>[[p[0]+sx,p[1],p[2]+sz,k,1,0],[p[0]-sx,p[1],p[2]-sz,k,-1,0],[p[0],p[1]+width*(vertical?1.5:.55),p[2],k,0,0]];
        const a3=end(a,(i-1)/(pts.length-1)),b3=end(b,i/(pts.length-1));
        for(let j=0;j<3;j++){const n=(j+1)%3;data.push(...a3[j],...b3[j],...a3[n],...a3[n],...b3[j],...b3[n]);}
      }
      result[name]=new Float32Array(data);
    }
    const at=(a,r,y=.009)=>[Math.sin(a)*r,y,Math.cos(a)*r];
    const loop=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
    const polygon=(r,step,offset)=>loop(5,t=>at(t*tau*step+offset,r));
    // Subdivide straight strokes so a tip writes forward continuously.
    function divided(path) {
      const out=[path[0]];
      for(let i=1;i<path.length;i++)for(let j=1;j<=16;j++)out.push(path[i].map((n,k)=>path[i-1][k]+(n-path[i-1][k])*j/16));
      return out;
    }
    ribbon('circle',[loop(96,t=>at(t*tau,radius))],.009);
    ribbon('pentagon',[divided(polygon(.455,1,Math.PI))],.006);
    ribbon('star',[divided(polygon(.424,2,Math.PI))],.006);
    ribbon('inner',[divided(polygon(.17,2,0))],.005);
    // Each vertex carries the basis of a meridian and its material angle
    // around the tube. Keep 0 and 1 distinct at the UV seams.
    const surface=[],longitudes=48,sections=40;
    function torusVertex(i,j){
      const u=i/longitudes,v=j/sections;
      return [Math.cos(tau*u),Math.sin(tau*u),u,Math.cos(tau*v),Math.sin(tau*v),v];
    }
    for(let j=0;j<sections;j++)for(let i=0;i<longitudes;i++){
      const a=torusVertex(i,j),b=torusVertex(i+1,j),c=torusVertex(i,j+1),d=torusVertex(i+1,j+1);
      surface.push(...a,...b,...c,...b,...d,...c);
    }
    result.torus=new Float32Array(surface);
    const wisps=[];
    for(let j=0;j<4;j++)for(let i=0;i<5;i++)wisps.push(loop(20,t=>{
      const [x,z]=directions[j],a=i*tau/5+t*3.5,r=.034+.035*t;
      return [x*radius+Math.cos(a)*r,.05+.19*t,z*radius+Math.sin(a)*r];
    }));
    ribbon('wisps',wisps,.005,true);
    const orb=[];
    function vertex(i,j){
      const u=tau*i/16,v=Math.PI*j/10-Math.PI/2;
      const n=[Math.cos(u)*Math.cos(v),Math.sin(v),Math.sin(u)*Math.cos(v)];
      return [...n,...n];
    }
    for(let j=0;j<10;j++)for(let i=0;i<16;i++){
      const a=vertex(i,j),b=vertex(i,j+1),c=vertex(i+1,j),d=vertex(i+1,j+1);
      orb.push(...a,...b,...c,...b,...d,...c);
    }
    result.orb=new Float32Array(orb);
    return result;
  }
  return Object.freeze({version,ores,kinds,radius,duration,batch,torus,directions,empty,harvest,phases,roll,valid,restore,geometry});
});
