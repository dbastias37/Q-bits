/* A section is always the four side faces of one Q-bit. Distances are metres. */
(function(root){
 'use strict';
 const facesPerCube=4, tolerance=.10, skin=.002, clearance=.002;
 function fit(distance,envelope,unit){
  if(![distance,envelope,unit].every(v=>Number.isFinite(v)&&v>0))return null;
  // Even the chord midway between two hinges must clear the rotating cube.
  // Use the longest allowed pitch to bound its sagitta for every phase.
  const minimumRadius=Math.hypot(envelope+clearance+skin/2,unit*(1+tolerance)/2);
  // A small take-up allowance can absorb rounding to a whole four-face
  // section. Select the closest pitch among the two adjacent section counts.
  const lower=Math.max(1,Math.floor((2*distance+2*Math.PI*minimumRadius)/(facesPerCube*unit)));
  let radius=minimumRadius,count=lower,best=Infinity;
  for(const n of [lower,lower+1]){
   const ideal=(facesPerCube*n*unit-2*distance)/(2*Math.PI);
   const r=Math.min(minimumRadius+.10*unit,Math.max(minimumRadius,ideal));
   const error=Math.abs((2*distance+2*Math.PI*r)/(facesPerCube*n*unit)-1);
   if(error<best){best=error;count=n;radius=r;}
  }
  const length=2*distance+2*Math.PI*radius,faces=count*facesPerCube;
  const pitch=length/faces,adjustment=pitch/unit-1;
  const minimum=2*radius+skin;
  const nextCount=Math.max(count,Math.ceil((2*minimum+2*Math.PI*radius)/(facesPerCube*unit*(1+tolerance))));
  return {distance,envelope,radius,length,count,faces,pitch,adjustment,
   idealCount:nextCount,idealDistance:Math.max(minimum,(nextCount*facesPerCube*unit-2*Math.PI*radius)/2),
   ok:distance>=minimum&&Math.abs(adjustment)<=tolerance+1e-9};
 }
 // Equal-radius wheels share the outward parallel curve of their center hull.
 // Straight runs use the original analytic capsule, regardless of axle count.
 function contour(points,envelope,unit){
  if(!Array.isArray(points)||points.length<2||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))return null;
  const ordered=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  function half(list){
   const h=[];
   for(const p of list){
    while(h.length>=2){
     const a=h[h.length-2],b=h[h.length-1],dx=b[0]-a[0],dy=b[1]-a[1];
     if(dx*(p[1]-a[1])-dy*(p[0]-a[0])>.0001*Math.hypot(dx,dy))break;
     h.pop();
    }
    h.push(p);
   }
   return h.slice(0,-1);
  }
  const hull=half(ordered).concat(half(ordered.slice().reverse()));
  const edges=hull.map((p,i)=>{
   const q=hull[(i+1)%hull.length],dx=q[0]-p[0],dy=q[1]-p[1],length=Math.hypot(dx,dy);
   return {p,q,dx:dx/length,dy:dy/length,length};
  });
  if(edges.length<2||edges.some(e=>e.length<.00001))return null;
  const perimeter=edges.reduce((n,e)=>n+e.length,0),result=fit(perimeter/2,envelope,unit);
  if(!result)return null;
  const xs=hull.map(p=>p[0]),ys=hull.map(p=>p[1]);
  result.mid=[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];
  result.extent=Math.max(...hull.map(p=>Math.hypot(p[0]-result.mid[0],p[1]-result.mid[1])));
  if(hull.length===2&&Math.abs(hull[0][0])+Math.abs(hull[0][1])+Math.abs(hull[1][1])<.0001)return result;
  result.edges=edges;const pieces=[];let at=0;
  for(let i=0;i<edges.length;i++){
   const e=edges[i],next=edges[(i+1)%edges.length],nx=e.dy,ny=-e.dx,angle=Math.atan2(ny,nx);
   pieces.push({at,end:at+e.length,x:e.p[0]+result.radius*nx,y:e.p[1]+result.radius*ny,dx:e.dx,dy:e.dy,nx,ny});at+=e.length;
   const turn=wrap(Math.atan2(-next.dx,next.dy)-angle,Math.PI*2),arc=result.radius*turn;
   pieces.push({at,end:at+arc,x:e.q[0],y:e.q[1],angle});at+=arc;
  }
  result.pieces=pieces;return result;
 }
 function hullDistance(edges,x,y){
  let min=Infinity,inside=true;
  for(const e of edges){
   const dx=x-e.p[0],dy=y-e.p[1],along=Math.max(0,Math.min(e.length,dx*e.dx+dy*e.dy));
   min=Math.min(min,Math.hypot(dx-along*e.dx,dy-along*e.dy));if(e.dx*dy-e.dy*dx<0)inside=false;
  }
  return inside?-min:min;
 }
 function curvePoint(plan,s){
  const pieces=plan.pieces;s=wrap(s,plan.length);
  let lo=0,hi=pieces.length-1;
  while(lo<hi){const k=(lo+hi)>>1;if(s>=pieces[k].end)lo=k+1;else hi=k;}
  const e=pieces[lo],d=s-e.at;
  if(e.angle===undefined)return [e.x+d*e.dx,e.y+d*e.dy,e.nx,e.ny];
  const a=e.angle+d/plan.radius,nx=Math.cos(a),ny=Math.sin(a);
  return [e.x+plan.radius*nx,e.y+plan.radius*ny,nx,ny];
 }
 // Only non-collinear hulls need a streamed buffer. Shared hinge positions
 // are evaluated once per face. Stationary geometry remains resident on GPU.
 function poseMesh(plan,template,out,start,faces,phase,backward){
  const sign=backward?-1:1,n=Math.ceil(faces),half=skin/2;
  let a=curvePoint(plan,start*plan.pitch+phase),index=0;
  for(let f=0;f<n;f++){
   const b=curvePoint(plan,(start+sign*(f+1))*plan.pitch+phase),dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
   const nx=sign*dy/length,ny=-sign*dx/length,portion=Math.min(1,faces-f);
   for(let v=0;v<24;v++){
    const i=(f*24+v)*6,end=template[i+1],side=template[i+2],depth=template[i+3],surface=template[i+4],u=end*portion;
    out[index++]=a[0]+u*dx+half*depth*(a[2]+u*(b[2]-a[2]));
    out[index++]=a[1]+u*dy+half*depth*(a[3]+u*(b[3]-a[3]));out[index++]=side*plan.width/2;
    const normal=surface===0?1:surface===1?-1:0;
    out[index++]=nx*normal;out[index++]=ny*normal;out[index++]=surface===2?-1:surface===3?1:0;
    out[index++]=f;out[index++]=end;out[index++]=side;out[index++]=depth;out[index++]=surface;out[index++]=0;
   }
   a=b;
  }
 }
 function wrap(x,length){return x-Math.floor(x/length)*length;}
 // Origin is the first wheel; travel starts underneath and goes to the second.
 function sample(layout,s){
  if(layout.pieces)return curvePoint(layout,s).slice(0,2);
  const {radius:r,distance:d,length}=layout,arc=Math.PI*r;
  s=wrap(s,length);
  if(s<d)return [s,-r];
  s-=d;if(s<arc){const a=s/r;return [d+r*Math.sin(a),-r*Math.cos(a)];}
  s-=arc;if(s<d)return [d-s,r];
  const a=(s-d)/r;return [-r*Math.sin(a),r*Math.cos(a)];
 }
 // One immutable vertex stream per scene. Vertex position encodes link, end
 // and side; normal encodes shell depth and face orientation for the shader.
 function mesh(faces){
  const data=[];
  for(let f=0;f<faces;f++){
   const quad=(corners,surface)=>{for(const k of [0,1,2,0,2,3]){const [end,side,depth]=corners[k];data.push(f,end,side,depth,surface,0);}};
   quad([[0,-1,1],[1,-1,1],[1,1,1],[0,1,1]],0);
   quad([[0,1,-1],[1,1,-1],[1,-1,-1],[0,-1,-1]],1);
   for(const side of [-1,1])quad([[0,side,-1],[1,side,-1],[1,side,1],[0,side,1]],side<0?2:3);
  }
  return data;
 }
 function material(p){
  const mood=p?.mood;
  return p?.shape==='cube'&&p.weight===1&&Number.isFinite(mood?.energy)&&
   !mood.rail&&!mood.gripper&&!mood.externalBattery&&!mood.production&&!mood.matter&&!mood.cutter&&!mood.flight&&!mood.trajectory&&
   !root.QBitsWorkshop?.hasAdaptation(p);
 }
 function valid(records,joints,stock){
  if(records===undefined)return true;
  if(!Array.isArray(records)||!Array.isArray(joints)||records.length>joints.length/2)return false;
  const used=new Set(),jointIds=new Set(joints.filter(r=>!r.servo).map(r=>r.aId));
  for(const t of records){
   const axles=t?.axles??[t?.first,t?.second];
   if(!t||!Array.isArray(axles)||axles.length<2||axles.length>joints.length||axles[0]!==t.first||axles[1]!==t.second||
      new Set(axles).size!==axles.length||!axles.every(id=>jointIds.has(id)&&!used.has(id))||
      ![1,-1].includes(t.side)||typeof t.closed!=='boolean'||!Number.isFinite(t.phase)||
      !Number.isInteger(t.back)||!Array.isArray(t.stock)||!t.stock.length||t.stock.length>2000||
      t.back<0||t.back>t.stock.length||t.manual!==undefined&&(!t.closed||![1,-1].includes(t.manual))||t.driveSign!==undefined&&![1,-1].includes(t.driveSign)||!t.stock.every(p=>material(p)&&stock(p)))return false;
   // Entries are original, indivisible press sections in feed order. A
   // negative length was fed backwards from the other end of the track.
   if(t.sections!==undefined&&(!Array.isArray(t.sections)||t.sections.length>t.stock.length||
      !t.sections.every(n=>Number.isSafeInteger(n)&&n!==0)||
      t.sections.reduce((total,n)=>total+Math.abs(n),0)!==t.stock.length))return false;
   for(const id of axles)used.add(id);
  }
  return true;
 }
 const api={facesPerCube,tolerance,skin,fit,contour,hullDistance,poseMesh,sample,wrap,mesh,material,valid};
 root.QBitsCrawler=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis);
