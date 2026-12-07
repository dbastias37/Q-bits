/* The bed, field and growing grain use shared local meshes. Only a
 * completed harvest enters the physics world. */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./furniture-models.js'),require('./tread-press.js'));
  else root.QBitsMineralFarm = factory(root.QBitsFurniture,root.QBitsTreadPress);
})(typeof globalThis !== 'undefined' ? globalThis : this, function(furniture,press) {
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
  const version = 5, legacyDuration = 8;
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
  function dock(tray,ore,index=tray.slots.indexOf(null)) {
    if(tray.phase!=='loading'||!isOre(ore)||!Number.isInteger(index)||index<0||
       index>=tray.slots.length||tray.slots[index]!==null)return false;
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
  function wallFits(f,room) {
    if(!f||!['north','east','south','west'].includes(f.wall)||![f.u,f.v].every(Number.isFinite))return false;
    if(!room)return true;
    const span=f.wall==='north'||f.wall==='south'?room.width:room.length;
    return Math.abs(f.u)+cabinet.width/2<=span/2-.002&&f.v-cabinet.height/2>=.025&&
      f.v+cabinet.height/2<=room.height-.025;
  }
  function validSales(sold){
    return sold&&Object.keys(sold).length===kinds.length&&kinds.every(k=>Number.isSafeInteger(sold[k])&&sold[k]>=0);
  }
  function validWallState(bed){
    if(!Array.isArray(bed.dispenser)||bed.dispenser.length>5||!Array.isArray(bed.rewardQueue)||
       (bed.autoCycle!==undefined&&typeof bed.autoCycle!=='boolean')||
       bed.rewardQueue.length!==bed.available||!Number.isFinite(bed.dropTime)||bed.dropTime<0||bed.dropTime>1.25||
       !validSales(bed.sold)||!validTray(bed.tray)||bed.tray.slots.length!==8||
       !Number.isSafeInteger(bed.rejected)||bed.rejected<0||bed.order!=='manual')return false;
    if(bed.phase==='waiting'||bed.phase==='charging'&&bed.crew.some(id=>!id)||
       bed.phase==='harvest'&&(bed.round<1||bed.time!==duration)||bed.phase!=='harvest'&&bed.dispenser.length||
       bed.lastSale!==null&&(!isOre(bed.lastSale)||!bed.sold[bed.lastSale])||
       bed.tray.phase==='issue'&&(bed.tray.kind!==bed.lastSale||bed.tray.time>trayTiming.flight+.65))return false;
    const positions=bed.dispenser.map((ore,i)=>ore?.slot===undefined?i:ore.slot);
    if(positions.some(i=>!Number.isInteger(i)||i<0||i>4)||new Set(positions).size!==positions.length)return false;
    if(bed.available>kinds.reduce((sum,k)=>sum+bed.sold[k]*ores[k].reward,0))return false;
    return bed.rewardQueue.every(p=>p&&Number.isSafeInteger(p.id)&&p.id>0&&p.shape==='cube'&&p.weight===1&&
      Number.isFinite(p.mood?.energy)&&p.mood.energy>=0&&p.mood.energy<=1);
  }
  function validBed(s,legacy) {
    return s&&['forming','charging','harvest','waiting'].includes(s.phase)&&[s.x,s.z,s.time].every(Number.isFinite)&&
      s.time>=0&&s.time<=(legacy===1?legacyDuration:duration)&&['manual','edge','ramp','stock'].includes(s.order)&&
      Number.isSafeInteger(s.round)&&s.round>=0&&(s.turns===undefined||turnsValid(s.turns))&&
      Array.isArray(s.rolls)&&s.rolls.length===5&&s.rolls.every(isOre)&&Array.isArray(s.crew)&&s.crew.length===4&&
      s.crew.every(id=>s.wall&&id===null||Number.isSafeInteger(id)&&id>0)&&(!s.wall||legacy>=5&&validWallState(s));
  }
  const hotbarSize=5, reserveSize=10;
  const pocketKinds=['qbit',...kinds,'cargo','tube',...press.keys];
  const isPocketStrip=kind=>press.lengthOf(kind)>0;
  function pocketName(kind,count=1){
    if(kind==='qbit')return count===1?'Q-bit':'Q-bits';
    if(isPocketStrip(kind)){
      const closed=kind.startsWith('aro-'),joined=kind.includes('unida-');
      return (count===1?'Huincha':'Huinchas')+(closed?(count===1?' cerrada':' cerradas'):'')+
        (joined?' · unión manual':'')+' · '+press.lengthOf(kind)*4+' caras';
    }
    if(kind==='tube')return count===1?'Módulo neumático':'Módulos neumáticos';
    if(kind==='cargo')return count===1?'Carga de 1 u':'Cargas de 1 u';
    return ores[kind].name;
  }
  const familyKey=id=>'family-'+id;
  function pocketSpace(pocket,kind,preferReserve=false){
    for(const cells of [pocket.slots,pocket.reserve])if(cells.includes(kind))return true;
    const order=preferReserve?[pocket.reserve,pocket.slots]:[pocket.slots,pocket.reserve];
    const cells=order.find(row=>row.includes(null));
    if(!cells)return false;
    cells[cells.indexOf(null)]=kind;return true;
  }
  function newPocket(){return {ores:[],qbits:[],cargos:[],selected:null,slots:Array(hotbarSize).fill(null),reserve:Array(reserveSize).fill(null)};}
  function pocketCounts(pocket){
    const counts={qbit:pocket.qbits.length,cargo:pocket.cargos?.length||0,...empty()};
    for(const strip of pocket.strips||[]){const k=press.stripKey(strip);counts[k]=(counts[k]||0)+1;}
    if(pocket.tubes)counts.tube=pocket.tubes;
    for(const ore of pocket.ores)counts[ore.kind]++;
    for(const id of pocket.familyIds||[])counts[familyKey(id)]=1;
    return counts;
  }
  function restorePocket(pocket){
    if(!pocket)return newPocket();
    pocket.cargos??=[];
    // Older inventories stored only a selected type. Keep it accessible even
    // when there are more kinds in the old save than quick-access slots.
    const counts=pocketCounts(pocket);
    const kindsInPocket=pocketKinds.concat(Object.keys(counts).filter(k=>isPocketStrip(k)&&!pocketKinds.includes(k)));
    if(!pocket.slots){
      pocket.slots=kindsInPocket.filter(kind=>counts[kind]).slice(0,hotbarSize);
      if(counts[pocket.selected]&&!pocket.slots.includes(pocket.selected))pocket.slots[hotbarSize-1]=pocket.selected;
      while(pocket.slots.length<hotbarSize)pocket.slots.push(null);
    }
    if(!pocket.reserve){
      pocket.reserve=kindsInPocket.filter(kind=>counts[kind]&&!pocket.slots.includes(kind));
      while(pocket.reserve.length<reserveSize)pocket.reserve.push(null);
    }
    if(!counts[pocket.selected])pocket.selected=null;
    return pocket;
  }
  function movePocketStack(pocket,kind,area,index){
    if(!kind||!['slots','reserve'].includes(area))return false;
    const target=pocket[area],source=pocket.slots.includes(kind)?pocket.slots:pocket.reserve;
    const from=source.indexOf(kind);
    if(from<0||!Number.isInteger(index)||index<0||index>=target.length)return false;
    source[from]=target[index];target[index]=kind;
    if(area==='slots')pocket.selected=kind;
    else if(!pocket.slots.includes(pocket.selected))pocket.selected=null;
    return true;
  }
  function clearPocketStack(pocket,kind){
    for(const cells of [pocket.slots,pocket.reserve]){
      const i=cells?.indexOf(kind);if(i>=0)cells[i]=null;
    }
    if(pocket.selected===kind)pocket.selected=null;
  }
  function validUnitCargo(c){
    return Number.isSafeInteger(c?.id)&&c.id>0&&/^#[0-9a-f]{6}$/i.test(c.color)&&
      (c.robotPhysical===undefined||typeof c.robotPhysical==='boolean');
  }
  function validPocket(pocket){
    if(!pocket||!Array.isArray(pocket.qbits)||!Array.isArray(pocket.ores)||
       pocket.qbits.length>2000||pocket.ores.length>2000)return false;
    if(pocket.tubes!==undefined&&(!Number.isSafeInteger(pocket.tubes)||pocket.tubes<0)||
       pocket.tubeOrder!==undefined&&(!Number.isSafeInteger(pocket.tubeOrder)||pocket.tubeOrder<0)||
       pocket.tubeAccount!==undefined&&(typeof pocket.tubeAccount!=='string'||!(/^[a-zA-Z0-9_.:-]{1,96}$/).test(pocket.tubeAccount)))return false;
    if(pocket.ores.some(ore=>!isOre(ore?.kind)))return false;
    if(pocket.cargos!==undefined){
      if(!Array.isArray(pocket.cargos)||pocket.cargos.length+pocket.ores.length>2000)return false;
      const ids=new Set(pocket.ores.map(ore=>ore.id));
      for(const c of pocket.cargos){
        if(!validUnitCargo(c)||ids.has(c.id))return false;
        ids.add(c.id);
      }
    }
    if(pocket.strips!==undefined&&(!Array.isArray(pocket.strips)||pocket.strips.length>2000||pocket.strips.some(s=>!press.validStoredStrip(s))||pocket.strips.reduce((n,s)=>n+press.stripParts(s).length,0)>2000))return false;
    const issued=pocket.storeIssued;
    if(issued!==undefined&&(!issued||typeof issued!=='object'||Array.isArray(issued)||Object.keys(issued).length>200||
       Object.entries(issued).some(([key,count])=>!/^[a-z][a-z0-9-]{0,63}$/.test(key)||!Number.isSafeInteger(count)||count<0||count>64)))return false;
    const ids=pocket.familyIds===undefined?[]:pocket.familyIds;
    if(!Array.isArray(ids)||ids.length>hotbarSize+reserveSize||ids.some(id=>!Number.isSafeInteger(id)||id<=0)||new Set(ids).size!==ids.length)return false;
    const validKinds=[...new Set([...pocketKinds,...ids.map(familyKey),...(pocket.strips||[]).map(press.stripKey)])];
    if(pocket.selected!=null&&!validKinds.includes(pocket.selected))return false;
    if(pocket.slots===undefined)return pocket.reserve===undefined&&!ids.length;
    const slots=pocket.slots,counts=pocketCounts(pocket);
    if(!Array.isArray(slots)||slots.length!==hotbarSize||pocket.selected&&!slots.includes(pocket.selected))return false;
    const reserve=pocket.reserve;
    if(ids.length&&reserve===undefined||reserve!==undefined&&(!Array.isArray(reserve)||reserve.length!==reserveSize))return false;
    const cells=slots.concat(reserve||[]),stacks=cells.filter(Boolean);
    return cells.every(k=>k===null||validKinds.includes(k)&&counts[k]>0)&&
      stacks.length===new Set(stacks).size&&(reserve===undefined||validKinds.every(k=>!counts[k]||stacks.includes(k)));
  }
  function validStoredQbits(pocket,mounts,snapshot) {
    const rewards=mounts.flatMap(bed=>bed.rewardQueue),held=[...(pocket?.qbits||[]),...press.material(snapshot?.treadPresses,pocket?.strips,snapshot?.looseWinches)],parts=[...held,...rewards];
    if(!parts.length)return true;
    const earned=mounts.reduce((n,b)=>n+kinds.reduce((sum,k)=>sum+b.sold[k]*ores[k].reward,0),0);
    if(rewards.length+held.filter(p=>p?.fromRoom!==true).length>earned)return false;
    const ids=new Set();
    for(const p of parts){
      if(!Number.isSafeInteger(p?.id)||p.id<1||ids.has(p.id)||p.shape!=='cube'||p.weight!==1||
        !Number.isFinite(p.mood?.energy)||p.mood.energy<0||p.mood.energy>1)return false;
      ids.add(p.id);
    }
    const containsStored=parts=>parts.some(p=>ids.has(p.id));
    const itemConflict=items=>items.some(item=>item.groups.some(group=>containsStored(group.parts)));
    return !(snapshot.groups||[]).some(g=>containsStored(g.parts))&&
      !(snapshot.families||[]).some(f=>itemConflict(f.items))&&
      !(snapshot.shelves||[]).some(s=>s.cells.some(c=>itemConflict(c.items||[])))&&
      !(snapshot.disassembly||[]).some(job=>containsStored(job.parts))&&
      !(snapshot.powerNetwork?.cables||[]).some(c=>containsStored(c.materials));
  }
  function valid(s,snapshot) {
    const zone=snapshot?.mineralZone,room=snapshot?.room;
    if(zone&&!validZone(zone,room))return false;
    const cargo=snapshot?.cargos||[],shelves=snapshot?.shelves||[];
    if(!Array.isArray(shelves))return false;
    const pocket=s?s.pocket:snapshot?.playerPocket;
    if(pocket!==undefined&&!validPocket(pocket))return false;
    const parked=new Set(pocket?.familyIds||[]);
    if(snapshot?.treadPresses!==undefined&&(!Array.isArray(snapshot.treadPresses)||!snapshot.treadPresses.every(press.valid))||snapshot?.looseWinches!==undefined&&(!Array.isArray(snapshot.looseWinches)||!snapshot.looseWinches.every(s=>press.validLoose(s,room))))return false;
    const stored=(snapshot?.treadPresses||[]).map(p=>p.diamond);
    const cargoIds=new Set(cargo.map(c=>c.id));
    for(const c of pocket?.cargos||[]){if(cargoIds.has(c.id))return false;cargoIds.add(c.id);}
    for(const shelf of shelves)for(const cell of shelf.cells||[]){
      if(shelf.mineralOnly!==undefined&&(shelf.mineralOnly!==true||cell.items?.length))return false;
      if(cell.cargos!==undefined){
        if(!Array.isArray(cell.cargos)||cell.cargos.length>50||cell.cargos.length&&
          (shelf.mineralOnly||cell.items?.length||cell.minerals?.length||cell.familyId!==undefined))return false;
        for(const c of cell.cargos){
          if(!validUnitCargo(c)||cargoIds.has(c.id))return false;
          cargoIds.add(c.id);
        }
      }
      if(cell.familyId!==undefined){
        if(shelf.mineralOnly||cell.items?.length||cell.minerals?.length||!Number.isSafeInteger(cell.familyId)||cell.familyId<1||parked.has(cell.familyId))return false;
        parked.add(cell.familyId);
      }
      if(cell.minerals===undefined)continue;
      if(!Array.isArray(cell.minerals)||cell.minerals.length>50||cell.minerals.length&&cell.items?.length)return false;
      stored.push(...cell.minerals);
    }
    if(parked.size){
      if(!Array.isArray(snapshot?.families))return false;
      const known=new Set((snapshot?.families||[]).map(f=>f.id));
      if([...parked].some(id=>!known.has(id)))return false;
    }
    if(!s)return !stored.length&&!cargo.some(c=>c.mineral)&&validStoredQbits(snapshot?.playerPocket,[],snapshot||{})&&
      !snapshot?.playerPocket?.ores.length;
    if(snapshot?.playerPocket!==undefined)return false;
    if(![1,2,3,4,version].includes(s.version)||!validBed(s,s.version)||!Number.isSafeInteger(s.available)||s.available<0||
       (s.nextOre!==undefined&&(!Number.isSafeInteger(s.nextOre)||s.nextOre<0)))return false;
    if(!validSales(s.bins)||!validSales(s.sold))return false;
    if(s.version>=3&&(!validTray(s.tray)||(s.version===3&&s.tray.slots.length!==4)||!Number.isSafeInteger(s.rejected)||s.rejected<0||
       (s.lastSale!=null&&(!isOre(s.lastSale)||!s.sold[s.lastSale]))||(s.tray.phase==='issue'&&s.lastSale!==s.tray.kind)))return false;
    const extra=s.extra??[];
    if(!Array.isArray(extra)||extra.length>=(s.wall?maxStations:maxStations*2))return false;
    const beds=[s,...extra],ids=new Set(),slots=new Set(),mounts=[];
    const area=zone||(!s.wall&&defaultZone(s));
    if(area&&!validZone(area,room))return false;
    for(const [i,bed] of beds.entries()){
      if(!validBed(bed,i?version:s.version))return false;
      if(bed.wall!==undefined){
        if(s.version<5||mounts.length>=maxStations||!wallFits(bed,room)||mounts.some(other=>other.wall===bed.wall&&
          Math.abs(other.u-bed.u)<cabinet.width-.0001&&Math.abs(other.v-bed.v)<cabinet.height-.0001))return false;
        if(room){
          const [x,z]=bed.wall==='north'?[bed.u,-room.length/2]:bed.wall==='south'?[-bed.u,room.length/2]:
            bed.wall==='east'?[room.width/2,bed.u]:[-room.width/2,-bed.u];
          if(Math.hypot(bed.x-x,bed.z-z)>.001)return false;
        }
        if(bed.dispenser.some(ore=>ore?.bed!==i))return false;
        stored.push(...bed.dispenser);
        mounts.push(bed);
      }else{
        if(!area||s.wall)return false;
        const local=transform({x:0,z:0,turns:(4-area.turns)%4},bed.x-area.x,bed.z-area.z);
        const slot=Math.round(local.z/stationPitch),first=area.first||0;
        if((i===0&&slot!==0)||slots.has(slot)||slot<first||slot>=first+capacity(area.width,area.length)||
          Math.hypot(local.x,local.z-slot*stationPitch)>.001)return false;
        slots.add(slot);
      }
      for(const id of bed.crew){if(id===null)continue;if(ids.has(id))return false;ids.add(id);}
    }
    if(beds.some(b=>b.order==='stock')&&!s.stockPoint)return false;
    if(s.stockPoint!=null&&(![s.stockPoint.x,s.stockPoint.z].every(Number.isFinite)||
      room&&(Math.abs(s.stockPoint.x)>room.width/2||Math.abs(s.stockPoint.z)>room.length/2)))return false;
    if(s.stockPoint?.shelf){
      const ref=s.stockPoint.shelf,i=s.stockPoint.cell;
      if(!Array.isArray(ref.p)||ref.p.length!==3||!ref.p.every(Number.isFinite)||!Number.isInteger(i)||i<0||i>=15||
        snapshot&&!shelves.some(r=>r.wall===ref.wall&&r.p?.every((v,j)=>Math.abs(v-ref.p[j])<.001)&&r.cells?.[i]))return false;
    }
    if(!validStoredQbits(s.pocket,mounts,snapshot||{}))return false;
    if(snapshot){
      const oresInRoom=cargo.filter(c=>c.mineral);
      if(s.pocket?.ores){if(!Array.isArray(s.pocket.ores))return false;stored.push(...s.pocket.ores);}
      const singleWorkers=new Set((snapshot.groups||[]).filter(g=>g.parts?.length===1&&g.parts[0].shape==='cube').map(g=>g.parts[0].id));
      for(const bed of mounts)if(bed.crew.some(id=>id!==null&&!singleWorkers.has(id)))return false;
      const sourceOK=id=>id===undefined||Number.isInteger(id)&&id>=0&&id<beds.length;
      if(oresInRoom.some(c=>!isOre(c.mineral)||c.color!==ores[c.mineral].color||c.side!==1||c.required!==1||!c.robotPhysical||!sourceOK(c.farmBed)))return false;
      for(const ore of stored){
        if(!ore||!isOre(ore.kind)||!sourceOK(ore.bed)||!Number.isSafeInteger(ore.id)||ore.id<=0||cargoIds.has(ore.id))return false;
        cargoIds.add(ore.id);
      }
      const receivers=[s,...extra.filter(b=>b.wall)];
      const used=receivers.reduce((sum,b)=>sum+(b.tray?.slots.filter(Boolean).length||0)+(b.rejected||0)+
        kinds.reduce((n,k)=>n+batch*b.sold[k],0),0);
      const accounted=oresInRoom.length+stored.length+used+Object.values(s.bins).reduce((n,v)=>n+v,0);
      if(accounted>beds.reduce((n,b)=>n+b.round*5,0)||!s.wall&&s.available>kinds.reduce((n,k)=>n+s.sold[k]*ores[k].reward,0))return false;
    }
    return true;
  }

  // All fixture coordinates are in metres, relative to the wall face. Positive
  // depth points into the room. Picking, socket poses and rendering share them.
  const outletFloor=-.676,oreSide=.09;
  const rewardSlot={x:.359,y:outletFloor+oreSide/2,z:-.088};
  function rewardPose(i,time){
    const t=i?1:Math.min(1,Math.max(0,time/.55)),fall=Math.min(1,t/.65),slide=Math.max(0,(t-.65)/.35);
    return {x:rewardSlot.x,y:rewardSlot.y+.18*(1-fall*fall),z:rewardSlot.z-i*.091-.14*(1-slide)};
  }
  function dropSlot(i){return {x:(i-2)*.124,y:outletFloor+oreSide/2,z:-.092};}
  function dropPose(i,elapsed){
    const slot=dropSlot(i),t=Math.min(1,Math.max(0,(elapsed-i*.09)/.88));
    const smooth=v=>v*v*(3-2*v);
    // Feed the grain into the rear channel, let it fall behind the receiver,
    // then slide it forward across the shelf. The cube lands with a flat face.
    const fall=Math.min(1,t/.76),slide=Math.max(0,(t-.76)/.24);
    const feed=smooth(Math.min(1,t/.46));
    return {x:slot.x*smooth(fall),y:.28+(slot.y-.28)*fall*fall+.011*Math.sin(Math.PI*slide),
      z:-.061-.169*feed+(.23+slot.z)*smooth(slide),side:oreSide*(.14+.86*fall),
      spin:(1-smooth(fall))*(1.7+i)};
  }
  const cabinet = Object.freeze({
    width:.96, height:1.54, discY:.28, radius:.29, socketZ:-.003,
    sockets:[[0,.63],[.35,.28],[0,-.07],[-.35,.28]],
    outlet:{x:0,y:-.598},outletFloor,rewardSlot,rewardPose,
    trayShelf(i){return {x:(i%4-1.5)*.157,y:-.228-Math.floor(i/4)*.142,z:-.014};},
    dropSlot,dropPose
  });

  function cabinetGeometry(){
    // The four materials are batched once for every installed machine. The
    // display well, receiver and delivery mouth have real side and back faces.
    const mesh=furniture.panelMesh(),{quad,loop,surround,plate,screw}=mesh;
    const front=loop(0,0,cabinet.width,cabinet.height,.024,.023);
    const inside=loop(0,0,.91,1.49,.027,.016);
    surround('charcoal',loop(0,0,.965,1.545,-.01,.024),front);
    surround('alloy',front,inside);
    surround('silver',inside,loop(0,0,.893,1.475,.012,.014));
    // The liner closes the wall cavity even when seen at a grazing angle.
    surround('shadow',loop(0,0,.952,1.532,.004,.010),loop(0,0,.952,1.532,-.358,.010));
    plate('shadow',0,0,.954,1.534,-.359,.008);
    // Deep black rubber seal, sloping silver reveals, smoked upper window.
    const glazing=loop(0,.295,.875,.844,.012,.020);
    surround('charcoal',loop(0,.295,.90,.882,.013,.016),glazing);
    const well=loop(0,.295,.815,.795,-.103,.028);
    surround('alloy',glazing,well);
    surround('shadow',well,loop(0,.295,.815,.795,-.314,.028),0);
    plate('charcoal',0,.295,.818,.80,-.316,.024);
    // The optical pickup and two guide rails are visible behind the platter.
    for(const y of [.258,.30])plate('silver',.191,y,.377,.005,-.296,.001);
    plate('shadow',.264,.28,.171,.068,-.283,.012);
    for(const [x,y] of cabinet.sockets){
      const lip=loop(x,y,.127,.127,.006,.012);
      surround('silver',lip,loop(x,y,.111,.111,.001,.008));
      surround('shadow',loop(x,y,.111,.111,.001,.008),loop(x,y,.093,.093,-.044,.005));
      plate('charcoal',x,y,.097,.097,-.045);
    }
    for(const x of [-.405,.405])for(const y of [-.097,.692])screw(x,y,-.020,.012);
    // A separate brushed front panel contains two rows of four dark wells.
    surround('alloy',loop(0,-.302,.898,.317,.018),loop(0,-.302,.873,.292,.008));
    surround('alloy',loop(0,-.302,.873,.292,.008),loop(0,-.302,.864,.284,-.067));
    plate('silver',0,-.302,.872,.292,-.068);
    for(let i=0;i<8;i++){
      const {x,y}=cabinet.trayShelf(i);
      surround('charcoal',loop(x,y,.139,.125,-.018),loop(x,y,.110,.103,-.032));
      surround('alloy',loop(x,y,.110,.103,-.032),loop(x,y,.105,.098,-.085));
      plate('shadow',x,y,.108,.100,-.061);
    }
    // Recessed drop chute with five ore positions and a narrow Q-bit pocket.
    const mouth=loop(0,-.593,.848,.202,.007,.012);
    surround('alloy',loop(0,-.604,.896,.285,.014),mouth);
    const throat=loop(0,-.582,.826,.188,-.042,.008);
    const back=loop(0,-.582,.816,.188,-.318,.008);
    surround('alloy',mouth,throat);
    surround('charcoal',throat,back,0,4);
    plate('shadow',0,-.582,.818,.190,-.320);
    const y=outletFloor;
    quad('alloy',[-.405,y,.002],[.405,y,.002],[.405,y,-.317],[-.405,y,-.317]);
    quad('silver',[-.405,y-.008,.003],[.405,y-.008,.003],[.405,y,.002],[-.405,y,.002]);
    // The roof ends before the vertical feed. The divider runs along the bed.
    quad('charcoal',[-.401,-.488,-.042],[-.401,-.488,-.136],[.401,-.488,-.136],[.401,-.488,-.042]);
    quad('silver',[.307,y,-.29],[.307,y+.022,-.29],[.307,y+.022,-.017],[.307,y,-.017]);
    for(let i=0;i<5;i++){
      const {x}=dropSlot(i);plate('silver',x,-.680,.038,.002,.004,.0005);
    }
    for(const x of [-.418,.418])screw(x,-.727,.017,.009);
    return mesh.finish();
  }

  function geometry({includeTorus=true}={}) {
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
    if(includeTorus){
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
    }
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
  return Object.freeze({familyKey,pocketSpace,newPocket,restorePocket,pocketCounts,pocketKinds,pocketName,isPocketStrip,hotbarSize,reserveSize,movePocketStack,clearPocketStack,validPocket,cabinet,cabinetGeometry,version,ores,kinds,radius,duration,batch,torus,directions,empty,harvest,phases,roll,valid,restore,geometry,
    wallFits,zoneWidth,stationPitch,maxStations,transform,zoneBounds,capacity,validZone,defaultZone,socket,deck,trayTiming,newTray,evaluateTray,affectedSlots,dock,leadingOre,refillLegacy,payoutSpacing,payoutEnd});
});
