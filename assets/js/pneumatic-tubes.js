(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.QBitsTubes=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const depth=-.48,mouthHeight=.16,lot=100;
  const walls=['north','east','south','west'],dx=[0,1,0,-1],dz=[-1,0,1,0];
  const turns={straight:0,left:3,right:1};
  const iconBoxes=[[-.39,0,0,.14,.9,1.16],[.39,0,0,.14,.9,1.16],[0,.39,0,.65,.12,1.16],[0,-.39,0,.65,.12,1.16]];
  const key=(x,z)=>x+','+z;
  function onWall(room,x,z,wall){
    return wall==='north'?z===0:wall==='south'?z===room.length-1:
      wall==='west'?x===0:wall==='east'&&x===room.width-1;
  }
  function start(room,port){
    if(!port||!walls.includes(port.wall)||!Number.isInteger(port.slot))return null;
    const {wall,slot}=port,horizontal=wall==='north'||wall==='south';
    if(slot<0||slot>=(horizontal?room.width:room.length))return null;
    return {x:horizontal?slot:wall==='west'?0:room.width-1,
      z:horizontal?(wall==='north'?0:room.length-1):slot,dir:(walls.indexOf(wall)+2)%4};
  }
  function advance(cell,turn){
    const dir=(cell.dir+turns[turn])%4;
    return {x:cell.x+dx[dir],z:cell.z+dz[dir],dir};
  }
  function trace(room,entry,steps,occupied=new Set()){
    const first=start(room,entry);
    if(!first||!Array.isArray(steps)||steps.length>=room.width*room.length)return null;
    const cells=[first],used=new Set();
    for(let i=0;i<cells.length;i++){
      const {x,z}=cells[i],k=key(x,z);
      if(x<0||z<0||x>=room.width||z>=room.length||used.has(k)||occupied.has(k))return null;
      used.add(k);
      if(i<steps.length){
        if(!Object.hasOwn(turns,steps[i]))return null;
        cells.push(advance(cells[i],steps[i]));
      }
    }
    return cells;
  }
  function exits(room,cells){
    if(!cells||cells.length<2)return [];
    const {x,z,dir}=cells[cells.length-1];
    return walls.filter((w,i)=>onWall(room,x,z,w)&&i!==(dir+2)%4);
  }
  function portAt(wall,cell){return {wall,slot:wall==='north'||wall==='south'?cell.x:cell.z};}
  function mouth(room,port){
    const cell=start(room,port),n=[dx[cell.dir],0,dz[cell.dir]];
    const x=cell.x+.5-room.width/2,z=cell.z+.5-room.length/2;
    return {wall:port.wall,x:x-n[0]*.5,y:mouthHeight,z:z-n[2]*.5,n};
  }
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  function geometry(room,entry,cells,wall){
    const inlet=mouth(room,entry),outlet=wall?mouth(room,portAt(wall,cells[cells.length-1])):null;
    const at=(m,y,d)=>[m.x+m.n[0]*d,y,m.z+m.n[2]*d];
    const knots=[at(inlet,mouthHeight,.14),at(inlet,mouthHeight,.035),at(inlet,depth,.035),
      ...cells.map(({x,z})=>[x+.5-room.width/2,depth,z+.5-room.length/2])];
    if(outlet)knots.push(at(outlet,depth,.035),at(outlet,mouthHeight,.035),at(outlet,mouthHeight,.215));
    const points=[knots[0]],lengths=[0];
    function push(p){lengths.push(lengths[lengths.length-1]+dist(points[points.length-1],p));points.push(p);}
    for(let i=1;i<knots.length-1;i++){
      const a=knots[i-1],b=knots[i],c=knots[i+1],ab=dist(a,b),bc=dist(b,c);
      if(Math.abs(ab+bc-dist(a,c))<1e-7){push(b);continue;}
      const r=Math.min(.19,ab*.48,bc*.48),lo=lerp(b,a,r/ab),hi=lerp(b,c,r/bc);
      push(lo);
      for(let j=1;j<=6;j++){const t=j/6;push(lerp(lerp(lo,b,t),lerp(b,hi,t),t));}
    }
    push(knots[knots.length-1]);
    return {inlet,outlet,points,lengths,length:lengths[lengths.length-1]};
  }
  function sample(path,d){
    const {points,lengths}=path;
    if(d<=0)return points[0];
    if(d>=path.length)return points[points.length-1];
    let lo=0,hi=lengths.length-1;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(lengths[mid]<=d)lo=mid;else hi=mid;}
    return lerp(points[lo],points[hi],(d-lengths[lo])/(lengths[hi]-lengths[lo]));
  }
  // Carry one square cross-section along the bends and risers. These buffers
  // are built once per inspected line and reused across camera frames.
  function mesh(path,cells,room){
    const glass=[],edges=[],arrows=[],datum=[],points=path.points;
    const minus=(a,b)=>a.map((v,i)=>v-b[i]),unit=a=>{const l=Math.hypot(...a);return a.map(v=>v/l);};
    const dot=(a,b)=>a.reduce((v,n,i)=>v+n*b[i],0);
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const line=(out,a,b)=>out.push(...a,0,1,0,...b,0,1,0);
    const tri=(a,b,c)=>{const n=unit(cross(minus(b,a),minus(c,a)));glass.push(...a,...n,...b,...n,...c,...n);};
    let side=unit(cross([0,1,0],minus(points[1],points[0]))),prev=null;
    for(let i=0;i<points.length;i++){
      const p=points[i],d=unit(minus(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]));
      const projection=dot(side,d);side=unit(side.map((v,j)=>v-d[j]*projection));const up=cross(d,side);
      const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>p.map((v,j)=>v+.105*(side[j]*a+up[j]*b)));
      for(let j=0;j<4;j++){
        const k=(j+1)%4;
        if(prev){tri(prev[j],ring[j],ring[k]);tri(prev[j],ring[k],prev[k]);line(edges,prev[j],ring[j]);}
        if(!i||i===points.length-1)line(edges,ring[j],ring[k]);
      }
      prev=ring;
    }
    const center=c=>[c.x+.5-room.width/2,depth,c.z+.5-room.length/2];
    for(let i=1;i<cells.length;i++){
      const a=center(cells[i-1]),b=center(cells[i]),d=minus(b,a),p=lerp(a,b,.5),s=[-d[2],0,d[0]];
      for(const off of [-.012,.012]){
        const ring=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([h,v])=>[p[0]+s[0]*h*.11+d[0]*off,depth+v*.11,p[2]+s[2]*h*.11+d[2]*off]);
        for(let j=0;j<4;j++)line(edges,ring[j],ring[(j+1)%4]);
      }
      const tip=[p[0]+d[0]*.17,depth+.115,p[2]+d[2]*.17];
      const notch=[tip[0]-.075*d[0],tip[1],tip[2]-.075*d[2]];
      for(const sign of [-1,1]){
        const wing=[p[0]-d[0]*.04+s[0]*.075*sign,tip[1],p[2]-d[2]*.04+s[2]*.075*sign];
        for(const vertex of [tip,wing,notch])arrows.push(...vertex,0,1,0);
      }
      line(datum,[p[0]-.11*d[0],.003,p[2]-.11*d[2]],[p[0]+.11*d[0],.003,p[2]+.11*d[2]]);
    }
    return {glass,edges,arrows,datum};
  }
  // Split the continuous mesh just before the new elbow. Both colours share a
  // cross-section and the final preview follows the installed centreline.
  function blueprint(room,port,cells,exit,fixed){
    const path=geometry(room,port,cells,exit);
    if(!fixed)return {ghost:mesh(path,cells,room)};
    if(fixed===cells.length&&!exit)return {route:mesh(path,cells,room)};
    const tail=cells[fixed-1],center=[tail.x+.5-room.width/2,depth,tail.z+.5-room.length/2];
    const cut=path.points.findIndex(p=>dist(p,center)<.21);
    return {
      route:mesh({points:path.points.slice(0,cut+1)},cells.slice(0,fixed),room),
      ghost:mesh({points:path.points.slice(cut)},cells.slice(fixed-1),room)
    };
  }
  // Every ride refers to a single normal inventory record in the scene snapshot.
  function validSnapshot(lines,room,groups,cargos){
    if(!room||!Array.isArray(lines)||lines.length>room.width*room.length/2)return false;
    const occupied=new Set(),owners=new Set(),pieces=new Map(),loads=new Map();
    for(const g of groups)if(g.parts?.length===1&&g.parts[0].shape==='cube')pieces.set(g.parts[0].id,g.parts[0]);
    for(const c of cargos)if(c.side===1&&c.required===1)loads.set(c.id,c);
    for(const line of lines){
      if(!line||line.draining!==undefined&&typeof line.draining!=='boolean')return false;
      const cells=trace(room,line.entry,line.steps,occupied);
      if(!cells||!exits(room,cells).includes(line.exit)||!Array.isArray(line.rides))return false;
      for(const {x,z} of cells)occupied.add(key(x,z));
      const path=geometry(room,line.entry,cells,line.exit);
      for(const r of line.rides){
        if(!r||!['qbit','cargo'].includes(r.kind)||!(r.kind==='qbit'?pieces:loads).has(r.id)||
          !Number.isFinite(r.travel)||r.travel<-.6||r.travel>path.length+.001||
          !Array.isArray(r.from)||r.from.length!==3||!r.from.every(Number.isFinite)||
          dist(r.from,path.points[0])>1.05||owners.has(r.kind+r.id))return false;
        owners.add(r.kind+r.id);
      }
    }
    return true;
  }
  return {depth,mouthHeight,lot,iconBoxes,walls,key,start,advance,blueprint,trace,exits,portAt,mouth,geometry,sample,mesh,validSnapshot};
});
