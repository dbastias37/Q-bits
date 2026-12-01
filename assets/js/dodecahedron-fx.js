(function(root,factory){
 'use strict';
 const effects=factory();
 if(typeof module==='object'&&module.exports)module.exports=effects;else root.QBDodecahedronFX=effects;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 // Decorative essence only: no bodies, inventory or reward accounting. A burst
 // represents an award; its bounded crystal count never determines its value.
 const CAPACITY=32,MAX_CAPACITY=64,MAX_BURST=12;
 const palette=Object.freeze([
  Object.freeze([.015,.40,.45,.72]),
  Object.freeze([.02,.69,.72,.64]),
  Object.freeze([.25,.94,.90,.56])
 ]),glintColor=Object.freeze([.96,1,1,.96]);
 const phi=(1+Math.sqrt(5))/2,unit=1/Math.sqrt(3),vertices=[];
 for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])vertices.push([x*unit,y*unit,z*unit]);
 for(const a of [-1,1])for(const b of [-1,1]){
  vertices.push([0,a/phi*unit,b*phi*unit]);
  vertices.push([a/phi*unit,b*phi*unit,0]);
  vertices.push([a*phi*unit,0,b/phi*unit]);
 }
 const faces=[],normals=[],planes=[],strokes=[],edgeMap=new Map();
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const normalize=a=>{const length=Math.hypot(...a);return a.map(v=>v/length);};
 // The twelve vertices of the dual icosahedron give the twelve face normals.
 for(const a of [-1,1])for(const b of [-1,1])for(const n of [[0,a*phi,b],[a,0,b*phi],[a*phi,b,0]]){
  const normal=normalize(n),plane=Math.max(...vertices.map(v=>dot(v,normal)));
  const tangent=normalize(cross(Math.abs(normal[1])<.8?[0,1,0]:[1,0,0],normal)),up=cross(normal,tangent);
  const face=vertices.map((v,i)=>i).filter(i=>Math.abs(dot(vertices[i],normal)-plane)<1e-7);
  face.sort((a,b)=>Math.atan2(dot(vertices[a],up),dot(vertices[a],tangent))-Math.atan2(dot(vertices[b],up),dot(vertices[b],tangent)));
  faces.push(face);normals.push(normal);planes.push(plane);
  // Two inset, parallel hand-drawn reflection strokes sit just above the face.
  strokes.push([[.04,.25],[.24,-.09],[.19,.25],[.29,.08]].map(([u,v])=>normal.map((n,k)=>n*(plane+.008)+tangent[k]*u+up[k]*v)));
  for(let i=0;i<5;i++){
   const a=face[i],b=face[(i+1)%5],edge=a<b?[a,b]:[b,a];edgeMap.set(edge.join(','),edge);
  }
 }
 const freezeRows=rows=>Object.freeze(rows.map(row=>Object.freeze(row)));
 const geometry=Object.freeze({vertices:freezeRows(vertices),faces:freezeRows(faces),normals:freezeRows(normals),edges:freezeRows([...edgeMap.values()])});
 const keys=Object.freeze(['x','y','z']);
 const coordinate=(p,k)=>Array.isArray(p)||ArrayBuffer.isView(p)?p[k]:p?.[keys[k]];
 function validPoint(p){return p!=null&&Number.isFinite(coordinate(p,0))&&Number.isFinite(coordinate(p,1))&&Number.isFinite(coordinate(p,2));}
 function create(options={}){
  const requested=Number(options.capacity),capacity=Number.isFinite(requested)?Math.max(1,Math.min(MAX_CAPACITY,Math.floor(requested))):CAPACITY;
  const radius=Number.isFinite(options.radius)?Math.max(.02,Math.min(.15,options.radius)):.066;
  const pool=Array.from({length:capacity},()=>({active:false,serial:0,age:0,delay:0,flight:0,
   p:{x:0,y:0,z:0},origin:{x:0,y:0,z:0},burst:{x:0,y:0,z:0},axis:{x:0,y:0,z:0},spin:0,speed:0,radius:0,scale:0}));
  const triangles=palette.map(color=>({data:new Float32Array(capacity*108*6),count:0,color}));
  const glintPool=Array.from({length:capacity*4},()=>({x:0,y:0,z:0}));
  const frame={triangles,glints:[],glintColor,count:0},rotated=new Float64Array(60),matrix=new Float64Array(9);
  let count=0,serial=0;
  function emit(origin,amount){
   if(!validPoint(origin)||!Number.isFinite(amount)||amount<=0)return 0;
   const wanted=Math.min(capacity,MAX_BURST,Math.max(1,Math.ceil(Math.sqrt(amount)*2)));
   for(let i=0;i<wanted;i++){
    let part=pool.find(p=>!p.active);
    // All awards still get a visible burst when several trays finish together.
    // Recycle the oldest decoration, never a world piece or a reward receipt.
    if(!part){part=pool[0];for(const candidate of pool)if(candidate.serial<part.serial)part=candidate;}else count++;
    const seed=++serial,angle=seed*2.399963229728653,spread=.13+(seed%5)*.023;
    part.active=true;part.serial=seed;part.age=0;part.delay=i*.023;part.flight=0;
    part.p.x=part.origin.x=coordinate(origin,0);part.p.y=part.origin.y=coordinate(origin,1);part.p.z=part.origin.z=coordinate(origin,2);
    part.burst.x=Math.cos(angle)*spread;part.burst.y=.15+(seed%4)*.055;part.burst.z=Math.sin(angle)*spread;
    const ax=Math.sin(angle*.73),ay=.7,az=Math.cos(angle*.91),length=Math.hypot(ax,ay,az);
    part.axis.x=ax/length;part.axis.y=ay/length;part.axis.z=az/length;
    part.spin=angle;part.speed=2.5+(seed%5)*.33;part.radius=radius*(.85+(seed%4)*.1);part.scale=part.radius;
   }
   return wanted;
  }
  function tick(dt,target){
   // The caller supplies playable simulation time: paused/hidden time is zero.
   if(!count||!Number.isFinite(dt)||dt<=0||!validPoint(target))return false;
   const tx=coordinate(target,0),ty=coordinate(target,1),tz=coordinate(target,2);
   for(const p of pool){
    if(!p.active)continue;
    const before=p.age-p.delay;p.age+=dt;const age=p.age-p.delay;
    if(age<0)continue;
    p.spin+=dt*p.speed;
    const spread=.24;
    if(age<spread){
     const t=Math.max(0,age/spread),ease=1-(1-t)*(1-t);
     p.p.x=p.origin.x+p.burst.x*ease;p.p.y=p.origin.y+p.burst.y*ease;p.p.z=p.origin.z+p.burst.z*ease;
     p.scale=p.radius*Math.min(1,.35+age*6);continue;
    }
    if(!p.flight){
     p.p.x=p.origin.x+p.burst.x;p.p.y=p.origin.y+p.burst.y;p.p.z=p.origin.z+p.burst.z;
     p.flight=.72+Math.min(.65,Math.hypot(tx-p.p.x,ty-p.p.y,tz-p.p.z)*.025);
    }
    const remaining=spread+p.flight-age;
    if(remaining<=0){p.active=false;count--;continue;}
    const flightStep=age-Math.max(before,spread),blend=1-Math.exp(-2.4*flightStep/Math.max(.06,remaining));
    p.p.x+=(tx-p.p.x)*blend;p.p.y+=(ty-p.p.y)*blend;p.p.z+=(tz-p.p.z)*blend;
    p.scale=p.radius*Math.min(1,remaining/.16);
   }
   return true;
  }
  function rotation(p){
   const {x,y,z}=p.axis,c=Math.cos(p.spin),s=Math.sin(p.spin),t=1-c;
   matrix[0]=t*x*x+c;matrix[1]=t*x*y-s*z;matrix[2]=t*x*z+s*y;
   matrix[3]=t*x*y+s*z;matrix[4]=t*y*y+c;matrix[5]=t*y*z-s*x;
   matrix[6]=t*x*z-s*y;matrix[7]=t*y*z+s*x;matrix[8]=t*z*z+c;
  }
  function batches(eye){
   for(const batch of triangles)batch.count=0;frame.glints.length=0;frame.count=count;
   const hasEye=validPoint(eye),ex=hasEye?coordinate(eye,0):0,ey=hasEye?coordinate(eye,1):0,ez=hasEye?coordinate(eye,2):0;
   let glintUsed=0;
   for(const p of pool){
    if(!p.active||p.age<p.delay)continue;rotation(p);
    for(let i=0;i<20;i++){
     const v=vertices[i],j=i*3;
     rotated[j]=p.p.x+p.scale*(matrix[0]*v[0]+matrix[1]*v[1]+matrix[2]*v[2]);
     rotated[j+1]=p.p.y+p.scale*(matrix[3]*v[0]+matrix[4]*v[1]+matrix[5]*v[2]);
     rotated[j+2]=p.p.z+p.scale*(matrix[6]*v[0]+matrix[7]*v[1]+matrix[8]*v[2]);
    }
    let highlight=-1,bestFacing=-Infinity;
    for(let f=0;f<12;f++){
     const normal=normals[f];
     const nx=matrix[0]*normal[0]+matrix[1]*normal[1]+matrix[2]*normal[2],
      ny=matrix[3]*normal[0]+matrix[4]*normal[1]+matrix[5]*normal[2],
      nz=matrix[6]*normal[0]+matrix[7]*normal[1]+matrix[8]*normal[2];
     const facing=hasEye?nx*(ex-p.p.x)+ny*(ey-p.p.y)+nz*(ez-p.p.z):nz;
     // Front surfaces suffice for a clear translucent jewel and prevent dark
     // back faces accumulating in an order-dependent transparent draw.
     if(hasEye&&facing<=p.scale*planes[f])continue;
     if(facing>bestFacing){bestFacing=facing;highlight=f;}
     const lighting=-.48*nx+.8*ny+.36*nz,batch=triangles[lighting<-.12?0:lighting<.45?1:2],face=faces[f];
     let out=batch.count*6;
     for(let j=1;j<4;j++)for(let k=0;k<3;k++){
      const index=(k===0?face[0]:k===1?face[j]:face[j+1])*3;
      batch.data[out++]=rotated[index];batch.data[out++]=rotated[index+1];batch.data[out++]=rotated[index+2];
      batch.data[out++]=nx;batch.data[out++]=ny;batch.data[out++]=nz;
     }
     batch.count+=9;
    }
    if(highlight>=0)for(const v of strokes[highlight]){
     const point=glintPool[glintUsed++];
     point.x=p.p.x+p.scale*(matrix[0]*v[0]+matrix[1]*v[1]+matrix[2]*v[2]);
     point.y=p.p.y+p.scale*(matrix[3]*v[0]+matrix[4]*v[1]+matrix[5]*v[2]);
     point.z=p.p.z+p.scale*(matrix[6]*v[0]+matrix[7]*v[1]+matrix[8]*v[2]);frame.glints.push(point);
    }
   }
   return frame;
  }
  function clear(){for(const p of pool)p.active=false;count=0;for(const batch of triangles)batch.count=0;frame.glints.length=0;frame.count=0;}
  // Diagnostic copies are opt-in; the simulation/render loop does not allocate
  // particles, triangle storage or glint point objects after create().
  function snapshot(){return pool.filter(p=>p.active).map(p=>({id:p.serial,age:p.age,delay:p.delay,p:{...p.p},spin:p.spin,radius:p.scale}));}
  return Object.freeze({emit,tick,batches,clear,snapshot,get count(){return count;},capacity});
 }
 return Object.freeze({create,geometry,palette,glintColor,capacity:CAPACITY,maxCapacity:MAX_CAPACITY});
});
