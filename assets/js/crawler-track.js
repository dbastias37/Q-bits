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
 function wrap(x,length){return x-Math.floor(x/length)*length;}
 // Origin is the first wheel; travel starts underneath and goes to the second.
 function sample(layout,s){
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
   if(!t||![t.first,t.second].every(id=>jointIds.has(id)&&!used.has(id))||t.first===t.second||
      ![1,-1].includes(t.side)||typeof t.closed!=='boolean'||!Number.isFinite(t.phase)||
      !Number.isInteger(t.back)||!Array.isArray(t.stock)||!t.stock.length||t.stock.length>2000||
      t.back<0||t.back>t.stock.length||t.driveSign!==undefined&&![1,-1].includes(t.driveSign)||!t.stock.every(p=>material(p)&&stock(p)))return false;
   used.add(t.first);used.add(t.second);
  }
  return true;
 }
 const api={facesPerCube,tolerance,skin,fit,sample,wrap,mesh,material,valid};
 root.QBitsCrawler=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window==='object'?window:globalThis);
