// The job owns its original Q-bits from reservation to pickup. Motion is sampled
// from one clock, so a save between the jaws closing and the strip emerging is exact.
(function(root){
 'use strict';
 const common=typeof module==='object'&&module.exports;
 const crawler=common?require('./crawler-track.js'):null,furniture=common?require('./furniture-models.js'):null;
 const sizes=[1,2,3,4],keys=sizes.map(n=>'wincha-'+n);
 const stroke=3.60,issue=1.25,face=.09,width=.09,thickness=.008,deck=-.078,axisX=-.06,axisZ=-.30;
 const inletX=i=>(i-1.5)*.207,buttonX=i=>-.342+i*.104;
 const outlet={x:.276,y:-.349,z:.024};
 const maxParts=2000,joinReach=.15;
 function lengthOf(key){
  if(typeof key!=='string')return 0;
  const match=/^(?:aro-)?wincha-(?:unida-)?([1-9]\d{0,3})$/.exec(key),n=match?Number(match[1]):0;
  return n<=maxParts?n:0;
 }
 const keyFor=(length,closed=false,joined=false)=>(closed?'aro-':'')+'wincha-'+(joined?'unida-':'')+length;
 const stripParts=strip=>Array.isArray(strip)?strip:strip.parts;
 const stripSections=strip=>strip.sections||[stripParts(strip).length];
 const stripKey=strip=>keyFor(stripParts(strip).length,!!strip.closed,stripSections(strip).length>1);
 function packStrip(strip){
  if(!strip.closed&&strip.sections.length===1&&sizes.includes(strip.parts.length))return strip.parts;
  return {parts:strip.parts,sections:[...strip.sections],closed:strip.closed};
 }
 function validSections(sections,count){
  return Array.isArray(sections)&&sections.length>0&&sections.length<=count&&
   sections.every(n=>Number.isInteger(n)&&n>0&&n<=count)&&sections.reduce((sum,n)=>sum+n,0)===count;
 }
 const limit=t=>Math.max(0,Math.min(1,t));
 const smooth=t=>{t=limit(t);return t*t*(3-2*t);};
 const span=(t,a,b)=>smooth((t-a)/(b-a));
 const duration=n=>n*stroke+issue;
 const outputCount=p=>(p.output?1:0)+p.queue.length;
 const issuing=p=>!!p.output&&p.exitTime<issue;
 const blank=(fixture,diamond)=>({...fixture,diamond,size:1,automatic:false,slots:[null,null,null,null],job:null,output:null,queue:[],exitTime:issue});
 function start(p){
  if(p.job||outputCount(p)>=4)return false;
  const bays=[];
  for(let i=0;i<4&&bays.length<p.size;i++)if(p.slots[i])bays.push(i);
  if(bays.length!==p.size)return false;
  const parts=bays.map(i=>p.slots[i]);
  for(const i of bays)p.slots[i]=null;
  p.job={parts,bays,time:0};return true;
 }
 function tick(p,dt){
  if(!Number.isFinite(dt)||dt<=0)return false;
  let changed=false;
  while(dt>0){
   if(!p.job&&p.automatic)start(p);
   const j=p.job,moving=issuing(p);
   if(!j&&!moving)break;
   const remaining=j?j.parts.length*stroke-j.time:Infinity,step=Math.min(dt,remaining);
   if(moving)p.exitTime=Math.min(issue,p.exitTime+step);
   if(j){
    j.time+=step;
    if(step>=remaining){
     if(p.output)p.queue.push(j.parts);else{p.output=j.parts;p.exitTime=0;}
     p.job=null;
    }
   }
   dt-=step;changed=true;
  }
  return changed;
 }
 function reserved(p,i){
  if(!p.job)return false;
  const at=p.job.bays.indexOf(i);
  return at>=0&&p.job.time<at*stroke+.48;
 }
 function material(presses,strips,loose){
  const parts=[];
  for(const p of presses||[])parts.push(...p.slots.filter(Boolean),...(p.job?.parts||[]),...(p.output||[]),...p.queue.flat());
  for(const strip of strips||[])parts.push(...stripParts(strip));
  for(const item of loose||[])parts.push(...item.parts);
  return parts;
 }
 function validStock(parts){
  return Array.isArray(parts)&&parts.length>0&&parts.length<=maxParts&&
   parts.every(q=>Number.isSafeInteger(q?.id)&&q.id>0&&(crawler||root.QBitsCrawler).material(q)&&q.mood.energy>=0&&q.mood.energy<=1)&&
   new Set(parts.map(q=>q.id)).size===parts.length;
 }
 function validStrip(a){return Array.isArray(a)&&sizes.includes(a.length)&&validStock(a);}
 function validStoredStrip(strip){
  if(Array.isArray(strip))return validStrip(strip);
  return !!strip&&typeof strip.closed==='boolean'&&validStock(strip.parts)&&validSections(strip.sections,strip.parts.length);
 }
 function valid(p){
  if(!p||!sizes.includes(p.size)||typeof p.automatic!=='boolean'||!Array.isArray(p.slots)||p.slots.length!==4||
    !p.slots.every(q=>q===null||(crawler||root.QBitsCrawler).material(q))||p.diamond?.kind!=='diamond'||
    !Number.isSafeInteger(p.diamond.id)||p.diamond.id<1)return false;
  if(p.output!==null&&!validStrip(p.output)||!Array.isArray(p.queue)||p.queue.length>3||!p.queue.every(validStrip)||
    p.queue.length&&!p.output||!Number.isFinite(p.exitTime)||p.exitTime<0||p.exitTime>issue||!p.output&&p.exitTime!==issue)return false;
  const j=p.job;if(j===null)return true;
  return outputCount(p)<4&&j&&validStrip(j.parts)&&Array.isArray(j.bays)&&j.bays.length===j.parts.length&&
   Number.isFinite(j.time)&&j.time>=0&&j.time<j.parts.length*stroke&&new Set(j.bays).size===j.bays.length&&
   j.bays.every(i=>Number.isInteger(i)&&i>=0&&i<4&&(!reserved(p,i)||p.slots[i]===null));
 }
 function pose(p){
  const job=p.job,count=job?.parts.length||0,age=job?.time||0,index=Math.floor(age/stroke);
  const pressing=!!job&&index<count,t=pressing?age-index*stroke:0;
  const x=pressing?inletX(job.bays[index]):axisX;
  const retreat=span(t,0,.49),slide=span(t,.38,.89),rise=span(t,.85,1.40);
  const crush=span(t,1.82,2.12),cubeH=face-(face-thickness)*crush;
  const ram=.30-(.30-deck-face)*span(t,1.48,1.82)-(face-cubeH)+(.30-deck-thickness)*span(t,2.22,2.60);
  return {pressing,index,t,gate:span(t,.53,.87)*(1-span(t,1.40,1.63)),
   cubeX:x+(axisX-x)*slide,cubeY:-.627+.23*slide+(deck+face/2+.397)*rise-(face-cubeH)/2,
   cubeZ:.003+(axisZ-.003)*retreat,cubeH,ram,
   sheet:t>=2.18&&t<3.58?span(t,2.18,3.58):null,
   issued:p.output?p.output.length*4*span(p.exitTime,.10,issue):0};
 }
 // Draw only the exposed length. The freely hanging end turns along the floor
 // when it reaches it, with the same pitch between joints on either side of a bend.
 function hanging(faces,height=Infinity,swing=0){
  const nodes=[[0,0]],count=Math.ceil(faces);let y=0,z=0;
  for(let i=0;i<count;i++){
   const distance=face*Math.min(1,faces-i),a=.05+1.50*(1-Math.exp(-i*.54))+swing*Math.sin(.5+i*.43)*Math.min(1,i/3);
   const dy=Math.max(-Math.max(0,height+y),-Math.sin(a)*distance);
   z+=Math.sqrt(Math.max(0,distance*distance-dy*dy))*Math.sign(Math.cos(a)||1);y+=dy;nodes.push([y,z]);
  }
  return nodes;
 }
 function inside(progress){
  const nodes=[],travel=progress*.78;
  for(let i=0;i<=4;i++){
   const f=i/4,unfold=smooth(progress/.48),s=(f-.5)*(.078+.27*unfold)+travel*.65;
   const dip=Math.max(0,s-.263);
   nodes.push([thickness/2+.016*Math.sin(i*Math.PI*.5)*(1-unfold)-dip,.006+Math.min(s,.263)+Math.min(.004,dip*.05)]);
  }
  return nodes;
 }
 // The piston, outlet and inventory supply a planar path. Use the same shell
 // as the loose strip so its seams and end faces survive the pickup unchanged.
 const planarPaths=[],widthAxis=[1,0,0];
 const ribbonVertexCount=(faces,closed=false)=>faces>0?faces*24+(closed?0:12):0;
 function ribbon(template,data,nodes,widthScale=1,scale=1,closed=false){
  const count=nodes.length;
  const path=planarPaths[count]||={points:Array.from({length:count},()=>[0,0,0]),frames:new Float32Array(count*6)};
  for(let i=0;i<count;i++){
   path.points[i][1]=nodes[i][0]*scale;
   path.points[i][2]=nodes[i][1]*scale;
  }
  return looseMesh(template,data,path.points,widthAxis,path.frames,null,closed,width*widthScale*scale/2,thickness*scale/2);
 }
 const pitch=.09;
 function looseState(parts,nodes,axis,sections=[parts.length],closed=false){
  if(closed&&nodes[0]===nodes[nodes.length-1])nodes=nodes.slice(0,-1).concat([nodes[0].slice()]);
  return {parts,nodes,previous:nodes.map(p=>p.slice()),axis,sections,closed,grip:null,rest:0,asleep:false,revision:0,
   frames:new Float32Array(nodes.length*6),grounded:new Uint8Array(nodes.length),contact:new Float32Array(nodes.length)};
 }
 function ringNodes(partsCount,center,axis){
  const count=partsCount*4,r=pitch/(2*Math.sin(Math.PI/count));
  const [x,y,z]=axis,flat=Math.hypot(x,z);
  const u=flat>.001?[z/flat,0,-x/flat]:[1,0,0];
  const v=[y*u[2]-z*u[1],z*u[0]-x*u[2],x*u[1]-y*u[0]],nodes=[];
  for(let i=0;i<count;i++){
   const a=2*Math.PI*i/count;
   nodes.push(center.map((c,k)=>c+r*(v[k]*Math.cos(a)+u[k]*Math.sin(a))));
  }
  nodes.push(nodes[0].slice());return nodes;
 }
 const copyGrip=(to,from,index)=>{
  if(from.grip===null)return;
  for(const key of ['distance','pressed','since','dragged','yaw','pitch'])if(from[key]!==undefined)to[key]=from[key];
  to.grip=index;
 };
 // Slice in whole Q-bits. The two new tips share a position, never material.
 function copySpan(s,begin,end,sections,reverse=false){
  const a=4*begin,b=4*end,parts=s.parts.slice(begin,end),points=s.nodes.slice(a,b+1).map(p=>p.slice());
  const previous=s.previous.slice(a,b+1).map(p=>p.slice()),contact=s.contact.slice(a,b+1),grounded=s.grounded.slice(a,b+1);
  if(reverse){parts.reverse();points.reverse();previous.reverse();contact.reverse();grounded.reverse();}
  const h=(reverse?b:a)*6,axis=Array.from(s.frames.subarray(h,h+3));
  const piece=looseState(parts,points,axis,sections);
  piece.previous=previous;piece.contact=contact;piece.grounded=grounded;
  if(s.grip!==null&&s.grip>=a&&s.grip<=b&&(begin===0||s.grip>a))copyGrip(piece,s,reverse?b-s.grip:s.grip-a);
  return piece;
 }
 function targetTip(s,atEnd,target){
  const last=s.nodes.length-1,index=atEnd?last:0;
  const delta=target.map((v,k)=>v-s.nodes[index][k]);
  // Spread the snap over the last few hinges on each side, preserving both
  // the laid shape and its current velocity across a manual join.
  const span=Math.min(last,4);
  for(let i=0;i<span;i++){
   const j=atEnd?last-i:i,weight=1-i/span;
   for(let k=0;k<3;k++){const d=delta[k]*weight;s.nodes[j][k]+=d;s.previous[j][k]+=d;}
  }
 }
 function joinPoint(a,b){
  if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>joinReach)return null;
  return a.map((v,k)=>(v+b[k])/2);
 }
 function joinLoose(a,aEnd,b,bEnd){
  if(!a||!b||a===b||a.closed||b.closed||a.parts.length+b.parts.length>maxParts||
   aEnd!==0&&aEnd!==a.nodes.length-1||bEnd!==0&&bEnd!==b.nodes.length-1||a.grip!==null&&b.grip!==null)return null;
  const meet=joinPoint(a.nodes[aEnd],b.nodes[bEnd]);if(!meet)return null;
  const ids=new Set(a.parts.map(q=>q.id));if(b.parts.some(q=>ids.has(q.id)))return null;
  looseFrames(a.nodes,a.axis,a.frames,a.contact);looseFrames(b.nodes,b.axis,b.frames,b.contact);
  const left=copySpan(a,0,a.parts.length,aEnd===0?a.sections.slice().reverse():a.sections.slice(),aEnd===0);
  const right=copySpan(b,0,b.parts.length,bEnd===0?b.sections.slice():b.sections.slice().reverse(),bEnd!==0);
  targetTip(left,true,meet);targetTip(right,false,meet);
  const last=left.nodes.length-1;
  const s=looseState(left.parts.concat(right.parts),left.nodes.concat(right.nodes.slice(1)),left.axis,left.sections.concat(right.sections));
  s.previous=left.previous.concat(right.previous.slice(1));s.contact.set(left.contact);s.contact.set(right.contact,last);
  s.grounded.set(left.grounded);s.grounded.set(right.grounded,last);
  if(left.grip!==null)copyGrip(s,left,left.grip);else if(right.grip!==null)copyGrip(s,right,last+right.grip);
  limitStretch(s);
  return s;
 }
 function closeLoose(s){
  if(!s||s.closed)return null;
  const last=s.nodes.length-1,meet=joinPoint(s.nodes[0],s.nodes[last]);if(!meet)return null;
  looseFrames(s.nodes,s.axis,s.frames,s.contact);
  const loop=copySpan(s,0,s.parts.length,s.sections.slice());
  targetTip(loop,false,meet);targetTip(loop,true,meet);
  loop.closed=true;if(loop.grip===last)loop.grip=0;
  limitStretch(loop);
  // When the player brings a straight tip back along its own length the
  // two runs can coincide. The joining motion gives them opposite recoil.
  for(let i=1;i<last;i++){
   const strength=.012*Math.sin(2*Math.PI*i/last);
   for(let k=0;k<3;k++)loop.previous[i][k]-=strength*loop.axis[k];
  }
  return loop;
 }
 // Release the stored bend energy into the exposed tips. This leaves an
 // observable gap even when an opened loop lies flat and motionless.
 function releaseTip(s,end){
  const i=end?s.nodes.length-1:0,j=end?i-1:1,p=s.nodes[i],next=s.nodes[j];
  const d=Math.hypot(...next.map((v,k)=>v-p[k]));if(d<.000001)return;
  for(let k=0;k<3;k++){
   const direction=(next[k]-p[k])/d;
   p[k]+=direction*.004;s.previous[i][k]-=direction*.010;
  }
 }
 function openLoose(s){
  if(!s?.closed)return null;
  looseFrames(s.nodes,s.axis,s.frames,s.contact,true);
  const open=copySpan(s,0,s.parts.length,s.sections.slice());
  releaseTip(open,false);releaseTip(open,true);return open;
 }
 function splitLoose(s){
  if(!s||s.closed||s.sections.length<2)return null;
  looseFrames(s.nodes,s.axis,s.frames,s.contact);
  const pieces=[];let begin=0;
  for(const count of s.sections){
   const end=begin+count,piece=copySpan(s,begin,end,[count]);
   if(begin>0)releaseTip(piece,false);
   if(end<s.parts.length)releaseTip(piece,true);
   pieces.push(piece);begin=end;
  }
  return pieces;
 }
 function shakeLoose(s){return s?.closed?[openLoose(s)]:splitLoose(s);}
 // The wrist can briefly pull a long chain faster than local hinge relaxation
 // propagates. Bound that strain while preserving the grip and cyclic closure.
 function limitStretch(s){
  const n=s.nodes,faces=n.length-1,max=pitch*1.35,max2=max*max;
  let stretched=false;
  for(let i=0;i<faces;i++){
   const a=n[i],b=n[i+1],x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
   if(x*x+y*y+z*z>max2){stretched=true;break;}
  }
  if(!stretched)return;
  const edges=s.frames,mean=[0,0,0],target=pitch*1.25;
  for(let i=0;i<faces;i++){
   const a=n[i],b=n[i+1],scale=Math.min(1,target/(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])||1));
   for(let k=0;k<3;k++){const v=(b[k]-a[k])*scale;edges[i*3+k]=v;mean[k]+=v;}
  }
  for(let k=0;k<3;k++)mean[k]=s.closed?mean[k]/faces:0;
  const factor=Math.min(1,max/(target+Math.hypot(...mean))),grip=s.grip??0;
  if(s.closed){
   for(let step=0;step<faces-1;step++){
    const i=(grip+step)%faces,j=(i+1)%faces;
    for(let k=0;k<3;k++)n[j][k]=n[i][k]+(edges[i*3+k]-mean[k])*factor;
   }
   for(let k=0;k<3;k++)n[faces][k]=n[0][k];
  }else{
   for(let i=grip;i<faces;i++)for(let k=0;k<3;k++)n[i+1][k]=n[i][k]+edges[i*3+k];
   for(let i=grip-1;i>=0;i--)for(let k=0;k<3;k++)n[i][k]=n[i+1][k]-edges[i*3+k];
  }
 }
 // Position-based hinges keep a finite pitch. The second-neighbour limit
 // prevents a folded sheet from doubling through itself at a single hinge.
 function chainStep(s,pin,bounds,dt){
  if(s.asleep&&!pin)return;
  if(s.restoring)fitLooseBounds(s,bounds,true);
  const n=s.nodes,last=n.length-1,unique=s.closed?last:n.length,gripped=pin?s.grip%unique:-1,old=s.previous;
  // A closed band resists sharp folds around the return runs. Four-face
  // loops still have enough hinge travel for their square perimeter.
  const minDiagonal=s.closed?pitch*Math.min(1.90,1.96*Math.cos(Math.PI/last)):pitch*1.24;
  let motion=0;
  for(let i=0;i<unique;i++){
   const p=n[i],prev=old[i],damping=s.grounded[i] ? .69 : .962;
   const roll=s.contact[i],target=s.grounded[i];
   s.contact[i]=Math.abs(target-roll)<.005?target:roll+.28*(target-roll);
   motion=Math.max(motion,width*.5*Math.abs(s.contact[i]-roll));
   for(let k=0;k<3;k++){
    const v=Math.max(-.10,Math.min(.10,(p[k]-prev[k])*damping));
    prev[k]=p[k];p[k]+=v-(k===1?7.8*dt*dt:0);
   }
  }
  if(pin){
   const p=n[gripped],dx=pin[0]-p[0],dy=pin[1]-p[1],dz=pin[2]-p[2],dist=Math.hypot(dx,dy,dz);
   const f=Math.min(1,dt*5/Math.max(.00001,dist));
   p[0]+=dx*f;p[1]+=dy*f;p[2]+=dz*f;
  }
  function constrain(i,j,length,minimum){
   const a=n[i],b=n[j],x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],d=Math.hypot(x,y,z);
   if(d<.000001||minimum&&d>=length)return;
   const f=(d-length)/d,wa=i===gripped?0:j===gripped?1:.5,wb=j===gripped?0:1-wa;
   a[0]+=x*f*wa;a[1]+=y*f*wa;a[2]+=z*f*wa;b[0]-=x*f*wb;b[1]-=y*f*wb;b[2]-=z*f*wb;
  }
  for(let pass=0;pass<12;pass++){
   for(let j=0;j<last;j++){
    const i=gripped===last?last-j-1:j;
    if(i+2<unique)constrain(i,i+2,minDiagonal,true);
    else if(s.closed)constrain(i,i+2-unique,minDiagonal,true);
    constrain(i,(i+1)%unique,pitch,false);
   }
   if(s.closed)for(let k=0;k<3;k++)n[last][k]=n[0][k];
   looseFrames(n,s.axis,s.frames,s.contact,s.closed);
   for(let i=0;i<unique;i++){
    const h=i*6,p=n[i],f=s.frames;
    const x=sectionExtent(f,h);
    const y=sectionExtent(f,h+1);
    const z=sectionExtent(f,h+2);
    p[0]=Math.max(-bounds.x+x,Math.min(bounds.x-x,p[0]));p[2]=Math.max(-bounds.z+z,Math.min(bounds.z-z,p[2]));
    const surface=bounds.support?bounds.support(p,old[i],f,h):bounds.floor,bottom=surface+y;
    s.grounded[i]=p[1]<=surface+width*.55;
    p[1]=Math.min(bounds.ceiling-y,Math.max(bottom,p[1]));
   }
  }
  if(s.closed){
   for(let k=0;k<3;k++){n[last][k]=n[0][k];old[last][k]=old[0][k];}
   s.grounded[last]=s.grounded[0];s.contact[last]=s.contact[0];
  }
  limitStretch(s);
  fitLooseBounds(s,bounds);
  for(let i=0;i<=last;i++)motion=Math.max(motion,Math.hypot(n[i][0]-old[i][0],n[i][1]-old[i][1],n[i][2]-old[i][2]));
  s.rest=pin||motion>.0005?0:s.rest+dt;s.asleep=s.rest>.35;s.revision++;
 }
 function sectionExtent(frames,i){
  return width*.5*Math.abs(frames[i])+thickness*.5*Math.abs(frames[i+3]);
 }
 function fitLooseBounds(s,bounds,restoring=false){
  const n=s.nodes,last=n.length-1,old=s.previous;
  if(restoring){
   looseFrames(n,s.axis,s.frames,null,s.closed);
   for(let i=0;i<=last;i++){
    const p=n[i],surface=bounds.support?bounds.support(p,p,s.frames,i*6):bounds.floor;
    s.grounded[i]=s.contact[i]=p[1]<=surface+width*.55?1:0;
   }
  }
  // Rotating a bent hinge during the last projection can expose a corner.
  // Translate the complete strip by the residual; its frames and pitch then
  // stay exact, even if a wrist turns a nearly vertical link along the wall.
  looseFrames(n,s.axis,s.frames,s.contact,s.closed);
  let dxMin=0,dxMax=0,dzMin=0,dzMax=0,dyMin=0,dyMax=0;
  for(let i=0;i<=last;i++){
   const h=i*6,p=n[i],f=s.frames;
   const x=sectionExtent(f,h);
   const z=sectionExtent(f,h+2);
   dxMin=Math.max(dxMin,-bounds.x+x-p[0]);dxMax=Math.min(dxMax,bounds.x-x-p[0]);
   dzMin=Math.max(dzMin,-bounds.z+z-p[2]);dzMax=Math.min(dzMax,bounds.z-z-p[2]);
  }
  for(let i=0;i<=last;i++){
   const h=i*6,p=n[i],f=s.frames;
   p[0]+=dxMin+dxMax;p[2]+=dzMin+dzMax;
   const surface=bounds.support?bounds.support(p,old[i],f,h):bounds.floor;
   const y=sectionExtent(f,h+1);
   dyMin=Math.max(dyMin,surface+y-p[1]);dyMax=Math.min(dyMax,bounds.ceiling-y-p[1]);
  }
  if(dyMin||dyMax)for(const p of n)p[1]+=dyMin+dyMax;
  if(restoring){
   for(let i=0;i<=last;i++)for(let k=0;k<3;k++)old[i][k]=n[i][k];
   s.restoring=false;
  }
 }
 function looseFrames(nodes,axis,frames,contact=null,closed=false){
  let [wx,wy,wz]=axis;
  // Both faces meeting a hinge use the very same two edge vertices. Transport
  // the width along the centreline so the sheet cannot tear when the wrist turns.
  const last=nodes.length-1,unique=closed?last:nodes.length;
  for(let i=0;i<unique;i++){
   const a=nodes[i?i-1:closed?last-1:0],b=nodes[i===last?last:i+1];
   let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];const len=Math.hypot(x,y,z)||1;
   x/=len;y/=len;z/=len;const dot=x*wx+y*wy+z*wz;
   wx-=x*dot;wy-=y*dot;wz-=z*dot;
   if(Math.hypot(wx,wy,wz)<.01){
    if(Math.abs(y)<.8){wx=z;wy=0;wz=-x;}else{wx=0;wy=z;wz=-y;}
   }
   // A resting link rolls onto its broad face. Airborne hinges continue to
   // follow the wrist, including where a strip hangs off the workbench.
   const roll=contact?.[i]||0,horizontal=Math.hypot(x,z);
   if(roll&&horizontal>.01){
    const sign=z*wx-x*wz<0?-1:1;
    wx=wx*(1-roll)+roll*sign*z/horizontal;wy*=1-roll;wz=wz*(1-roll)-roll*sign*x/horizontal;
   }
   const widthLen=Math.hypot(wx,wy,wz)||1;wx/=widthLen;wy/=widthLen;wz/=widthLen;
   const h=i*6;frames[h]=wx;frames[h+1]=wy;frames[h+2]=wz;
   frames[h+3]=y*wz-z*wy;frames[h+4]=z*wx-x*wz;frames[h+5]=x*wy-y*wx;
  }
  if(closed)for(let k=0;k<6;k++)frames[last*6+k]=frames[k];
 }
 // Winding follows each exposed end, reusing its four rim vertices and the
 // crawler edge material. Interior hinges have no overlapping cap triangles.
 const startCap=[11,0,5,11,5,6],endCap=[8,7,2,8,2,1];
 function cap(data,at,faceStart,indices,frames,h,sign){
  const wx=frames[h],wy=frames[h+1],wz=frames[h+2],nx=frames[h+3],ny=frames[h+4],nz=frames[h+5];
  const tx=sign*(wy*nz-wz*ny),ty=sign*(wz*nx-wx*nz),tz=sign*(wx*ny-wy*nx);
  for(const j of indices){
   const source=(faceStart+j)*12;
   for(let c=0;c<12;c++)data[at+c]=data[source+c];
   data[at+3]=tx;data[at+4]=ty;data[at+5]=tz;
   data[at+10]=2;at+=12;
  }
 }
 function looseMesh(template,data,nodes,axis,frames,contact=null,closed=false,halfWidth=width/2,halfDepth=thickness/2){
  const faces=nodes.length-1;if(faces<1)return 0;
  looseFrames(nodes,axis,frames,contact,closed);
  for(let f=0;f<faces;f++)for(let j=0;j<24;j++){
   const k=(f*24+j)*6,o=k*2,i=f+template[k+1],h=i*6,side=template[k+2],depth=template[k+3],face=template[k+4];
   for(let c=0;c<3;c++){
    const w=frames[h+c],normal=frames[h+3+c];
    data[o+c]=nodes[i][c]+side*halfWidth*w+depth*halfDepth*normal;
    data[o+3+c]=face<2?normal*(face===0?1:-1):w*(face===2?-1:1);
   }
   for(let c=0;c<6;c++)data[o+6+c]=template[k+c];
  }
  const end=faces*24;
  if(closed)return end;
  cap(data,end*12,0,startCap,frames,0,-1);
  cap(data,(end+6)*12,end-24,endCap,frames,faces*6,1);
  return ribbonVertexCount(faces);
 }
 function validLoose(s,room){
  if(!s||!validStock(s.parts)||(s.sections===undefined?!sizes.includes(s.parts.length):!validSections(s.sections,s.parts.length))||
   s.closed!==undefined&&typeof s.closed!=='boolean'||!Array.isArray(s.nodes)||s.nodes.length!==s.parts.length*4+1||
   !Array.isArray(s.axis)||s.axis.length!==3||!s.axis.every(Number.isFinite)||Math.abs(Math.hypot(...s.axis)-1)>.01||
   !(s.grip===null||Number.isInteger(s.grip)&&s.grip>=0&&s.grip<s.nodes.length)||
   s.distance!==undefined&&(s.grip===null||!Number.isFinite(s.distance)||s.distance<.3||s.distance>2.5))return false;
  if(!s.nodes.every((p,i)=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&
   (!room||Math.abs(p[0])<=room.width/2+.01&&Math.abs(p[2])<=room.length/2+.01&&p[1]>=-.01&&p[1]<=room.height+.01)&&
   (!i||Math.hypot(...p.map((v,k)=>v-s.nodes[i-1][k]))<pitch*1.55)))return false;
  return !s.closed||s.nodes[0].every((v,k)=>Math.abs(v-s.nodes.at(-1)[k])<.00001);
 }
 function geometry(){
  const m=(furniture||root.QBitsFurniture).panelMesh(),{loop,surround,plate,screw,bezel,quad}=m;
  function block(material,x,y,z,w,h,d){
   const front=loop(x,y,w,h,z+d/2,.002),back=loop(x,y,w,h,z-d/2,.002);
   surround(material,front,back);plate(material,x,y,w,h,z+d/2,.002);
  }
  // Continuous reveal and four separately batched finishes, shared with the condenser.
  const rim=loop(0,0,.96,1.54,.023,.023),liner=loop(0,0,.918,1.498,.014,.017);
  surround('charcoal',loop(0,0,.966,1.546,-.014,.025),rim);
  surround('shadow',loop(0,0,.955,1.535,.010),loop(0,0,.955,1.535,-.678));
  plate('shadow',0,0,.958,1.538,-.680);
  surround('silver',rim,liner);surround('alloy',liner,loop(0,0,.885,1.466,-.002,.014));
  const mouth=loop(0,.252,.877,.927,.008,.024),throat=loop(0,.252,.818,.871,-.056,.022);
  surround('charcoal',loop(0,.252,.914,.969,.013,.020),mouth);surround('silver',mouth,throat);
  surround('alloy',throat,loop(0,.252,.797,.849,-.652,.018));
  plate('charcoal',0,.252,.803,.859,-.654,.018);
  for(const x of [-.332,.332]){
   plate('alloy',x,.258,.056,.744,-.644);
   plate('silver',x,.258,.012,.720,-.632);
   for(const y of [-.080,.582])screw(x,y,-.623,.014);
  }
  block('alloy',axisX,.682,axisZ,.195,.085,.185);
  block('silver',axisX,.635,axisZ,.163,.012,.160);
  for(let i=0;i<9;i++)plate('shadow',.22,.42-i*.027,.09,.009,-.638);
  // A return throat alongside the split pedestal carries the folded section.
  const slot=axisX+.269,lipZ=axisZ;
  for(const side of [-1,1]){
   block('alloy',slot+side*.046,deck-.058,lipZ,.069,.105,.156);
   block('silver',slot+side*.025,deck-.008,lipZ,.022,.009,.146);
   block('charcoal',slot,deck-.060,lipZ+side*.074,.152,.101,.009);
  }
  // Tile the front panel around real holes so the wells and the dispensing lip
  // meet the fascia even when the player looks across it from the side.
  const faceZ=.006;
  function frontBand(bottom,top,holes=[]){
   let left=-.45;
   for(const [a,b] of holes.concat([[.45,.45]])){
    if(a>left)quad('alloy',[left,bottom,faceZ],[a,bottom,faceZ],[a,top,faceZ],[left,top,faceZ]);
    left=b;
   }
  }
  const inputs=sizes.map((_,i)=>[inletX(i)-.084,inletX(i)+.084]);
  frontBand(-.743,-.708);frontBand(-.708,-.547,inputs);frontBand(-.547,-.380);
  frontBand(-.380,-.318,[[outlet.x-.119,outlet.x+.119]]);frontBand(-.318,-.218);
  surround('charcoal',loop(0,-.479,.918,.542,.013,.012),loop(0,-.479,.891,.516,.006,.010));
  for(const x of [-.423,.423])for(const y of [-.725,-.245])screw(x,y,.013,.007);
  for(let i=0;i<4;i++){
   bezel(inletX(i),-.628,.173,.171,.017,.014,.124);
   plate('silver',inletX(i),-.702,.13,.009,.017,.002);
   const x=buttonX(i);bezel(x,-.342,.090,.068,.008,.012,.011);
   for(let j=0;j<=i;j++)plate('silver',x+(j-i/2)*.013,-.341,.006,.020,.016,.002);
  }
  bezel(outlet.x,outlet.y,.246,.070,.012,.023,.108);
  for(let i=0;i<2;i++)bezel(-.266+i*.145,-.450,.128,.063,.009,.018,.012);
  // Embossed play triangle and two bars distinguish cycle controls at a glance.
  quad('silver',[-.282,-.466,.021],[-.250,-.450,.021],[-.282,-.434,.021],[-.282,-.454,.021]);
  for(const dx of [-.012,.012])plate('silver',-.121+dx,-.450,.010,.025,.021);
  for(const x of [-.444,.444])for(const y of [-.725,.714])screw(x,y,.022,.008);
  return m.finish();
 }
 root.QBitsTreadPress={sizes,keys,lengthOf,keyFor,stripParts,stripSections,stripKey,packStrip,validStoredStrip,validSections,
  joinReach,maxParts,joinLoose,closeLoose,openLoose,splitLoose,shakeLoose,ringNodes,stroke,issue,duration,outputCount,issuing,blank,start,tick,reserved,material,valid,pose,
  hanging,inside,ribbon,ribbonVertexCount,looseState,chainStep,fitLooseBounds,looseFrames,looseMesh,validLoose,validStrip,geometry,inletX,buttonX,outlet,deck,axisX,axisZ,width,thickness};
 if(typeof module==='object'&&module.exports)module.exports=root.QBitsTreadPress;
})(typeof window==='object'?window:globalThis);
