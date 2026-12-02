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
  const kinds = Object.keys(ores), radius = .29, duration = 60, batch = 4, tau = Math.PI * 2;
  const version = 4, legacyDuration = 8;
  const trayTiming = Object.freeze({rejectHold:.55,rejectEnd:1.75,matchHold:1.1,matchEnd:2.8,flight:1.05});
  const fieldStart = 28, sparkStart = 35;
  const torus = Object.freeze({majorRadius:.225, tubeRadius:.175, halfHeight:.21});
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
  const zoneWidth=2.15, stationPitch=1.6, maxStations=4;
  const turnsValid=n=>Number.isInteger(n)&&n>=0&&n<4;
  function transform(frame,x,z) {
    switch(frame.turns){
      case 1:return {x:frame.x+z,z:frame.z-x};
      case 2:return {x:frame.x-x,z:frame.z-z};
      case 3:return {x:frame.x-z,z:frame.z+x};
      default:return {x:frame.x+x,z:frame.z+z};
    }
  }
  function zoneBounds(zone) {
    const z=((zone.first||0)-.5)*stationPitch;
    const a=transform(zone,-.77,z),b=transform(zone,zone.width-.77,z+zone.length);
    return {min:{x:Math.min(a.x,b.x),z:Math.min(a.z,b.z)},max:{x:Math.max(a.x,b.x),z:Math.max(a.z,b.z)}};
  }
  function capacity(width,length) {
    if(!Number.isFinite(width)||!Number.isFinite(length)||width<zoneWidth||length<stationPitch)return 0;
    return Math.min(maxStations,Math.floor((length+1e-8)/stationPitch));
  }
  function validZone(zone,room) {
    if(!zone||![zone.x,zone.z,zone.width,zone.length].every(Number.isFinite)||!turnsValid(zone.turns)||
       !capacity(zone.width,zone.length)||zone.width>40||zone.length>40)return false;
    const first=zone.first??0;if(!Number.isInteger(first)||first>0||first<=-capacity(zone.width,zone.length))return false;
    const b=zoneBounds(zone);
    return !room||b.min.x>=-room.width/2-.001&&b.max.x<=room.width/2+.001&&b.min.z>=-room.length/2-.001&&b.max.z<=room.length/2+.001;
  }
  function defaultZone(farm) {
    return {x:farm.x,z:farm.z,turns:farm.turns||0,width:zoneWidth,length:stationPitch};
  }
  function socket(i) {
    return {x:1.055+.15*(i%2),z:[-.083,.083,-.249,.249][Math.floor(i/2)]};
  }
  function deck(count) {
    const min=count>4?-.356:-.19,max=count===8?.356:.19;
    return {z:(min+max)/2,depth:max-min,outletZ:max+.13};
  }
  function newTray(size=batch) {
    return {slots:Array(size).fill(null),phase:'loading',kind:null,time:0};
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
    evaluateTray(tray);
    return true;
  }
  function evaluateTray(tray) {
    const kind=leadingOre(tray.slots);
    tray.time=0;tray.kind=null;tray.phase='loading';
    if(kind&&tray.slots.filter(k=>k===kind).length>=batch){tray.kind=kind;tray.phase='match';}
    else if(!tray.slots.includes(null)){tray.kind=kind;tray.phase='reject';}
  }
  function affectedSlots(tray) {
    const indices=[];
    for(let i=0;i<tray.slots.length;i++){
      if(tray.phase==='match'&&tray.slots[i]===tray.kind&&indices.length<batch)indices.push(i);
      if(tray.phase==='reject'&&tray.slots[i]!==tray.kind&&tray.slots[i]&&(tray.legacyReject||!indices.length))indices.push(i);
    }
    return indices;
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
    if(!tray||!Array.isArray(tray.slots)||![4,6,8].includes(tray.slots.length)||
       !tray.slots.every(k=>k===null||isOre(k))||!Number.isFinite(tray.time)||tray.time<0)return false;
    const leader=leadingOre(tray.slots),count=leader?tray.slots.filter(k=>k===leader).length:0;
    if(tray.phase==='loading')return tray.kind===null&&tray.time===0&&count<batch&&tray.slots.includes(null);
    if(!isOre(tray.kind))return false;
    if(tray.phase==='issue')return tray.slots.includes(null)&&count<batch&&tray.time<=payoutEnd(tray.kind);
    if(leader!==tray.kind)return false;
    if(tray.phase==='match')return count===batch&&tray.time<=trayTiming.matchEnd;
    return tray.phase==='reject'&&!tray.slots.includes(null)&&count<batch&&tray.time<=trayTiming.rejectEnd;
  }
  function restore(saved) {
    const farm=JSON.parse(JSON.stringify(saved));
    if(farm.version<3){
      if(farm.version===1)farm.time=duration*(farm.time/legacyDuration);
      farm.tray=newTray();farm.rejected=0;farm.lastSale=null;
      refillLegacy(farm);
    }else if(farm.version===3&&farm.tray.phase==='reject')farm.tray.legacyReject=true;
    farm.version=version;farm.turns??=0;farm.extra??=[];
    return farm;
  }
  function roll(distance, side) {
    const steps=distance/side, face=Math.floor(steps), a=(steps-face)*Math.PI/2;
    // Rotate the centre about the leading bottom edge, including its lift.
    return {along:side*(face+(1+Math.sin(a)-Math.cos(a))*.5),
      height:side*.5*(Math.cos(a)+Math.sin(a)), angle:face*Math.PI/2+a};
  }
  function validBed(s,legacy) {
    return s&&['forming','charging','harvest','waiting'].includes(s.phase)&&[s.x,s.z,s.time].every(Number.isFinite)&&
      s.time>=0&&s.time<=(legacy===1?legacyDuration:duration)&&['manual','edge','ramp','stock'].includes(s.order)&&
      Number.isSafeInteger(s.round)&&s.round>=0&&(s.turns===undefined||turnsValid(s.turns))&&
      Array.isArray(s.rolls)&&s.rolls.length===5&&s.rolls.every(isOre)&&Array.isArray(s.crew)&&s.crew.length===4&&
      s.crew.every(id=>Number.isSafeInteger(id)&&id>0);
  }
  function valid(s,snapshot) {
    const zone=snapshot?.mineralZone,room=snapshot?.room;
    if(zone&&!validZone(zone,room))return false;
    const cargo=snapshot?.cargos||[],shelves=snapshot?.shelves||[];
    if(!Array.isArray(shelves))return false;
    const stored=[];
    for(const shelf of shelves)for(const cell of shelf.cells||[]){
      if(shelf.mineralOnly!==undefined&&(shelf.mineralOnly!==true||cell.items?.length))return false;
      if(cell.minerals===undefined)continue;
      if(!Array.isArray(cell.minerals)||cell.minerals.length>50||cell.minerals.length&&cell.items?.length)return false;
      stored.push(...cell.minerals);
    }
    if(!s)return !stored.length&&!cargo.some(c=>c.mineral);
    if(![1,2,3,version].includes(s.version)||!validBed(s,s.version)||!Number.isSafeInteger(s.available)||s.available<0||
       (s.nextOre!==undefined&&(!Number.isSafeInteger(s.nextOre)||s.nextOre<0)))return false;
    if(![s.bins,s.sold].every(map=>map&&Object.keys(map).length===kinds.length&&kinds.every(k=>Number.isSafeInteger(map[k])&&map[k]>=0)))return false;
    if(s.version>=3&&(!validTray(s.tray)||(s.version===3&&s.tray.slots.length!==4)||!Number.isSafeInteger(s.rejected)||s.rejected<0||
       (s.lastSale!=null&&(!isOre(s.lastSale)||!s.sold[s.lastSale]))||(s.tray.phase==='issue'&&s.lastSale!==s.tray.kind)))return false;
    const area=zone||defaultZone(s),extra=s.extra||[];
    if(!validZone(area,room)||!Array.isArray(extra)||extra.length>=capacity(area.width,area.length))return false;
    const beds=[s,...extra],ids=new Set(),slots=new Set();
    for(const [i,bed] of beds.entries()){
      if(!validBed(bed,i?version:s.version))return false;
      const local=transform({x:0,z:0,turns:(4-area.turns)%4},bed.x-area.x,bed.z-area.z);
      const slot=Math.round(local.z/stationPitch),first=area.first||0;
      if((i===0&&slot!==0)||slots.has(slot)||slot<first||slot>=first+capacity(area.width,area.length)||
        Math.hypot(local.x,local.z-slot*stationPitch)>.001||bed.crew.some(id=>ids.has(id)))return false;
      slots.add(slot);
      for(const id of bed.crew){if(ids.has(id))return false;ids.add(id);}
    }
    if(beds.some(b=>b.order==='stock')&&!s.stockPoint)return false;
    if(s.stockPoint!=null&&(![s.stockPoint.x,s.stockPoint.z].every(Number.isFinite)||
      room&&(Math.abs(s.stockPoint.x)>room.width/2||Math.abs(s.stockPoint.z)>room.length/2)))return false;
    if(s.stockPoint?.shelf){
      const ref=s.stockPoint.shelf,i=s.stockPoint.cell;
      if(!Array.isArray(ref.p)||ref.p.length!==3||!ref.p.every(Number.isFinite)||!Number.isInteger(i)||i<0||i>=15||
        snapshot&&!shelves.some(r=>r.wall===ref.wall&&r.p?.every((v,j)=>Math.abs(v-ref.p[j])<.001)&&r.cells?.[i]))return false;
    }
    if(snapshot){
      const oresInRoom=cargo.filter(c=>c.mineral),cargoIds=new Set(cargo.map(c=>c.id));
      const sourceOK=id=>id===undefined||Number.isInteger(id)&&id>=0&&id<beds.length;
      if(oresInRoom.some(c=>!isOre(c.mineral)||c.color!==ores[c.mineral].color||c.side!==1||c.required!==1||!c.robotPhysical||!sourceOK(c.farmBed)))return false;
      for(const ore of stored){
        if(!ore||!isOre(ore.kind)||!sourceOK(ore.bed)||!Number.isSafeInteger(ore.id)||ore.id<=0||cargoIds.has(ore.id))return false;
        cargoIds.add(ore.id);
      }
      const docked=s.version>=3?s.tray.slots.filter(Boolean).length+s.rejected:0;
      const accounted=kinds.reduce((n,k)=>n+s.bins[k]+batch*s.sold[k],oresInRoom.length+stored.length+docked);
      if(accounted>beds.reduce((n,b)=>n+b.round*5,0)||s.available>kinds.reduce((n,k)=>n+s.sold[k]*ores[k].reward,0))return false;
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
    zoneWidth,stationPitch,maxStations,transform,zoneBounds,capacity,validZone,defaultZone,socket,deck,trayTiming,newTray,evaluateTray,affectedSlots,dock,leadingOre,refillLegacy,payoutSpacing,payoutEnd});
});
