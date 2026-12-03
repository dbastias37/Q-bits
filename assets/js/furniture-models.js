/* Lightweight box assemblies derived from the user-supplied desk and honeycomb
 * references. Geometry, source credits and simplification: docs/FURNITURE_MODELS.md.
 * The honeycomb arrangement is adapted from re:3D (CC BY-SA 4.0). */
(function(root,factory){'use strict';const model=factory();if(typeof module==='object'&&module.exports)module.exports=model;else root.QBitsFurniture=model;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const VERSION=1,GRAY=[.82,.84,.83,1],LEAD=[.39,.44,.43,1];
 const box=(name,p,half,color=GRAY,angle=0)=>({name,p,q:[0,0,Math.sin(angle/2),Math.cos(angle/2)],half,color:color.slice()});
 function bounds(parts){
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(const part of parts){const [x,y,z,w]=part.q,m=[[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]];
   for(let i=0;i<3;i++){const extent=m[i].reduce((sum,value,j)=>sum+Math.abs(value)*part.half[j],0);min[i]=Math.min(min[i],part.p[i]-extent);max[i]=Math.max(max[i],part.p[i]+extent);}}
  return {min,max};
 }
 const finishes=Object.freeze({charcoal:[.145,.17,.18,1],alloy:[.42,.47,.48,1],silver:[.74,.77,.77,1],shadow:[.035,.045,.052,1]});
 // Cabinet panels are drawn in local XY, with +Z facing the player.
 // Batch the faces, chamfers and fasteners once per material.
 function panelMesh(){
    const batches={charcoal:[],alloy:[],silver:[],shadow:[]};
    function quad(material,a,b,c,d){
      const u=b.map((v,i)=>v-a[i]),v=d.map((k,i)=>k-a[i]);
      const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      const length=Math.hypot(...n)||1,normal=n.map(k=>k/length);
      for(const p of [a,b,c,a,c,d])batches[material].push(...p,...normal);
    }
    function loop(x,y,w,h,z,bevel=.008){
      const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,k=Math.min(bevel,w/3,h/3);
      return [[l+k,b],[r-k,b],[r,b+k],[r,t-k],[r-k,t],[l+k,t],[l,t-k],[l,b+k]].map(([a,c])=>[a,c,z]);
    }
    function surround(material,outer,inner,...openEdges){
      for(let i=0;i<outer.length;i++){
        if(openEdges.includes(i))continue;
        const j=(i+1)%outer.length;quad(material,outer[i],outer[j],inner[j],inner[i]);
      }
    }
    function plate(material,x,y,w,h,z,bevel=.008){
      const points=loop(x,y,w,h,z,bevel);
      for(let i=1;i<points.length-1;i++)batches[material].push(...points[0],0,0,1,...points[i],0,0,1,...points[i+1],0,0,1);
    }
    function screw(x,y,z,r){
      const rim=[],cap=[];
      for(let i=0;i<12;i++){
        const a=2*Math.PI*i/12;rim.push([x+r*Math.cos(a),y+r*Math.sin(a),z]);
        cap.push([x+.75*r*Math.cos(a),y+.75*r*Math.sin(a),z+.002]);
      }
      surround('silver',rim,cap);
      for(let i=1;i<cap.length-1;i++)batches.alloy.push(...cap[0],0,0,1,...cap[i],0,0,1,...cap[i+1],0,0,1);
      plate('shadow',x,y,r*.95,r*.22,z+.003,.0005);
    }
    function bezel(x,y,w,h,rim,z,depth){
      const outer=loop(x,y,w,h,z,.016),lip=loop(x,y,w-.012,h-.012,z+.004,.012);
      const inner=loop(x,y,w-rim*2,h-rim*2,z-depth,.008);
      surround('silver',outer,lip);surround('alloy',lip,inner);
      plate('shadow',x,y,w-rim*2,h-rim*2,z-depth-.0004,.008);
    }
    const finish=()=>Object.fromEntries(Object.entries(batches).filter(([,data])=>data.length).map(([key,data])=>[key,new Float32Array(data)]));
    return {quad,loop,surround,plate,screw,bezel,finish};
 }
 function equipmentGeometry(kind){
  const m=panelMesh(),{quad,loop,surround,plate,screw,bezel}=m;
  if(kind==='deskTop'){
   // The working face is flat. A thin scribed line and registration corners
   // delineate the pad without putting steps beneath the player's parts.
   surround('silver',loop(0,0,1.387,.788,.001,.021),loop(0,0,1.362,.763,.002,.016));
   plate('charcoal',0,0,1.362,.763,.0015,.016);
   plate('alloy',0,0,1.252,.666,.0021,.022);
   for(const x of [-1,1])for(const y of [-1,1]){
    screw(x*.657,y*.355,.0026,.010);
    plate('silver',x*.571,y*.297,.064,.003,.0029,.001);
    plate('silver',x*.602,y*.275,.003,.047,.003,.001);
   }
   for(let i=-8;i<=8;i++)plate('silver',i*.056,-.357,.002,i%4===0?.020:.009,.0028,.0004);
   for(const x of [-.51,.51])for(const y of [-.245,.245]){
    plate('charcoal',x,y,.021,.021,.003,.007);
    plate('shadow',x,y,.011,.011,.0036,.004);
   }
  }else if(kind==='deskPanel'){
   for(const sign of [-1,1]){
    const x=sign*.324;
    bezel(x,-.307,.60,.405,.017,.009,.006);
    plate('alloy',x,-.307,.551,.359,.004,.019);
    for(const dx of [-.263,.263])for(const dy of [-.158,.158])screw(x+dx,-.307+dy,.006,.009);
    for(let i=0;i<4;i++)plate('charcoal',x,-.370+i*.019,.259,.008,.006,.004);
   }
  }else if(kind==='hubFace'){
   // Nominal HUB is 2.40 by 1.08 m. Its fixed jamb carries the live controls.
   surround('silver',loop(0,0,2.394,1.074,.021,.028),loop(0,0,2.364,1.044,.027,.021));
   surround('charcoal',loop(0,0,2.364,1.044,.027,.021),loop(0,0,2.304,.982,.022,.018));
   bezel(.055,.012,2.11,.855,.024,.028,.004);
   plate('alloy',.055,.012,2.024,.767,.025,.014);
   for(const side of [-1,1]){
    const x=.055+side*.493;
    plate('charcoal',x,.012,.962,.717,.026,.018);
    plate('alloy',x,.013,.932,.685,.027,.016);
    for(let i=0;i<4;i++)plate('charcoal',x,-.12+i*.044,.67,.014,.029,.005);
   }
   for(const x of [-1.144,1.144])for(const y of [-.475,.475])screw(x,y,.029,.014);
  }else if(kind==='hubDeck'){
   // Registration marks and feed direction lie flush with the usable bed.
   surround('silver',loop(0,0,2.17,.94,.0018,.026),loop(0,0,2.153,.926,.0021,.022));
   for(const s of [-1,1]){
    plate('charcoal',s*1.047,0,.018,.86,.0026,.007);
    for(const end of [-1,1]){
     plate('silver',s*.856,end*.372,.128,.007,.003,.002);
     plate('silver',s*.917,end*.331,.007,.083,.003,.002);
    }
   }
   for(const y of [-.31,-.24])for(const sign of [-1,1]){
    const arrow=[[0,y+.048,.0028],[sign*.079,y,.0028],[sign*.079,y-.011,.0028],[0,y+.037,.0028]];
    quad('silver',...(sign>0?arrow.reverse():arrow));
   }
  }else if(kind==='hubNose'){
   plate('charcoal',0,0,2.272,.031,.001,.006);
   plate('alloy',0,0,1.98,.020,.002,.004);
   plate('shadow',0,0,.31,.013,.003,.004);
   plate('silver',0,-.004,.27,.004,.004,.001);
  }else if(kind==='tankGauge'){
   // Narrow sight gauge leaves the liquid visible on either side.
   bezel(0,1.05,.127,1.255,.011,.366,.006);
   plate('charcoal',0,1.05,.090,1.181,.363,.009);
   for(let i=0;i<=10;i++)plate('silver',.028,.505+i*.105,i%5===0?.026:.015,.004,.365,.001);
   for(const y of [.447,1.653])screw(0,y,.369,.008);
   surround('silver',loop(.19,.35,.091,.078,.348,.009),loop(.19,.35,.062,.047,.346,.006));
  }
  return m.finish();
 }
 function desk(){
  // Local origin is the centre of the usable top. Floor is y=-.6.
  // The source's continuous L profile stays open beneath the working side.
  const parts=[
   box('top',[0,-.015,0],[.7,.015,.4],finishes.alloy),
   box('edge-band',[0,-.040,0],[.7,.010,.4],finishes.charcoal),
   box('rear-panel',[0,-.316,-.355],[.665,.266,.035],finishes.charcoal),
   box('foot',[0,-.591,-.355],[.665,.009,.035],LEAD),
   box('status-inlay',[.49,-.040,.4005],[.055,.004,.0005],[.27,.79,.75,1])
  ];
  return {version:VERSION,parts,bounds:bounds(parts),surfaceHalf:[.7,0,.4],surfaceY:0,aimBox:{p:[0,-.3,0],half:[.7,.3,.4]},source:'scifi_desk.glb',attribution:{title:'SciFi Desk',author:'Sousinho',url:'https://sketchfab.com/3d-models/scifi-desk-d4a09022a8874ae6bdc44b3e42a6ea6c',license:'Sketchfab Standard',licenseUrl:'https://sketchfab.com/licenses'}};
 }
 function shelf(){
  // XY is the wall plane. Front is +Z; y=0 is the lowest physical edge.
  // Fifteen original hexagons, retaining the stepped six-column silhouette.
  const radius=.16,thickness=.012,depth=.24,h=Math.sqrt(3)*radius;
  const columns=[[.5,1.5],[1,2],[.5,1.5,2.5],[1,2,3],[.5,1.5,2.5],[2,3]];
  const cells=[],parts=[],edges=new Set();
  for(const [column,rows]of columns.entries())for(const row of rows){
   const x=(column-2.5)*1.5*radius,y=row*h+thickness/2,index=cells.length;
   cells.push({index,column,row,p:[x,y,depth/2],radius:radius-thickness,halfDepth:depth/2});
   const vertices=Array.from({length:6},(_,i)=>[x+Math.cos(i*Math.PI/3)*radius,y+Math.sin(i*Math.PI/3)*radius]);
   for(let i=0;i<6;i++){
    const a=vertices[i],b=vertices[(i+1)%6],key=[a.map(v=>v.toFixed(6)).join(','),b.map(v=>v.toFixed(6)).join(',')].sort().join('|');
    if(edges.has(key))continue;edges.add(key);
    // Small overlaps close the mitres. Rendered boxes and colliders are identical.
    parts.push(box('hex-edge-'+parts.length,[(a[0]+b[0])/2,(a[1]+b[1])/2,depth/2],[(radius+thickness*.6)/2,thickness/2,depth/2],GRAY,Math.atan2(b[1]-a[1],b[0]-a[0])));
   }
  }
  return {version:VERSION,parts,cells,bounds:bounds(parts),source:'honeycomb_shelf.glb',attribution:{title:'Honeycomb Shelf',author:'re:3D',url:'https://sketchfab.com/3d-models/honeycomb-shelf-181888b5bfbc48019061529af3270839',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',scope:'Adapted honeycomb geometry and arrangement only'}};
 }
 return Object.freeze({VERSION,desk,shelf,finishes,panelMesh,equipmentGeometry});
});
