// The job owns its original Q-bits from reservation to pickup. Motion is sampled
// from one clock, so a save between the jaws closing and the strip emerging is exact.
(function(root){
 'use strict';
 const common=typeof module==='object'&&module.exports;
 const crawler=common?require('./crawler-track.js'):null,furniture=common?require('./furniture-models.js'):null;
 const sizes=[1,2,3,4],keys=sizes.map(n=>'wincha-'+n);
 const stroke=3.60,issue=1.25,face=.09,width=.09,deck=-.078,axisX=-.06,axisZ=-.30;
 const inletX=i=>(i-1.5)*.207,buttonX=i=>-.342+i*.104;
 const outlet={x:.276,y:-.349,z:.024};
 const lengthOf=key=>keys.indexOf(key)+1;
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
  for(const strip of strips||[])parts.push(...strip);
  for(const item of loose||[])parts.push(...item.parts);
  return parts;
 }
 function validStrip(a){return Array.isArray(a)&&sizes.includes(a.length)&&a.every(q=>Number.isSafeInteger(q?.id)&&q.id>0&&(crawler||root.QBitsCrawler).material(q)&&q.mood.energy>=0&&q.mood.energy<=1);}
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
  const crush=span(t,1.82,2.12),ram=.30-(.30-deck-.09)*span(t,1.48,1.82)-(.09-.005)*crush+(.30-deck-.005)*span(t,2.22,2.60);
  return {pressing,index,t,gate:span(t,.53,.87)*(1-span(t,1.40,1.63)),
   cubeX:x+(axisX-x)*slide,cubeY:-.627+.23*slide+(deck+.045+.397)*rise-.0425*crush,
   cubeZ:.003+(axisZ-.003)*retreat,cubeH:.09-.085*crush,ram,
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
   nodes.push([.008+.016*Math.sin(i*Math.PI*.5)*(1-unfold)-dip,.006+Math.min(s,.263)+Math.min(.004,dip*.05)]);
  }
  return nodes;
 }
 // Use the crawler's own face coordinates, thickness and fragment shader.
 // The first pair is position/normal, the second pair carries crawler UVs.
 function ribbon(template,data,nodes,widthScale=1,scale=1){
  const count=nodes.length-1;
  for(let f=0;f<count;f++){
   const a=nodes[f],b=nodes[f+1],dy=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dy,dz)||1,ny=dz/len,nz=-dy/len;
   for(let j=0;j<24;j++){
    const k=(f*24+j)*6,o=k*2,end=template[k+1],w=template[k+2],depth=template[k+3],surface=template[k+4],v=end?b:a;
    data[o]=w*width*widthScale*scale/2;data[o+1]=(v[0]+ny*depth*.001)*scale;data[o+2]=(v[1]+nz*depth*.001)*scale;
    const normal=surface===0?1:surface===1?-1:0;
    data[o+3]=surface>=2?(surface===2?-1:1):0;data[o+4]=ny*normal;data[o+5]=nz*normal;
    for(let c=0;c<6;c++)data[o+6+c]=template[k+c];
   }
  }
  return count*24;
 }
 const pitch=.09;
 function looseState(parts,nodes,axis){
  return {parts,nodes,previous:nodes.map(p=>p.slice()),axis,grip:null,rest:0,asleep:false,revision:0};
 }
 // Position-based hinges keep a finite pitch. The second-neighbour limit
 // prevents a folded sheet from doubling through itself at a single hinge.
 function chainStep(s,pin,bounds,dt){
  if(s.asleep&&!pin)return;
  const n=s.nodes,last=n.length-1,gripped=pin?s.grip:-1,old=s.previous;
  let motion=0;
  for(let i=0;i<=last;i++){
   const p=n[i],prev=old[i];
   for(let k=0;k<3;k++){
    const v=Math.max(-.10,Math.min(.10,(p[k]-prev[k])*(p[1]<=bounds.floor+.004?.69:.962)));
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
    if(i+2<=last)constrain(i,i+2,pitch*1.24,true);
    constrain(i,i+1,pitch,false);
   }
   for(const p of n){
    p[0]=Math.max(-bounds.x,Math.min(bounds.x,p[0]));p[2]=Math.max(-bounds.z,Math.min(bounds.z,p[2]));
    p[1]=Math.min(bounds.ceiling,Math.max(bounds.floor,bounds.support?bounds.support(p):bounds.floor,p[1]));
   }
  }
  for(let i=0;i<=last;i++)motion=Math.max(motion,Math.hypot(n[i][0]-old[i][0],n[i][1]-old[i][1],n[i][2]-old[i][2]));
  s.rest=pin||motion>.0005?0:s.rest+dt;s.asleep=s.rest>.35;s.revision++;
 }
 function looseMesh(template,data,nodes,axis,frames){
  let [wx,wy,wz]=axis;
  // Both faces meeting a hinge use the very same two edge vertices. Transport
  // the width along the centreline so the sheet cannot tear when the wrist turns.
  for(let i=0;i<nodes.length;i++){
   const a=nodes[Math.max(0,i-1)],b=nodes[Math.min(i+1,nodes.length-1)];
   let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];const len=Math.hypot(x,y,z)||1;
   x/=len;y/=len;z/=len;const dot=x*wx+y*wy+z*wz;
   wx-=x*dot;wy-=y*dot;wz-=z*dot;
   if(Math.hypot(wx,wy,wz)<.01){
    if(Math.abs(y)<.8){wx=z;wy=0;wz=-x;}else{wx=0;wy=z;wz=-y;}
   }
   const widthLen=Math.hypot(wx,wy,wz)||1;wx/=widthLen;wy/=widthLen;wz/=widthLen;
   const h=i*6;frames[h]=wx;frames[h+1]=wy;frames[h+2]=wz;
   frames[h+3]=y*wz-z*wy;frames[h+4]=z*wx-x*wz;frames[h+5]=x*wy-y*wx;
  }
  for(let f=0;f<nodes.length-1;f++)for(let j=0;j<24;j++){
   const k=(f*24+j)*6,o=k*2,i=f+template[k+1],h=i*6,side=template[k+2],depth=template[k+3],face=template[k+4];
   for(let c=0;c<3;c++){
    const w=frames[h+c],normal=frames[h+3+c];
    data[o+c]=nodes[i][c]+side*width*.5*w+depth*.001*normal;
    data[o+3+c]=face<2?normal*(face===0?1:-1):w*(face===2?-1:1);
   }
   for(let c=0;c<6;c++)data[o+6+c]=template[k+c];
  }
  return (nodes.length-1)*24;
 }
 // A right work glove pinches one edge. Its rounded leather shell and cuff
 // are static meshes. Only their common wrist transform follows the held joint.
 function gloveGeometry(){
  const leather=[],cuff=[];
  function sweep(target,path){
   const rings=path.map((p,i)=>{
    const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],h=Math.hypot(dx,dz)||1,d=Math.hypot(dx,dy,dz)||1;
    const u=[dz/h,0,-dx/h],v=[-dx*dy/(h*d),h/d,-dz*dy/(h*d)];
    return Array.from({length:10},(_,j)=>{
     const c=Math.cos(j*Math.PI/5),s=Math.sin(j*Math.PI/5);
     const xyz=u.map((x,k)=>p[k]+p[3]*c*x+p[4]*s*v[k]);
     const normal=u.map((x,k)=>c*x/p[3]+s*v[k]/p[4]),n=Math.hypot(...normal);
     return [...xyz,...normal.map(x=>x/n)];
    });
   });
   for(let i=1;i<rings.length;i++)for(let j=0;j<10;j++){
    const a=rings[i-1],b=rings[i],k=(j+1)%10;
    target.push(...a[j],...a[k],...b[j],...a[k],...b[k],...b[j]);
   }
  }
  sweep(leather,[[.049,.001,-.009,.009,.015],[.058,.000,.001,.030,.034],[.076,-.009,.023,.035,.035],[.097,-.024,.052,.029,.027],[.111,-.034,.068,.024,.023]]);
  // The index and thumb meet on opposite sides of the strip. The other
  // fingers curl progressively farther from the edge, following the palm.
  for(let i=0;i<4;i++){
   const h=.018-i*.014,reach=i*.006;
   sweep(leather,[[.073,h,.015,.010,.009],[.060,h+.004,-.001,.012,.009],[.046+reach,h+.004,-.018,.011,.008],[.025+reach,h,-.016,.009,.007],[.020+reach,h-.003,-.007,.007,.006],[.022+reach,h-.004,-.003,.002,.003]]);
  }
  sweep(leather,[[.072,-.004,.034,.012,.017],[.058,.003,.025,.013,.012],[.046,.013,.016,.011,.010],[.034,.017,.009,.009,.008],[.026,.015,.005,.005,.006],[.024,.014,.004,.002,.003]]);
  sweep(cuff,[[.097,-.024,.050,.030,.028],[.099,-.026,.053,.032,.030],[.111,-.033,.069,.031,.029],[.114,-.036,.073,.028,.026]]);
  sweep(leather,[[.111,-.033,.067,.027,.025],[.122,-.043,.085,.030,.027],[.159,-.071,.140,.036,.032],[.210,-.105,.204,.041,.039]]);
  return {leather,cuff};
 }
 function validLoose(s,room){
  if(!s||!validStrip(s.parts)||!Array.isArray(s.nodes)||s.nodes.length!==s.parts.length*4+1||
   !Array.isArray(s.axis)||s.axis.length!==3||!s.axis.every(Number.isFinite)||Math.abs(Math.hypot(...s.axis)-1)>.01||
   !(s.grip===null||Number.isInteger(s.grip)&&s.grip>=0&&s.grip<s.nodes.length))return false;
  return s.nodes.every((p,i)=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&
   (!room||Math.abs(p[0])<=room.width/2+.01&&Math.abs(p[2])<=room.length/2+.01&&p[1]>=-.01&&p[1]<=room.height+.01)&&
   (!i||Math.hypot(...p.map((v,k)=>v-s.nodes[i-1][k]))<pitch*1.55));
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
 root.QBitsTreadPress={sizes,keys,lengthOf,stroke,issue,duration,outputCount,issuing,blank,start,tick,reserved,material,valid,pose,
  hanging,inside,ribbon,looseState,chainStep,looseMesh,validLoose,validStrip,geometry,gloveGeometry,inletX,buttonX,outlet,deck,axisX,axisZ,width};
 if(typeof module==='object'&&module.exports)module.exports=root.QBitsTreadPress;
})(typeof window==='object'?window:globalThis);
