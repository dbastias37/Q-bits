(function(root,factory){
 'use strict';
 const hub=factory();
 if(typeof module==='object'&&module.exports)module.exports=hub;else root.QBitsDeliveryHub=hub;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const size=Object.freeze({width:2.40,depth:2.16,height:1.08,lip:.032,rail:.13});
 const intake=Object.freeze({width:.54,run:.60,rise:.246,thickness:.032});
 const limits=Object.freeze({trays:6,rows:32,count:2000,repeat:99});
 const shapes=Object.freeze({cube:'Q-bit · cubo',pyramid:'Pirámide cuadrada',tetra:'T-bit triangular',coupler:'Enganche',
  package:'Paquete del acoplador',sensor:'Sensor',cargo:'Cuerpo de carga'});
 const walls=Object.freeze({north:[0,1],south:[0,-1],west:[1,0],east:[-1,0]});
 const timings=Object.freeze({verify:2,pulse:.8,error:1,slide:.8,rest:.55});
 const integer=(n,max)=>Number.isInteger(n)&&n>=1&&n<=max;
 const validOrderId=id=>typeof id==='string'&&/^[A-Za-z0-9:_-]{1,96}$/.test(id);
 // A legacy scene keeps the same contract identity across loads and resets.
 function legacyOrderId(data){
  const rows=(data?.trays||[]).slice().sort((a,b)=>a.id-b.id).map(t=>[t.id,t.wall,t.u,t.v,
   t.rows.map(r=>[r.kind,r.count,r.repeat,r.name||'',r.signature||''])]);
  const text=JSON.stringify(rows);let a=2166136261,b=2246822507;
  for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),16777619);b=Math.imul(b^text.charCodeAt(i),3266489909);}
  return 'legacy-'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
 }
 function makeRows(){return [{kind:'cube',count:1,repeat:1}];}
 function validRows(rows){
  return Array.isArray(rows)&&rows.length>0&&rows.length<=limits.rows&&rows.every(r=>r&&integer(r.count,limits.count)&&
   integer(r.repeat,limits.repeat)&&(Object.hasOwn(shapes,r.kind)||(['mechanism','form'].includes(r.kind)&&
   typeof r.name==='string'&&r.name.trim().length>0&&r.name.length<=80&&typeof r.signature==='string'&&r.signature.length>0&&r.signature.length<=524288)));
 }
 function total(rows){return rows.reduce((sum,row)=>sum+row.repeat,0);}
 function current(rows,done){for(const row of rows){if(done<row.repeat)return row;done-=row.repeat;}return null;}
 // u increases to the right when facing the wall. v is the top of the tray.
 function origin(f,room){
  const [x,z]=walls[f.wall];
  return {x:-x*room.width/2+z*f.u,y:f.v,z:-z*room.length/2-x*f.u};
 }
 function at(f,room,u,y,d){
  const p=origin(f,room),[x,z]=walls[f.wall];
  return {x:p.x+z*u+x*d,y:p.y+y,z:p.z-x*u+z*d};
 }
 function box(f,room,left,right,bottom,top,back,front){
  const a=at(f,room,left,bottom,back),b=at(f,room,right,top,front);
  return {min:{x:Math.min(a.x,b.x),y:a.y,z:Math.min(a.z,b.z)},max:{x:Math.max(a.x,b.x),y:b.y,z:Math.max(a.z,b.z)}};
 }
 function envelope(f,room){return box(f,room,-size.width/2,size.width/2,-size.lip,size.height-size.lip,0,size.depth);}
 function volume(f,room){return box(f,room,-size.width/2+size.rail,size.width/2-.025,-.008,size.height-size.lip-.012,.008,size.depth-.012);}
 function overlaps(a,b,eps=.0001){return ['x','y','z'].every(k=>a.min[k]<b.max[k]-eps&&b.min[k]<a.max[k]-eps);}
 function fits(f,room){return f&&Object.hasOwn(walls,f.wall)&&Number.isFinite(f.u)&&Number.isFinite(f.v)&&
  (f.intake===undefined||typeof f.intake==='boolean')&&
  Math.abs(f.u)+size.width/2<=(walls[f.wall][0]?room.length:room.width)/2-.002&&
  f.v>=size.lip&&f.v+size.height-size.lip<=room.height-.002;}
 // One shared pose relative to the drawer body keeps the rendered channel
 // and its Cannon box aligned throughout opening, shipment and retraction.
 function intakeShape(){
  const angle=-Math.atan2(intake.rise,intake.run),half=intake.thickness/2;
  return {half:[intake.width/2,half,Math.hypot(intake.run,intake.rise)/2],
   p:[-(size.rail-.025)/2,size.lip/2+intake.rise/2-half*Math.cos(angle),size.depth/2-intake.run/2-half*Math.sin(angle)],
   q:[Math.sin(angle/2),0,0,Math.cos(angle/2)]};
 }
 // The intake is open at the belt. Its side and end stops retain stock as
 // incoming products coast across the polished deck. Poses are drawer-local.
 const intakeRims=(()=>{
  const x=(size.width-size.rail-.025)/2,z=size.depth/2,h=.065,edge=.014,y=size.lip/2+h;
  const mouth=.32,wing=(x-mouth)/2,rims=[];
  for(const side of [-1,1]){
   rims.push({p:[side*(x-edge-.012),y,0],half:[edge,h,z]});
   rims.push({p:[side*(mouth+wing),y,z-edge-.024],half:[wing,h,edge]});
  }
  rims.push({p:[0,y,-z+edge+.024],half:[x,h,edge]});
  return Object.freeze(rims.map(({p,half})=>Object.freeze({p:Object.freeze(p),half:Object.freeze(half)})));
 })();
 function snap(f,trays){
  let nearest=.33,result=f;
  for(const t of trays){if(t.wall!==f.wall)continue;
   for(const [du,dv] of [[-size.width,0],[size.width,0],[0,-size.height],[0,size.height]]){
    const u=t.u+du,v=t.v+dv,d=Math.hypot(u-f.u,v-f.v);
    if(d<nearest){nearest=d;result={wall:f.wall,u,v};}
   }
  }
  return result;
 }
 function validSnapshot(data,room){
  if(!room||!data||data.version!==1||!['setup','running','complete'].includes(data.mode)||
     !Array.isArray(data.trays)||!integer(data.trays.length,limits.trays))return false;
  if(data.orderId!==undefined&&!validOrderId(data.orderId))return false;
  const ids=new Set(),boxes=[];
  for(const t of data.trays){
   if(!fits(t,room)||!integer(t.id,limits.trays)||ids.has(t.id)||!validRows(t.rows)||
      !Number.isInteger(t.done)||t.done<0||t.done>total(t.rows)||typeof t.open!=='boolean'||
      data.mode==='setup'&&t.done!==0)return false;
   const b=envelope(t,room);if(boxes.some(other=>overlaps(b,other)))return false;
   boxes.push(b);ids.add(t.id);
  }
  return (data.mode==='complete')===data.trays.every(t=>t.done===total(t.rows));
 }
 // The same simulation clock drives the wall fixtures and built-in receivers.
 function cycle(elapsed){
  for(const [phase,duration] of [['verify',timings.verify],['pulse',timings.pulse],['sending',timings.slide],['rest',timings.rest],['opening',timings.slide]]){
   if(elapsed<duration)return {phase,time:elapsed};elapsed-=duration;
  }
  return {phase:'open',time:0};
 }
 function lamps(phase,time){
  if(phase==='error')return {lit:4,red:true};
  if(phase==='pulse')return {lit:Math.floor(time/.16)%2===0?4:0,red:false};
  if(phase==='verify')return {lit:Math.min(4,1+Math.floor(time/(timings.verify/4))),red:false};
  return {lit:0,red:false};
 }
 return Object.freeze({size,intake,intakeShape,intakeRims,limits,shapes,walls,timings,makeRows,validRows,total,current,origin,at,box,envelope,volume,overlaps,fits,snap,validSnapshot,validOrderId,legacyOrderId,cycle,lamps});
});
