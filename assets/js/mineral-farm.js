/* The bed, field and growing grain use shared local meshes. Only a
 * completed harvest enters the physics world. */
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
  const isOre = k => typeof k==='string'&&Object.hasOwn(ores,k);
  const kinds = Object.keys(ores), radius = .52, duration = 60, batch = 4, tau = Math.PI * 2;
  const version = 3, legacyDuration = 8;
  const trayTiming = Object.freeze({rejectHold:.55,rejectEnd:1.75,matchHold:1.1,matchEnd:2.8,flight:1.05});
  const fieldStart = 28, sparkStart = 35;
  const torus = Object.freeze({majorRadius:.293, tubeRadius:.228, halfHeight:.265});
  const directions = [[0,-1],[1,0],[0,1],[-1,0],[0,0]];
  const limit = x => Math.max(0, Math.min(1, x));
  const empty = () => Object.fromEntries(kinds.map(k => [k,0]));
  function harvest(tutorial, random = Math.random) {
    const pick = () => kinds[Math.min(kinds.length-1, Math.floor(random()*kinds.length))];
    const vein = pick();
    return [vein, ...Array.from({length:4}, (_,i) => tutorial && i<3 ? vein : pick())];
  }
  function progress(time, start, end) {
    return limit((time-start)/(end-start));
  }
  function reveal(time, start, end) {
    const t=progress(time,start,end);
    return t*t*(3-2*t);
  }
  function phases(time, reducedMotion=false) {
    // Completing the process leaves a centred crystal ready for release,
    // including when the room has temporarily run out of cargo slots.
    const elapsed=Math.max(0,Math.min(time,duration));
    const motion=reducedMotion ? .2 : 1;
    const sparkAge=Math.max(0,elapsed-sparkStart)*motion;
    const rise=reveal(elapsed,fieldStart,41),collapse=reveal(elapsed,52,duration);
    const spark=reveal(elapsed,sparkStart,36.5);
    return {
      perimeter:progress(elapsed,0,10), fill:reveal(elapsed,10,27),
      field:rise*(1-collapse), collapse, height:.024+.312*rise-.166*collapse,
      spark, diameter:.07+.93*reveal(elapsed,sparkStart,59.5), facets:reveal(elapsed,43,56),
      oreColor:reveal(elapsed,51,58), orbitRadius:.072*spark*(1-collapse),
      flow:elapsed*motion, turns:Math.max(0,elapsed-fieldStart)*motion/2,
      orbitTurns:sparkAge/14, spinTurns:sparkAge*1.2
    };
  }
  function newTray() {
    return {slots:Array(batch).fill(null),phase:'loading',kind:null,time:0};
  }
  function leadingOre(slots) {
    // Counts are final before the tie-break, so a late majority still wins.
    const counts=empty();
    for(const ore of slots)if(ore)counts[ore]++;
    let best=null;
    for(const ore of slots)if(ore&&(!best||counts[ore]>counts[best]))best=ore;
    return best;
  }
  function dock(tray,ore) {
    if(tray.phase!=='loading'||!isOre(ore))return false;
    const index=tray.slots.indexOf(null);
    if(index<0)return false;
    tray.slots[index]=ore;
    if(!tray.slots.includes(null)){
      tray.kind=leadingOre(tray.slots);
      tray.phase=tray.slots.every(k=>k===tray.kind)?'match':'reject';
    }
    return true;
  }
  function refillLegacy(farm) {
    // Earlier saves had six independent bins. Bring out one material at
    // a time. Unrelated stored minerals stay in reserve for their turn.
    if(farm.tray.phase!=='loading')return;
    const kind=leadingOre(farm.tray.slots)||kinds.reduce((a,b)=>farm.bins[a]>=farm.bins[b]?a:b);
    while(farm.bins[kind]>0&&dock(farm.tray,kind))farm.bins[kind]--;
  }
  function payoutSpacing(kind){return ores[kind].reward<=5?.36:.18;}
  function payoutEnd(kind){return (ores[kind].reward-1)*payoutSpacing(kind)+trayTiming.flight+.65;}
  function validTray(tray) {
    if(!tray||!Array.isArray(tray.slots)||tray.slots.length!==batch||
       !tray.slots.every(k=>k===null||isOre(k))||!Number.isFinite(tray.time)||tray.time<0)return false;
    if(tray.phase==='loading')return tray.kind===null&&tray.time===0&&tray.slots.includes(null);
    if(!isOre(tray.kind))return false;
    if(tray.phase==='issue')return tray.slots.every(k=>k===null)&&tray.time<=payoutEnd(tray.kind);
    if(tray.slots.includes(null)||leadingOre(tray.slots)!==tray.kind)return false;
    const alike=tray.slots.every(k=>k===tray.kind);
    return alike?tray.phase==='match'&&tray.time<=trayTiming.matchEnd:tray.phase==='reject'&&tray.time<=trayTiming.rejectEnd;
  }
  function restore(saved) {
    const farm=JSON.parse(JSON.stringify(saved));
    if(farm.version<version){
      if(farm.version===1)farm.time=duration*(farm.time/legacyDuration);
      farm.version=version;farm.tray=newTray();farm.rejected=0;farm.lastSale=null;
      refillLegacy(farm);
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
    if(!s||![1,2,version].includes(s.version)||!['forming','charging','harvest','waiting'].includes(s.phase)||
       ![s.x,s.z,s.time].every(Number.isFinite)||s.time<0||s.time>(s.version===1?legacyDuration:duration)||
       !['manual','edge','ramp'].includes(s.order)||!Number.isSafeInteger(s.round)||s.round<0||
       (s.nextOre!==undefined&&(!Number.isSafeInteger(s.nextOre)||s.nextOre<0))||
       !Number.isSafeInteger(s.available)||s.available<0||!Array.isArray(s.rolls)||s.rolls.length!==5||!s.rolls.every(k=>Object.hasOwn(ores,k)))return false;
    if(![s.bins,s.sold].every(map=>map&&Object.keys(map).length===kinds.length&&kinds.every(k=>Number.isSafeInteger(map[k])&&map[k]>=0)))return false;
    if(s.version===version&&(!validTray(s.tray)||!Number.isSafeInteger(s.rejected)||s.rejected<0||
       (s.lastSale!=null&&(!isOre(s.lastSale)||!s.sold[s.lastSale]))||(s.tray.phase==='issue'&&s.lastSale!==s.tray.kind)))return false;
    if(!Array.isArray(s.crew)||s.crew.length!==4||new Set(s.crew).size!==4||!s.crew.every(id=>Number.isSafeInteger(id)&&id>0))return false;
    const size=snapshot?.room;
    if(size&&(Math.abs(s.x)>size.width/2-1.38||Math.abs(s.z)>size.length/2-1.05))return false;
    if(snapshot){
      const cargo=(snapshot.cargos||[]).filter(c=>c.mineral);
      if(cargo.some(c=>!Object.hasOwn(ores,c.mineral)||c.color!==ores[c.mineral].color||c.side!==1||c.required!==1||!c.robotPhysical))return false;
      const docked=s.version===version?s.tray.slots.filter(Boolean).length+s.rejected:0;
      const accounted=kinds.reduce((n,k)=>n+s.bins[k]+batch*s.sold[k],cargo.length+docked);
      if(accounted>s.round*5||s.available>kinds.reduce((sum,k)=>sum+s.sold[k]*ores[k].reward,0))return false;
    }
    return true;
  }

  function geometry() {
    const result={};
    // One floor disc. Each quarter is centred on its worker's station.
    // The second triplet stores perimeter coordinate and station index.
    const bed=[],segments=96;
    function rim(t,station){
      const a=tau*(t-.125);
      return [Math.sin(a),0,-Math.cos(a),t,station,0];
    }
    for(let i=0;i<segments;i++){
      const station=Math.floor(4*i/segments);
      bed.push(0,0,0,(i+.5)/segments,station,0,...rim((i+1)/segments,station),...rim(i/segments,station));
    }
    result.bed=new Float32Array(bed);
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
    // A polished cube with a narrow bevel. The shader projects this same
    // mesh onto a sphere at birth, then gradually reveals its flat faces.
    const grain=[],grid=[-.5,-.44,-.25,0,.25,.44,.5];
    function grainVertex(axis,sign,u,v){
      const p=[0,0,0];p[axis]=sign*.5;p[(axis+1)%3]=u;p[(axis+2)%3]=v;
      const inner=p.map(x=>Math.max(-.44,Math.min(.44,x)));
      const d=p.map((x,i)=>x-inner[i]),length=Math.hypot(...d),normal=d.map(x=>x/length);
      return [...inner.map((x,i)=>x+.06*normal[i]),...normal];
    }
    for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      for(let j=1;j<grid.length;j++)for(let i=1;i<grid.length;i++){
        const a=grainVertex(axis,sign,grid[i-1],grid[j-1]),b=grainVertex(axis,sign,grid[i],grid[j-1]);
        const c=grainVertex(axis,sign,grid[i-1],grid[j]),d=grainVertex(axis,sign,grid[i],grid[j]);
        if(sign>0)grain.push(...a,...b,...c,...b,...d,...c);
        else grain.push(...a,...c,...b,...b,...c,...d);
      }
    }
    result.grain=new Float32Array(grain);
    return result;
  }
  return Object.freeze({version,ores,kinds,radius,duration,batch,torus,directions,empty,harvest,phases,roll,valid,restore,geometry,
    trayTiming,newTray,dock,leadingOre,refillLegacy,payoutSpacing,payoutEnd});
});
