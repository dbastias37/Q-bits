(function(root,factory){'use strict';const model=factory();if(typeof module==='object'&&module.exports)module.exports=model;else root.QBitsWorkshop=model;})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 // VERSION belongs to fitted piece metadata too: old physical saves remain v1.
 const VERSION=1,CURRENCY_VERSION=1,CREDIT_PER_LEVEL=12,MAX_LEVEL=20,EPS=1e-8;
 const CURRENCY=Object.freeze({name:'Dodecaedro',plural:'Dodecaedros',essence:'Esencia',perMission:CREDIT_PER_LEVEL,perMatter:1});
 // A cube's twelve minimal subdivisions have an exact integer representation.
 // Residues are pooled globally, so delivering halves/pyramids never rounds up.
 const MATTER_SCALE=12000000,MAX_MATTER_TICKS=1200000000000000,MAX_DELIVERY_MATTER=256000,MAX_RECEIPTS=8192,MAX_ORDINAL=1000000;
 const sandboxProfiles=new WeakMap();
 const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
 const level=value=>Number.isInteger(value)&&value>=1&&value<=3?value:1;
 const close=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=EPS*Math.max(1,Math.abs(a),Math.abs(b));
 const RESEARCH=Object.freeze([
  {id:'sensor',label:'Sensor configurable',cost:8,bench:1,minLevel:0,requires:[]},
  {id:'bench2',label:'Mesa de trabajo II',cost:24,bench:1,minLevel:8,requires:[]},
  {id:'battery2',label:'Batería II · +50 % de capacidad',cost:20,bench:2,minLevel:0,requires:[]},
  {id:'lightweight2',label:'Estructura ligera II · 90 % de masa',cost:20,bench:2,minLevel:0,requires:[]},
  {id:'movement2',label:'Movimiento II · +10 % de velocidad',cost:20,bench:2,minLevel:0,requires:[]},
  {id:'bench3',label:'Mesa de trabajo III',cost:48,bench:2,minLevel:16,requires:[]},
  {id:'battery3',label:'Batería III · doble capacidad',cost:32,bench:3,minLevel:0,requires:['battery2']},
  {id:'lightweight3',label:'Estructura ligera III · 80 % de masa',cost:32,bench:3,minLevel:0,requires:['lightweight2']},
  {id:'movement3',label:'Movimiento III · +20 % de velocidad',cost:32,bench:3,minLevel:0,requires:['movement2']}
 ].map(entry=>Object.freeze({...entry,requires:Object.freeze(entry.requires)})));
 const UNLOCKS=Object.freeze([
  {id:'mission-shelf',label:'Repisa del taller',cost:8,requires:[],description:'Licencia permanente y una repisa incluida por misión C. Guarda materia existente y libera capacidad activa.'},
  {id:'mission-rack',label:'Rack de carga del taller',cost:48,requires:[],description:'Licencia permanente para instalar un rack de cuatro bahías en el taller C.'},
  {id:'mission-reservoir',label:'Depósito del taller',cost:24,requires:[],description:'Licencia permanente y un depósito de 180000 J por misión C. Su carga es finita; los cables utilizan cubos existentes.'},
  {id:'mission-assembler-plan',label:'Plano de acoplador',cost:12,requires:[],description:'Conocimiento del acoplador. También se obtiene al terminar C1; construirlo requiere sus 254 piezas reales.'},
  {id:'mechanisms',label:'Licencia de mecanismos',cost:24,requires:[],legacyLevel:5,description:'Desbloquea las capacidades de los mecanismos disponibles. Los planos siguen utilizando piezas existentes.'},
  {id:'torque2',label:'Torque II · hasta 0,65 N·m',cost:24,requires:[],legacyLevel:16,description:'Permite seleccionar Torque II; no cambia la fuerza de un motor ya configurado.'},
  {id:'torque3',label:'Torque III · hasta 1,00 N·m',cost:36,requires:['torque2'],legacyLevel:18,description:'Permite seleccionar Torque III; la energía y la carga siguen limitando el mecanismo.'},
  ...[
   ['cutter','Láser de corte',5],['rotor','Rotor',5],['servo-pivot','Servo pivote',8],
   ['servo-hinge','Servo bisagra',8],['propeller','Hélice modular',8],
   ['drone','Dron de prueba',12],['arm','Brazo Q-bits',16],
   ['linear-rail','Riel recto',3],['rail-carriage','Adaptador de riel',1]
  ].map(([plan,name,cost])=>({id:'plan-'+plan,label:'Plano · '+name,plan,cost:cost*2,unitCost:cost,requires:[],description:'Licencia permanente para montar '+name+' con piezas existentes.'})),
  {id:'neon-calypso',label:'Neón calipso',cost:8,requires:[],rgb:[.18,.87,.86],swatch:'#2ededb',description:'Color calipso para las líneas luminosas de las rutas.'},
  {id:'neon-violet',label:'Neón violeta',cost:8,requires:[],rgb:[.66,.48,1],swatch:'#a87aff',description:'Color violeta para las líneas luminosas de las rutas.'},
  {id:'neon-amber',label:'Neón ámbar',cost:8,requires:[],rgb:[1,.7,.24],swatch:'#ffb33d',description:'Color ámbar para las líneas luminosas de las rutas.'}
 ].map(entry=>Object.freeze({...entry,requires:Object.freeze(entry.requires),...(entry.rgb?{rgb:Object.freeze(entry.rgb)}:{})})));
 const SPEC=Object.freeze({
  battery:Object.freeze({1:20,2:30,3:40}),
  mass:Object.freeze({1:1,2:.9,3:.8}),
  grip:Object.freeze({1:1,2:.9,3:.8}),
  load:Object.freeze({1:1,2:.85,3:.7}),
  speed:Object.freeze({1:1,2:1.1,3:1.2}),
  movementEnergy:Object.freeze({1:1,2:1.15,3:1.35}),
  trajectoryRange:Object.freeze({1:4,2:12,3:23})
 });
 const TUBE_LOT_COST=10;
 function productCost(key){return key==='tube-kit'?TUBE_LOT_COST:UNLOCKS.find(u=>u.plan===key)?.unitCost;}
 function benchFrom(research){return research.includes('bench3')?3:research.includes('bench2')?2:1;}
 function completed(progress,n){return record(progress)&&own(progress,'level'+n)&&progress['level'+n]===true;}
 function receiptKey(value){return typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,191}$/.test(value);}
 function legacyUnlock(profile,item,progress){
  if(!item?.legacyLevel)return false;
  if(item.id==='mechanisms')return profile.claimed.some(n=>n>=5)||Array.from({length:MAX_LEVEL-4},(_,i)=>i+5).some(n=>completed(progress,n));
  if(item.id==='torque2'&&(profile.claimed.includes(18)||completed(progress,18)))return true;
  return profile.claimed.includes(item.legacyLevel)||completed(progress,item.legacyLevel);
 }
 /** Balances are derived from bounded receipts, never from a supplied balance. */
 function normalizeProfile(raw){
  raw=sandboxProfiles.get(raw)||raw;raw=record(raw)?raw:{};
  const claimed=[...new Set((Array.isArray(raw.claimed)?raw.claimed:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=MAX_LEVEL))].sort((a,b)=>a-b);
  const ledger=new Map();
  if(raw.currencyVersion===CURRENCY_VERSION&&Array.isArray(raw.deliveries))for(const receipt of raw.deliveries.slice(0,MAX_RECEIPTS)){
   if(!record(receipt)||!receiptKey(receipt.key)||!Number.isSafeInteger(receipt.ordinal)||receipt.ordinal<1||receipt.ordinal>MAX_ORDINAL||!Number.isSafeInteger(receipt.matterTicks)||receipt.matterTicks<0||receipt.matterTicks>MAX_MATTER_TICKS)continue;
   const prior=ledger.get(receipt.key);
   if(!prior||receipt.ordinal>prior.ordinal||receipt.ordinal===prior.ordinal&&receipt.matterTicks>prior.matterTicks)ledger.set(receipt.key,{key:receipt.key,ordinal:receipt.ordinal,matterTicks:receipt.matterTicks});
  }
  const deliveries=[];let matterTicks=0;
  for(const receipt of [...ledger.values()].sort((a,b)=>a.key.localeCompare(b.key))){if(matterTicks+receipt.matterTicks>MAX_MATTER_TICKS)continue;deliveries.push(receipt);matterTicks+=receipt.matterTicks;}
  const missions=raw.currencyVersion===CURRENCY_VERSION&&Array.isArray(raw.missions)?[...new Set(raw.missions.slice(0,MAX_RECEIPTS).filter(receiptKey))].sort():[];
  const earned=(claimed.length+missions.length)*CREDIT_PER_LEVEL+Math.floor(matterTicks/MATTER_SCALE),wanted=new Set(Array.isArray(raw.research)?raw.research:[]),research=[],unlocks=[];let spent=0;
  for(const item of RESEARCH){
   if(!wanted.has(item.id)||item.bench>benchFrom(research)||item.requires.some(id=>!research.includes(id))||spent+item.cost>earned)continue;
   research.push(item.id);spent+=item.cost;
  }
  const wantedUnlocks=new Set(raw.currencyVersion===CURRENCY_VERSION&&Array.isArray(raw.unlocks)?raw.unlocks:[]);
  for(const item of UNLOCKS){
   if(!wantedUnlocks.has(item.id)||item.requires.some(id=>!unlocks.includes(id)&&!legacyUnlock({claimed},UNLOCKS.find(entry=>entry.id===id)))||spent+item.cost>earned)continue;
   unlocks.push(item.id);spent+=item.cost;
  }
  const purchases=[],paid=new Set();
  if(raw.currencyVersion===CURRENCY_VERSION&&Array.isArray(raw.purchases))for(const sale of raw.purchases.slice(0,MAX_RECEIPTS)){
   const cost=productCost(sale?.product);
   if(!cost||!receiptKey(sale.key)||paid.has(sale.key)||spent+cost>earned)continue;
   paid.add(sale.key);purchases.push({key:sale.key,product:sale.product});spent+=cost;
  }
  const neon=typeof raw.neon==='string'&&raw.neon.startsWith('neon-')&&unlocks.includes(raw.neon)?raw.neon:'default';
  return {version:VERSION,currencyVersion:CURRENCY_VERSION,claimed,research,deliveries,missions,unlocks,...(purchases.length?{purchases}:{}),neon,earned,spent,credits:earned-spent,dodecahedra:earned-spent,matterTicks,matterRemainder:(matterTicks%MATTER_SCALE)/MATTER_SCALE,bench:benchFrom(research)};
 }
 function effectiveProfile(raw,{sandbox=false}={}){
  const base=normalizeProfile(raw);if(!sandbox)return base;
  const profile={...base,...(base.purchases?{purchases:base.purchases.map(s=>({...s}))}:{}),claimed:[...base.claimed],deliveries:base.deliveries.map(item=>({...item})),missions:[...base.missions],research:RESEARCH.map(item=>item.id),unlocks:UNLOCKS.map(item=>item.id),bench:3,infinite:true,credits:Infinity,dodecahedra:Infinity};
  sandboxProfiles.set(profile,base);
  // A runtime test-bank view cannot contaminate the durable wallet even if a
  // caller accidentally serializes it. No synthetic mission claims are made.
  Object.defineProperty(profile,'toJSON',{value:()=>normalizeProfile(base)});return profile;
 }
 function contextProfile(raw,options){return effectiveProfile(raw,{sandbox:options?.sandbox===true||sandboxProfiles.has(raw)});}
 function awardCompleted(raw,progress,options){
  if(options?.sandbox===true||sandboxProfiles.has(raw))return {profile:contextProfile(raw,options),added:0,awardedLevels:[],sandbox:true};
  const before=normalizeProfile(raw),awardedLevels=[];
  for(let n=1;n<=MAX_LEVEL;n++)if(completed(progress,n)&&!before.claimed.includes(n))awardedLevels.push(n);
  const profile=normalizeProfile({...before,claimed:before.claimed.concat(awardedLevels)});
  return {profile,added:awardedLevels.length*CREDIT_PER_LEVEL,awardedLevels};
 }
 function awardDelivery(raw,receipt,options){
  const before=normalizeProfile(raw),fail=error=>({ok:false,error,profile:before,added:0,duplicate:false});
  if(!record(receipt)||!receiptKey(receipt.key)||!Number.isSafeInteger(receipt.ordinal)||receipt.ordinal<1||receipt.ordinal>MAX_ORDINAL||!Number.isFinite(receipt.matter)||receipt.matter<=0||receipt.matter>MAX_DELIVERY_MATTER)return fail('La entrega no tiene un recibo de materia válido.');
  const ticks=Math.round(receipt.matter*MATTER_SCALE);if(!Number.isSafeInteger(ticks)||ticks<1)return fail('La entrega no contiene materia suficiente.');
  if(options?.sandbox===true||sandboxProfiles.has(raw))return {ok:true,profile:contextProfile(raw,options),added:0,duplicate:false,sandbox:true};
  const previous=before.deliveries.find(item=>item.key===receipt.key);
  if(previous&&receipt.ordinal<=previous.ordinal)return {ok:true,profile:before,added:0,duplicate:true};
  if(!previous&&before.deliveries.length>=MAX_RECEIPTS||before.matterTicks+ticks>MAX_MATTER_TICKS)return fail('Se alcanzó el límite de recibos de esencia.');
  const deliveries=before.deliveries.filter(item=>item.key!==receipt.key).concat({key:receipt.key,ordinal:receipt.ordinal,matterTicks:(previous?.matterTicks||0)+ticks});
  const profile=normalizeProfile({...before,deliveries});return {ok:true,profile,added:profile.earned-before.earned,duplicate:false,matter:receipt.matter};
 }
 function awardMission(raw,key,options){
  const before=normalizeProfile(raw),fail=error=>({ok:false,error,profile:before,added:0,duplicate:false});
  if(!receiptKey(key)||/^campaign(?:[.:-])(?:level)?\d+$/i.test(key))return fail('La misión no tiene un identificador válido.');
  if(options?.sandbox===true||sandboxProfiles.has(raw))return {ok:true,profile:contextProfile(raw,options),added:0,duplicate:false,sandbox:true};
  if(before.missions.includes(key))return {ok:true,profile:before,added:0,duplicate:true};
  if(before.missions.length>=MAX_RECEIPTS)return fail('Se alcanzó el límite de recibos de misión.');
  const profile=normalizeProfile({...before,missions:before.missions.concat(key)});return {ok:true,profile,added:CREDIT_PER_LEVEL,duplicate:false};
 }
 function researchStatus(raw,key,progress,options){
  const profile=progress===undefined?contextProfile(raw,options):awardCompleted(raw,progress,options).profile,item=RESEARCH.find(entry=>entry.id===key);
  if(!item)return {id:key,available:false,owned:false,cost:0,reason:'Investigación desconocida.'};
  const owned=profile.research.includes(key);let reason='';
  if(owned)reason='Ya investigado.';
  else if(profile.bench<item.bench)reason='Requiere mesa de trabajo '+item.bench+'.';
  else if(item.requires.some(id=>!profile.research.includes(id)))reason='Investiga primero el nivel anterior de esta mejora.';
  else if(profile.credits<item.cost)reason='Faltan '+(item.cost-profile.credits)+' Dodecaedros.';
  return {...item,owned,available:!reason,reason};
 }
 function purchase(raw,key,progress,options){
  const profile=progress===undefined?contextProfile(raw,options):awardCompleted(raw,progress,options).profile,status=researchStatus(profile,key);
  if(!status.available)return {ok:false,error:status.reason,profile};
  return {ok:true,profile:normalizeProfile({...profile,research:profile.research.concat(key)}),cost:status.cost};
 }
 function availableResearch(raw,progress,options){return RESEARCH.map(entry=>researchStatus(raw,entry.id,progress,options));}
 function hasUnlock(raw,key,progress,options){const profile=contextProfile(raw,options),item=UNLOCKS.find(entry=>entry.id===key);return !!item&&(profile.unlocks.includes(key)||legacyUnlock(profile,item,progress));}
 function unlockStatus(raw,key,progress,options){
  const profile=progress===undefined?contextProfile(raw,options):awardCompleted(raw,progress,options).profile,item=UNLOCKS.find(entry=>entry.id===key);
  if(!item)return {id:key,available:false,owned:false,cost:0,reason:'Desbloqueo desconocido.'};
  const owned=hasUnlock(profile,key,progress),legacy=owned&&!profile.unlocks.includes(key);let reason='';
  if(owned)reason=legacy?'Disponible por tu progreso anterior.':'Ya desbloqueado.';
  else if(item.requires.some(id=>!hasUnlock(profile,id,progress)))reason='Desbloquea primero el nivel anterior.';
  else if(profile.credits<item.cost)reason='Faltan '+(item.cost-profile.credits)+' Dodecaedros.';
  return {...item,owned,legacy,available:!reason,reason};
 }
 function purchaseUnlock(raw,key,progress,options){
  const profile=progress===undefined?contextProfile(raw,options):awardCompleted(raw,progress,options).profile,status=unlockStatus(profile,key,progress);
  if(!status.available)return {ok:false,error:status.reason,profile};
  return {ok:true,profile:normalizeProfile({...profile,unlocks:profile.unlocks.concat(key)}),cost:status.cost};
 }
 function availableUnlocks(raw,progress,options){return UNLOCKS.map(entry=>unlockStatus(raw,entry.id,progress,options));}
 function purchaseProduct(raw,product,key){
  const profile=normalizeProfile(raw),cost=productCost(product);
  if(!cost||!receiptKey(key))return {ok:false,error:'Pedido inválido.'};
  const purchases=profile.purchases||[],previous=purchases.find(p=>p.key===key);
  if(previous)return previous.product===product?{ok:true,duplicate:true,profile}:{ok:false,error:'El recibo corresponde a otro producto.'};
  if(profile.credits<cost)return {ok:false,error:'Faltan dodecaedros para la compra.'};
  if(purchases.length>=MAX_RECEIPTS)return {ok:false,error:'El registro de compras está lleno.'};
  return {ok:true,profile:normalizeProfile({...profile,purchases:purchases.concat({key,product})})};
 }
 function selectNeon(raw,key){
  const profile=normalizeProfile(raw),item=UNLOCKS.find(entry=>entry.id===key&&entry.rgb);
  if(key!=='default'&&(!item||!profile.unlocks.includes(key)))return {ok:false,error:'Desbloquea este color con Dodecaedros antes de usarlo.',profile};
  return {ok:true,profile:normalizeProfile({...profile,neon:key})};
 }
 function formatCurrency(value){return value===Infinity?'∞':String(Number.isSafeInteger(value)&&value>=0?value:0);}
 function defaults(part){return {version:VERSION,ownerId:part?.id,sensor:false,battery:1,lightweight:1,movement:1,baseWeight:part?.weight,ballast:0};}
 function stateValid(part,state){
  if(!record(part)||!Number.isSafeInteger(part.id)||part.id<1||!Number.isFinite(part.weight)||part.weight<=0||part.weight>128||!record(state)||state.version!==VERSION||state.ownerId!==part.id||typeof state.sensor!=='boolean')return false;
  if(['battery','lightweight','movement'].some(key=>!Number.isInteger(state[key])||state[key]<1||state[key]>3))return false;
  return Number.isFinite(state.baseWeight)&&state.baseWeight>0&&state.baseWeight<=128&&Number.isFinite(state.ballast)&&state.ballast>=0&&close(part.weight+state.ballast,state.baseWeight)&&close(part.weight,state.baseWeight*SPEC.mass[state.lightweight]);
 }
 /** Invalid metadata never creates an upgraded battery or movement capability. */
 function partState(part){const raw=part?.mood?.workshop;return raw&&stateValid(part,raw)?{...raw}:defaults(part);}
 // Sensor discovery is a predicate, not a request for a detached editor state.
 // Most pieces have no workshop metadata. Read live metadata without creating
 // defaults/copies, while keeping every ownership and material validation.
 function hasSensor(part){const raw=part?.mood?.workshop;return raw?.sensor===true&&stateValid(part,raw);}
 function batteryCapacity(part){return SPEC.battery[partState(part).battery];}
 function movementFactors(part){const state=partState(part);return {speed:SPEC.speed[state.movement],energy:SPEC.movementEnergy[state.movement],grip:SPEC.grip[state.lightweight],load:SPEC.load[state.lightweight]};}
 function hasAdaptation(part){if(part?.mood?.rail||part?.mood?.trajectory!==undefined||part?.mood?.cutter!==undefined)return true;const raw=part?.mood?.workshop;if(!raw)return false;if(!stateValid(part,raw))return true;return raw.sensor||raw.battery>1||raw.lightweight>1||raw.movement>1;}
 function trajectoryState(part){
  const data=part?.mood?.trajectory;if(!record(data)||data.version!==1||!Number.isInteger(data.level)||data.level<1||data.level>3||!['beacon','receiver'].includes(data.role)||!Number.isInteger(data.face)||data.face<0||data.face>5||data.routeId!==null&&(typeof data.routeId!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/.test(data.routeId)))return null;
  if(Object.keys(data).some(key=>!['version','level','face','role','routeId'].includes(key)))return null;
  return {version:1,level:data.level,face:data.face,role:data.role,routeId:data.routeId};
 }
 function materialBalance(part){const state=partState(part);return {piece:part?.weight,bench:state.ballast,total:(part?.weight||0)+state.ballast,base:state.baseWeight};}
 /**
  * Research is paid once globally. Fitting is reversible and costs no additional
  * credits; scene resets therefore cannot consume a finite campaign currency.
  * Removed matter is a nontransferable ballast receipt bound to this piece ID.
  * A caller must block division of adapted parts until all tiers return to I.
  */
 function planPartUpgrade(part,patch,rawProfile,options){
  const fail=error=>({error});
  if(!record(part)||!Number.isSafeInteger(part.id)||part.id<1||!Number.isFinite(part.weight)||part.weight<=0||part.weight>128||!['cube','pyramid','tetra','coupler'].includes(part.shape||'cube')||!record(part.mood)||!Number.isFinite(part.mood.energy)||part.mood.energy<0||part.mood.energy>1)return fail('La pieza tiene datos inválidos.');
  if(part.mood.rail)return fail('El riel y su adaptador conservan su adaptación mecánica.');
  if(part.mood.cutter)return fail('Retira el láser desde su menú antes de aplicar otra adaptación.');
  if(part.mood.production)return fail('La materia de los pedidos no admite adaptaciones.');
  if(part.mood.gripper)return fail('El cubo de agarre mantiene su función. Usa un cubo normal para otra adaptación.');
  if(part.mood.externalBattery)return fail('Usa los controles de batería: una batería externa no admite adaptaciones de Q-bit.');
  if(!record(patch)||Object.keys(patch).some(key=>!['sensor','battery','lightweight','movement','trajectory'].includes(key)))return fail('Adaptación desconocida.');
  const saved=part.mood.workshop;if(saved&&!stateValid(part,saved))return fail('La calibración guardada no corresponde a esta pieza.');
  const before=partState(part),next={...before},profile=contextProfile(rawProfile,options),hasTrajectory=part.mood.trajectory!==undefined,oldTrajectory=trajectoryState(part),changingTrajectory=own(patch,'trajectory');
  let trajectory=oldTrajectory;
  if(hasTrajectory&&!oldTrajectory&&!(changingTrajectory&&patch.trajectory===null))return fail('La adaptación de trayectoria no es válida. Restaura primero la pieza.');
  for(const key of Object.keys(patch)){
   if(key==='trajectory')continue;
   const value=patch[key];if(key==='sensor'){if(typeof value!=='boolean')return fail('El sensor debe estar activado o desactivado.');}
   else if(!Number.isInteger(value)||value<1||value>3)return fail('El nivel de adaptación debe estar entre I y III.');
   next[key]=value;
  }
  if(changingTrajectory){
   const value=patch.trajectory;
   if(value===null)trajectory=null;
   else{
    if(!record(value)||Object.keys(value).some(key=>!['role','level'].includes(key))||!['beacon','receiver'].includes(value.role)||!Number.isInteger(value.level)||value.level<1||value.level>3)return fail('Elige baliza o receptor y un nivel de trayectoria válido.');
    if((part.shape||'cube')!=='cube'||part.mood.matter||part.mood.flight)return fail('Usa un cubo normal y completo para la trayectoria.');
    if(value.role==='receiver'&&value.level!==1)return fail('El receptor no necesita niveles de alcance.');
    if(value.role==='beacon'&&value.level>profile.bench)return fail('Requiere mesa de trabajo '+value.level+' para este alcance.');
    if(oldTrajectory?.routeId&&oldTrajectory.role!==value.role)return fail('Desvincula primero la ruta antes de cambiar la función del cubo.');
    trajectory={version:1,level:value.level,face:oldTrajectory?.face??0,role:value.role,routeId:oldTrajectory?.routeId??null};
   }
  }
  if(trajectory&&(next.sensor||next.battery>1||next.lightweight>1||next.movement>1))return fail('La trayectoria ocupa esta adaptación. Restaura la pieza antes de combinar otra mejora.');
  if(next.sensor&&!profile.research.includes('sensor'))return fail('Investiga primero el sensor configurable.');
  for(const key of ['battery','lightweight','movement'])if(next[key]>1&&!profile.research.includes(key+next[key]))return fail('Investiga primero la mejora '+key+' '+next[key]+'.');
  if(next.lightweight>1&&part.mood.matter)return fail('Recompón y retira las adaptaciones antes de aligerar materia dividida.');
  const storedJ=part.mood.energy*SPEC.battery[before.battery],capacity=SPEC.battery[next.battery];
  if(storedJ>capacity+EPS)return fail('La batería menor no puede guardar la energía actual. Utiliza energía antes de cambiarla.');
  const weight=next.baseWeight*SPEC.mass[next.lightweight];next.ballast=next.baseWeight-weight;
  const mood={...part.mood,energy:Math.min(1,storedJ/capacity),workshop:next};if(Array.isArray(part.mood.blend))mood.blend=[...part.mood.blend];
  if(trajectory)mood.trajectory={...trajectory};else if(changingTrajectory)delete mood.trajectory;
  if(!next.sensor&&next.battery===1&&next.lightweight===1&&next.movement===1)delete mood.workshop;
  return {part:{...part,weight,mood},materialDelta:part.weight-weight,material:{piece:weight,bench:next.ballast,total:next.baseWeight},storedJ,capacity,cost:0};
 }
 return Object.freeze({TUBE_LOT_COST,VERSION,CURRENCY_VERSION,CURRENCY,CREDIT_PER_LEVEL,MAX_LEVEL,MATTER_SCALE,MAX_DELIVERY_MATTER,RESEARCH,UNLOCKS,SPEC,normalizeProfile,effectiveProfile,awardCompleted,awardDelivery,awardMission,researchStatus,purchase,availableResearch,hasUnlock,unlockStatus,purchaseUnlock,purchaseProduct,availableUnlocks,selectNeon,formatCurrency,partState,hasSensor,batteryCapacity,movementFactors,hasAdaptation,trajectoryState,materialBalance,planPartUpgrade});
});
