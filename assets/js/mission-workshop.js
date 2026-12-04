/* Mission purchases reserve existing material. The game owns bodies, charge and
 * the global Dodecahedron wallet; this module never creates or debits either. */
(function(root,factory){
 'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.QBitsMissionWorkshop=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const VERSION=1,SHAPES=['cube','coupler','pyramid','tetra'],EPSILON=1e-9;
 const NAMES={cube:['cubo','cubos'],coupler:['enganche','enganches'],pyramid:['pirámide','pirámides'],tetra:['tetraedro','tetraedros']};
 const CATALOGUE=[
  {id:'workshop',title:'Mesa de trabajo',category:'equipment',kind:'equipment',description:'Tu primer lugar de trabajo. Colócala en el suelo para adaptar las piezas.',help:'Sigue al Q-bit primordial. Primero coloca la mesa; después acerca una pieza y abre el taller con E.'},
  {id:'conveyor-straight',title:'Cinta recta',category:'transport',kind:'mechanism',description:'Lleva productos hacia el siguiente tramo con sus rodillos.',help:'Alinea la salida con la entrada del siguiente tramo. Selecciona toda la línea para ver sus flechas y comprobar el sentido.'},
  {id:'conveyor-left',title:'Esquina izquierda',category:'transport',kind:'mechanism',description:'Continúa el recorrido con un giro a la izquierda.',help:'La izquierda se mide mirando desde la entrada hacia la salida. Gira la vista previa para reconocer ambos extremos.'},
  {id:'conveyor-right',title:'Esquina derecha',category:'transport',kind:'mechanism',description:'Continúa el recorrido con un giro a la derecha.',help:'Comprueba la entrada, la salida y la altura. Los dos tramos deben quedar unidos; acercarlos no siempre basta.'},
  ...[1,2,3].map(n=>({id:'battery-'+n,title:'Batería '+['','I','II','III'][n],category:'energy',kind:'mechanism',description:'Adapta '+n+' cubo'+(n===1?'':'s')+' existente'+(n===1?'':'s')+' para alimentar un mecanismo.',help:'Fabricarla conserva la carga de las piezas. Únela al mecanismo por una cara; E enciende o apaga el conjunto. Separa sus caras para retirarla.'})),
  {id:'sensor',title:'Sensor de contacto',category:'production',kind:'adaptation',description:'Adapta un cubo en la mesa para detectar un contacto.',help:'El sensor necesita una pieza real. Colócala en la mesa y elige la adaptación; comprar conocimiento no fabrica una copia.'},
  {id:'assembler',title:'Acoplador',category:'production',kind:'mechanism',description:'Recibe dos entradas y entrega el producto compuesto por una salida.',help:'Prepara material para el montaje y para los productos. El pedido del HUB indica qué composición acepta; los enganches son piezas del montaje, no el acoplador completo.'},
  {id:'power-reservoir',title:'Depósito de energía',category:'energy',kind:'equipment',description:'Una reserva de energía para alimentar varias máquinas mediante cables.',help:'El depósito tiene una carga finita. Conecta su salida a una entrada con cable de Q-bits; la compra no convierte cubos en energía ni recarga las baterías por arte de magia.'},
  {id:'shelf',title:'Repisa',category:'equipment',kind:'equipment',description:'Guarda montajes y piezas recuperables fuera del espacio activo.',help:'Guardar conserva sus piezas y su carga y libera capacidad de la escena. Retirar requiere espacio libre. Un contenedor de familias agrupa piezas, pero no libera esa cuota.'},
  {id:'blueprint-conveyor-corners',title:'Planos de las esquinas',category:'plans',kind:'knowledge',description:'Conserva el diseño de las cintas izquierda y derecha.',help:'Un plano es conocimiento reutilizable. Cada nuevo montaje necesita sus propias piezas; aprenderlo no entrega otra máquina.'},
  {id:'blueprint-assembler',title:'Plano del acoplador',category:'plans',kind:'knowledge',description:'Conserva el diseño para volver a montar un acoplador.',help:'Puedes recibir planos como recompensa o comprarlos. El conocimiento se guarda; la materia sigue siendo necesaria en cada construcción.'}
 ];
 const GLOSSARY=[
  {id:'matter',title:'Materia de construcción',text:'Es la cantidad de materia de las piezas que tienes. Un cubo entero vale 1 u; sus seis pirámides suman la misma unidad y sus doce tetraedros también. La forma y el peso deben coincidir con el plano. Un enganche no se sustituye por un cubo.'},
  {id:'product',title:'Producto',text:'Es el elemento completo que pide una bandeja del HUB. El pedido indica su forma, composición y cantidad. El material reservado para construir tu instalación no se convierte automáticamente en producto.'},
  {id:'compound',title:'Elemento compuesto',text:'Es un producto formado al unir varias piezas. Conserva las identidades y la materia de sus componentes. El receptor comprueba el conjunto completo; una pieza suelta no sustituye al compuesto.'},
  {id:'package',title:'Paquete',text:'Es un producto compuesto definido por la receta del pedido. En C, el paquete del acoplador es un par de dos cubos enteros. En los ejercicios de materiales A/B de la campaña, dos medias unidades forman otro tipo de paquete. Consulta la composición que pide el HUB: no todo montaje de Q-bits satisface esa receta.'},
  {id:'batch',title:'Tanda',text:'Es un lote limitado que el HUB verifica como una entrega: en A contiene cinco cubos; en C2, diez pares, hechos con veinte cubos. La toma indica cuántos quedan por salir. Emitir todo el lote no significa que la bandeja ya lo haya aceptado.'},
  {id:'autonomy',title:'Entrega autónoma',text:'El producto recorre el camino de la toma al HUB mediante tus mecanismos. Agarrarlo o llevarlo a mano invalida esa entrega. Puedes caminar, observar y pedir ayuda. Consulta al Q-bit para recuperar la prueba.'},
  {id:'hub',title:'Toma y HUB de entrega',text:'La toma emite el lote autorizado. El HUB recibe el pedido: pulsa el botón para abrir su bandeja y comprueba sus requisitos. Una llegada incorrecta no suma; una entrega correcta muestra lo aceptado y lo que falta.'},
  {id:'energy',title:'Baterías y depósitos',text:'Los mecanismos necesitan energía. Las baterías se hacen con cubos existentes y conservan su carga al adaptarse. El depósito almacena una reserva mayor y se conecta con cable. E opera el conjunto; el menú de una batería permite encenderlas o apagarlas todas.'},
  {id:'shelf',title:'Guardar, desmontar y recuperar',text:'La repisa guarda piezas y montajes con su identidad y su carga, fuera de la cuota activa. Desmontar devuelve las piezas del mecanismo; no crea materia adicional. Comprueba el espacio disponible antes de retirarlas.'},
  {id:'rail',title:'Riel y adaptador',text:'Une tres Q-bits y llévalos a la mesa. En Rieles puedes fabricar la guía. Un cuarto cubo forma el adaptador. Fija la guía en la sala o une su dorso a un cubo del mecanismo con Mayús. Monta la bandeja o el brazo en la cara exterior del adaptador. Si hay sobrecarga, quita peso o monta otra guía paralela.'},
  {id:'blueprint',title:'Blueprint o plano',text:'Describe la forma y las conexiones de un montaje. La vista previa te deja orientarlo y elegir dónde construir. Las piezas se reservan y el montaje se confirma en la escena; cancelar libera la reserva.'},
  {id:'currency',title:'Dodecaedros',text:'Son la moneda global. El Q-bit explica su uso después de tu primera entrega independiente. Se muestran separados de la materia: pagar conocimiento o equipo no fabrica los Q-bits de un mecanismo.'}
 ];
 function clone(value){return JSON.parse(JSON.stringify(value));}
 function validId(id){return typeof id==='string'&&id.trim().length>0||Number.isSafeInteger(id)&&id>=0;}
 function validWeight(weight){return typeof weight==='number'&&Number.isFinite(weight)&&weight>0;}
 function sameWeight(a,b){return Math.abs(a-b)<=EPSILON*Math.max(Math.abs(a),Math.abs(b));}
 function stable(value){
  if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
  if(value&&typeof value==='object')return '{'+Object.keys(value).sort().filter(key=>value[key]!==undefined).map(key=>JSON.stringify(key)+':'+stable(value[key])).join(',')+'}';
  return JSON.stringify(value);
 }
 function failure(code,message,extra={}){return {ok:false,allowed:false,code,message,...extra};}
 function materialSummary(record){
  if(!record||typeof record!=='object')return failure('recipe-invalid','Este elemento todavía no tiene una receta válida.');
  let parts;
  if(Array.isArray(record.groups)){
   if(record.groups.some(group=>!group||!Array.isArray(group.parts)))return failure('recipe-invalid','La receta contiene un grupo incompleto.');
   parts=record.groups.flatMap(group=>group.parts);
  }else parts=record.parts;
  if(!Array.isArray(parts)||parts.length>10000)return failure('recipe-invalid','La lista de piezas de la receta no es válida.');
  const materialMode=record.materialMode||'pieces';
  if(!['pieces','equipment','knowledge'].includes(materialMode)||materialMode!=='pieces'&&parts.length||materialMode==='pieces'&&!parts.length)return failure('recipe-invalid','La receta no indica de dónde procede su material.');
  const keys=new Set(),byShape={},targets=[];let matter=0;
  for(const part of parts){
   if(!part||!validId(part.key)||keys.has(part.key)||!SHAPES.includes(part.shape)||!validWeight(part.weight))return failure('recipe-invalid','Cada pieza del plano necesita una clave única, forma y materia válidas.');
   if(part.p!==undefined&&(!Array.isArray(part.p)||part.p.length!==3||!part.p.every(Number.isFinite))||part.q!==undefined&&(!Array.isArray(part.q)||part.q.length!==4||!part.q.every(Number.isFinite)))return failure('recipe-invalid','La posición o la orientación de una pieza no es válida.');
   keys.add(part.key);matter+=part.weight;targets.push({key:part.key,shape:part.shape,weight:part.weight});
   const row=byShape[part.shape]??={shape:part.shape,count:0,matter:0,weights:[]};row.count++;row.matter+=part.weight;
   let size=row.weights.find(item=>sameWeight(item.weight,part.weight));if(!size)row.weights.push(size={weight:part.weight,count:0});size.count++;
  }
  if(!Number.isFinite(matter))return failure('recipe-invalid','La materia total de la receta no es válida.');
  let fingerprint;try{fingerprint=stable(record);}catch(error){return failure('recipe-invalid','La receta no se puede guardar.');}
  return {ok:true,materialMode,count:parts.length,matter,byShape,targets,fingerprint};
 }
 function eligible(part){
  const mood=part?.mood||{};
  return part&&part.available!==false&&part.reserved!==true&&!part.production&&!mood.production&&!part.externalBattery&&!mood.externalBattery&&!part.gripper&&!mood.gripper&&!part.sensor&&!mood.sensor&&!part.trajectory&&!mood.trajectory&&!part.cutter&&!mood.cutter&&!mood.rail&&!part.adapted&&!part.held&&!part.job;
 }
 // Only whole Q-bits earned at the mineral tray and still held by the
 // store can be formed to order. Adapted or loose pieces retain their shape.
 function flexible(part){return part.formToOrder===true&&part.shape==='cube'&&(part.mood?.automation?.grant==='mineral'||part.source?.kind==='pocket');}
 function canForm(part,target){
  return flexible(part)&&(target.shape==='coupler'||target.shape==='pyramid')&&sameWeight(part.weight,target.weight);
 }
 function inventoryIndex(parts){
  if(!Array.isArray(parts))return failure('inventory-invalid','No se pudo leer el material disponible.');
  const byId=new Map();
  for(const part of parts){
   if(!part||!validId(part.id)||byId.has(part.id)||!SHAPES.includes(part.shape)||!validWeight(part.weight))return failure('inventory-invalid','El inventario contiene una identidad repetida o una pieza inválida.');
   byId.set(part.id,part);
  }
  return {ok:true,byId};
 }
 function plan(record,parts,{reservedIds=[]}={}){
  const needs=materialSummary(record);if(!needs.ok)return needs;
  const inventory=inventoryIndex(parts);if(!inventory.ok)return inventory;
  const unavailable=new Set(reservedIds),candidates=parts.filter(part=>eligible(part)&&!unavailable.has(part.id)),assignments=[],missing=[];
  for(const target of needs.targets){
   const matches=item=>!unavailable.has(item.id)&&item.shape===target.shape&&sameWeight(item.weight,target.weight);
   const exact=candidates.find(item=>matches(item)&&!flexible(item))||candidates.find(matches);
   const part=exact||candidates.find(item=>!unavailable.has(item.id)&&canForm(item,target));
   if(part){unavailable.add(part.id);assignments.push({...target,id:part.id});}
   else{let row=missing.find(item=>item.shape===target.shape&&sameWeight(item.weight,target.weight));if(!row)missing.push(row={shape:target.shape,weight:target.weight,count:0,matter:0});row.count++;row.matter+=target.weight;}
  }
  const result={needs,matter:needs.matter,assignments,ids:assignments.map(part=>part.id),missing,fingerprint:needs.fingerprint};
  return missing.length?failure('material-missing','Faltan piezas de la forma y la materia que pide este plano.',result):{ok:true,allowed:true,...result};
 }
 // Count complete copies without assigning a physical identity more than once.
 function stock(needs,parts){
  if(!needs?.ok||!needs.count)return 0;
  const byWeight=new Map();
  for(const target of needs.targets){
   let row=byWeight.get(target.weight);
   if(!row){row={want:{},have:{},flex:0};byWeight.set(target.weight,row);}
   row.want[target.shape]=(row.want[target.shape]||0)+1;
  }
  for(const p of parts){
   const row=byWeight.get(p.weight);if(!row||!eligible(p))continue;
   if(flexible(p))row.flex++;
   else row.have[p.shape]=(row.have[p.shape]||0)+1;
  }
  function fits(quantity){
   for(const row of byWeight.values()){
    let flex=row.flex;
    for(const [shape,count] of Object.entries(row.want)){
     const missing=Math.max(0,count*quantity-(row.have[shape]||0));
     if(shape==='tetra'&&missing)return false;
     flex-=missing;
    }
    if(flex<0)return false;
   }
   return true;
  }
  let low=0,high=Math.floor(parts.length/needs.count);
  while(low<high){const mid=Math.ceil((low+high)/2);if(fits(mid))low=mid;else high=mid-1;}
  return low;
 }
 function validatePlan(prepared,record,parts){
  const needs=materialSummary(record),inventory=inventoryIndex(parts);if(!needs.ok)return needs;if(!inventory.ok)return inventory;
  if(prepared.fingerprint!==needs.fingerprint||prepared.assignments?.length!==needs.count)return failure('recipe-changed','El diseño cambió. Cancela la reserva y vuelve a preparar el plano.');
  const ids=new Set(),keys=new Set();
  for(const assignment of prepared.assignments){
   const target=needs.targets.find(item=>item.key===assignment.key),part=inventory.byId.get(assignment.id);
   if(!target||keys.has(assignment.key)||ids.has(assignment.id)||!part||!eligible(part)||(part.shape!==target.shape&&!canForm(part,target))||!sameWeight(part.weight,target.weight)||assignment.shape!==target.shape||!sameWeight(assignment.weight,target.weight))return failure('material-changed','Una pieza reservada ya no está disponible. Revisa la mesa y prepara el plano otra vez.');
   keys.add(assignment.key);ids.add(assignment.id);
  }
  return {ok:true,needs};
 }
 function formatMatter(value){
  if(!Number.isFinite(value))return '—';
  if(Math.abs(value-Math.round(value))<EPSILON)return String(Math.round(value));
  for(const denominator of [2,3,4,6,12]){const numerator=Math.round(value*denominator);if(Math.abs(value-numerator/denominator)<EPSILON)return numerator+'/'+denominator;}
  return new Intl.NumberFormat('es',{maximumFractionDigits:4}).format(value);
 }
 function describeMaterials(needs){
  if(!needs?.ok)return 'Receta pendiente';
  if(needs.materialMode==='equipment')return 'Equipo de la misión';if(needs.materialMode==='knowledge')return 'Conocimiento reutilizable';
  return SHAPES.filter(shape=>needs.byShape[shape]).map(shape=>{const row=needs.byShape[shape];return row.count+' '+NAMES[shape][row.count===1?0:1]+(row.weights.length!==1||!sameWeight(row.weights[0].weight,1)?' · '+formatMatter(row.matter)+' u':'');}).join(' + ');
 }
 function createSession(hooks={}){
  const transactions=new Map(),requests=new Map();let serial=0,committing=false;
  const prefix=typeof hooks.sessionId==='string'&&hooks.sessionId.trim()?hooks.sessionId:'mission-workshop';
  const pending=()=>[...transactions.values()].filter(tx=>tx.status==='prepared'||tx.status==='committing');
  const reservedIds=except=>pending().filter(tx=>tx.token!==except).flatMap(tx=>tx.ids);
  const reservedCurrency=except=>pending().filter(tx=>tx.token!==except).reduce((sum,tx)=>sum+tx.price,0);
  const view=tx=>{const result=clone(tx);delete result.fingerprint;return result;};
  function availability(id){const value=hooks.canPrepare?.(id);return value===false?failure('unavailable','Este elemento todavía no está disponible.'):value&&value.ok===false?failure('unavailable',value.message||value.reason||'Este elemento todavía no está disponible.'):null;}
  function readPrice(id){const price=hooks.getPrice?.(id)??0;return Number.isSafeInteger(price)&&price>=0?price:null;}
  function quote(id){
   if(!validId(id))return failure('recipe-invalid','Selecciona un elemento del catálogo.');
   try{
    const blocked=availability(id);if(blocked)return {...blocked,recipeId:id};
    const price=readPrice(id),balance=hooks.getBalance?.()??0;
    if(price===null||!Number.isSafeInteger(balance)||balance<0)return failure('price-invalid','No se pudo comprobar el precio o el saldo.');
    const result=plan(hooks.getRecipe?.(id),hooks.getInventory?.()||[],{reservedIds:reservedIds()});
    const extra={recipeId:id,price,balance,availableCurrency:Math.max(0,balance-reservedCurrency())};
    if(!result.ok)return {...result,...extra};
    if(price>extra.availableCurrency)return failure('currency-missing','Faltan dodecaedros disponibles para esta compra.',{...result,...extra,ok:false,allowed:false});
    return {...result,...extra};
   }catch(error){return failure('adapter-error','No se pudo revisar el inventario. Inténtalo de nuevo.');}
  }
  function prepare(id,{requestKey}={}){
   if(committing)return failure('busy','Termina la operación en curso antes de preparar otro plano.');
   if(requestKey!==undefined){
    if(typeof requestKey!=='string'||!requestKey.trim())return failure('request-invalid','La solicitud no es válida.');
    const old=transactions.get(requests.get(requestKey));
    if(old)return old.recipeId===id?{ok:old.status!=='cancelled'&&old.status!=='failed',repeated:true,...view(old)}:failure('request-conflict','Esta solicitud ya pertenece a otro elemento.');
   }
   const result=quote(id);if(!result.ok)return result;
   const token=prefix+':'+(++serial),tx={token,recipeId:id,status:'prepared',assignments:result.assignments,ids:result.ids,matter:result.matter,price:result.price,fingerprint:result.fingerprint,materialMode:result.needs.materialMode,...(requestKey!==undefined?{requestKey}:{})};
   transactions.set(token,tx);if(requestKey!==undefined)requests.set(requestKey,token);
   return {ok:true,...view(tx)};
  }
  function cancel(token){
   const tx=transactions.get(token);if(!tx)return failure('unknown-reservation','La reserva ya no existe.');
   if(tx.status==='committing')return failure('busy','La colocación se está confirmando.');
   if(tx.status==='committed')return failure('already-committed','El montaje ya fue confirmado. Recupera sus piezas desde la escena.');
   const repeated=tx.status==='cancelled';tx.status='cancelled';return {ok:true,repeated,...view(tx)};
  }
  function commit(token,apply){
   const tx=transactions.get(token);if(!tx)return failure('unknown-reservation','La reserva ya no existe.');
   if(tx.status==='committed')return {ok:true,repeated:true,...view(tx)};
   if(tx.status!=='prepared')return failure(tx.status==='committing'?'busy':'reservation-closed','La reserva no está disponible para confirmar.');
   if(committing)return failure('busy','Hay otra colocación en curso.');
   if(typeof apply!=='function')return failure('adapter-missing','No se pudo abrir la colocación del mecanismo.');
   try{
    const blocked=availability(tx.recipeId);if(blocked)return blocked;
    const price=readPrice(tx.recipeId),balance=hooks.getBalance?.()??0;
    if(price!==tx.price)return failure('price-changed','El precio cambió. Cancela y revisa la compra antes de confirmar.');
    if(!Number.isSafeInteger(balance)||balance<0||tx.price>balance-reservedCurrency(token))return failure('currency-missing','El saldo disponible cambió. Revisa la compra antes de confirmar.');
    const check=validatePlan(tx,hooks.getRecipe?.(tx.recipeId),hooks.getInventory?.()||[]);
    if(!check.ok){tx.status='failed';return {...check,token};}
    committing=true;tx.status='committing';
    let result;
    try{result=apply(view(tx));}catch(error){result={ok:false,message:'No se pudo colocar el elemento. La reserva sigue disponible para reintentar.'};}
    if(result&&typeof result.then==='function'){
     // Never retry an asynchronous callback whose side effects are unknown.
     tx.status='failed';return failure('async-unsupported','La colocación no pudo confirmarse de forma segura. Revisa la escena antes de reintentar.');
    }
    if(result?.ok!==true){tx.status='prepared';return failure(result?.code||'placement-rejected',result?.message||result?.error||'El destino no es válido. Elige otro punto o cancela.',{token});}
    tx.status='committed';tx.receipt={...(validId(result.receiptId)?{id:result.receiptId}:{}),message:typeof result.message==='string'?result.message:'Colocación confirmada.'};
    return {ok:true,...view(tx)};
   }catch(error){if(tx.status==='committing')tx.status='prepared';return failure('adapter-error','No se pudo comprobar la compra. La reserva sigue disponible.');}
   finally{committing=false;}
  }
  function snapshot(){const active=pending();return {version:VERSION,reservedIds:active.flatMap(tx=>tx.ids),reservedMatter:active.reduce((sum,tx)=>sum+tx.matter,0),reservedCurrency:active.reduce((sum,tx)=>sum+tx.price,0),transactions:[...transactions.values()].map(view)};}
  function serialize(){return {version:VERSION,sessionId:prefix,serial,transactions:[...transactions.values()].map(view)};}
  function restore(saved){
   if(committing)return failure('busy','No se puede cargar durante una colocación.');
   if(!saved||saved.version!==VERSION||saved.sessionId!==prefix||!Number.isSafeInteger(saved.serial)||saved.serial<0||!Array.isArray(saved.transactions))return failure('save-invalid','Las reservas guardadas no son válidas.');
   const restored=new Map(),restoredRequests=new Map();let highest=0,cancelled=0;
   for(const source of saved.transactions){
    const tx=source&&clone(source),suffix=typeof tx?.token==='string'&&tx.token.startsWith(prefix+':')?Number(tx.token.slice(prefix.length+1)):NaN;
    if(!tx||!Number.isSafeInteger(suffix)||suffix<1||restored.has(tx.token)||!validId(tx.recipeId)||!['prepared','committing','committed','cancelled','failed'].includes(tx.status)||!Array.isArray(tx.assignments)||!Array.isArray(tx.ids)||tx.ids.length!==tx.assignments.length||!Number.isFinite(tx.matter)||tx.matter<0||!Number.isSafeInteger(tx.price)||tx.price<0)return failure('save-invalid','Una reserva guardada está incompleta.');
    if(tx.requestKey!==undefined&&(typeof tx.requestKey!=='string'||!tx.requestKey.trim()||restoredRequests.has(tx.requestKey)))return failure('save-invalid','Una solicitud guardada está duplicada.');
    const ids=new Set(),keys=new Set();let matter=0;
    for(let i=0;i<tx.assignments.length;i++){const part=tx.assignments[i];if(!validId(part?.id)||ids.has(part.id)||!validId(part.key)||keys.has(part.key)||part.id!==tx.ids[i]||!SHAPES.includes(part.shape)||!validWeight(part.weight))return failure('save-invalid','Las piezas de una reserva guardada no son válidas.');ids.add(part.id);keys.add(part.key);matter+=part.weight;}
    if(Math.abs(matter-tx.matter)>EPSILON*Math.max(1,matter,tx.matter)||!['pieces','equipment','knowledge'].includes(tx.materialMode)||tx.materialMode==='pieces'&&!tx.ids.length||tx.materialMode!=='pieces'&&tx.ids.length)return failure('save-invalid','La materia de la reserva guardada no coincide.');
    if(tx.status==='committed'&&(!tx.receipt||typeof tx.receipt.message!=='string'))return failure('save-invalid','Falta el recibo de una compra confirmada.');
    if(tx.status==='prepared'||tx.status==='committing'){tx.status='cancelled';cancelled++;}
    delete tx.fingerprint;restored.set(tx.token,tx);if(tx.requestKey!==undefined)restoredRequests.set(tx.requestKey,tx.token);highest=Math.max(highest,suffix);
   }
   if(highest>saved.serial)return failure('save-invalid','La secuencia de reservas guardadas está incompleta.');
   transactions.clear();requests.clear();for(const [key,value]of restored)transactions.set(key,value);for(const [key,value]of restoredRequests)requests.set(key,value);serial=saved.serial;
   return {ok:true,cancelled};
  }
  return {quote,prepare,commit,cancel,reservedIds,snapshot,serialize,restore};
 }
 return Object.freeze({VERSION,catalogue:()=>clone(CATALOGUE),glossary:()=>clone(GLOSSARY),materialSummary,stock,plan,validatePlan,createSession,eligible,formatMatter,describeMaterials});
});
