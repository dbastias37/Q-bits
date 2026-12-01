/* Embedded tablet catalogue. Inspecting and rotating only draw recipe geometry;
 * preparing delegates a reservation to the game, never a catalogue copy. */
(function(root,factory){
 'use strict';const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.QBitsMissionWorkshopPanel=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(global){
 'use strict';
 const CATEGORIES=[['all','Todo'],['transport','Cintas'],['energy','Energía'],['production','Producción'],['equipment','Equipo'],['plans','Planos']];
 let instance=0;
 const vector=value=>Array.isArray(value)?value.slice():[value?.x,value?.y,value?.z];
 const finiteVector=(value,n)=>Array.isArray(value)&&value.length===n&&value.every(Number.isFinite);
 const copy=value=>JSON.parse(JSON.stringify(value));
 function rotate(point,q){
  const [x,y,z]=point,[qx,qy,qz,qw]=q,tx=2*(qy*z-qz*y),ty=2*(qz*x-qx*z),tz=2*(qx*y-qy*x);
  return [x+qw*tx+qy*tz-qz*ty,y+qw*ty+qz*tx-qx*tz,z+qw*tz+qx*ty-qy*tx];
 }
 function validMesh(mesh){
  return !!mesh&&Array.isArray(mesh.vertices)&&mesh.vertices.length>0&&mesh.vertices.length<=100000&&mesh.vertices.every(v=>finiteVector(v,3))&&Array.isArray(mesh.faces)&&mesh.faces.length>0&&mesh.faces.length<=100000&&mesh.faces.every(face=>Array.isArray(face)&&face.length>=3&&face.every(i=>Number.isSafeInteger(i)&&i>=0&&i<mesh.vertices.length));
 }
 function meshFromRecord(record,getProfile){
  if(typeof getProfile!=='function')return null;
  const groups=record?.groups|| (Array.isArray(record?.parts)?[{parts:record.parts}]:null);if(!Array.isArray(groups))return null;
  const vertices=[],faces=[],colors=[];
  try{
   for(const [index,group]of groups.entries())for(const part of group.parts){
    if(!finiteVector(part.p,3)||!finiteVector(part.q,4))return null;
    const source=getProfile(part.shape),profile={vertices:source?.vertices?.map(vector),faces:source?.faces};if(!validMesh(profile))return null;
    const norm=Math.hypot(...part.q);if(norm<1e-9)return null;const q=part.q.map(n=>n/norm),offset=vertices.length;
    for(const point of profile.vertices)vertices.push(rotate(point,q).map((n,i)=>n+part.p[i]));
    for(const face of profile.faces){faces.push(face.map(i=>i+offset));colors.push(part.battery?[70,167,128]:part.shape==='coupler'?[120,159,166]:index===0?[108,132,144]:[156,179,185]);}
   }
  }catch(error){return null;}
  const mesh={vertices,faces,colors};return validMesh(mesh)?mesh:null;
 }
 function meshFromBoxes(parts){
  if(!Array.isArray(parts)||!parts.length)return null;
  const vertices=[],faces=[],colors=[],boxFaces=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];
  for(const part of parts){
   if(!finiteVector(part.p,3)||!finiteVector(part.q,4)||!finiteVector(part.half,3)||part.half.some(n=>n<=0))return null;
   const offset=vertices.length,norm=Math.hypot(...part.q);if(norm<1e-9)return null;
   const [x,y,z]=part.half,q=part.q.map(n=>n/norm);
   for(const point of [[-x,-y,-z],[x,-y,-z],[x,-y,z],[-x,-y,z],[-x,y,-z],[x,y,-z],[x,y,z],[-x,y,z]])vertices.push(rotate(point,q).map((n,i)=>n+part.p[i]));
   for(const face of boxFaces){faces.push(face.map(i=>i+offset));colors.push(part.color?.slice(0,3)||[.65,.78,.8]);}
  }
  return {vertices,faces,colors};
 }
 function drawPreview(canvas,mesh,orbit={yaw:-.65,pitch:.55}){
  const ctx=canvas?.getContext?.('2d');if(!ctx)return false;
  const width=600,height=330;canvas.width=width;canvas.height=height;ctx.clearRect(0,0,width,height);
  if(!validMesh(mesh)){
   ctx.fillStyle='#b4d3d9';ctx.font='15px system-ui, sans-serif';ctx.textAlign='center';ctx.fillText('Selecciona un diseño para examinarlo',width/2,height/2);return false;
  }
  const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
  for(const point of mesh.vertices)for(let i=0;i<3;i++){low[i]=Math.min(low[i],point[i]);high[i]=Math.max(high[i],point[i]);}
  const center=low.map((value,i)=>(value+high[i])/2),yaw=Number.isFinite(orbit.yaw)?orbit.yaw:-.65,pitch=Number.isFinite(orbit.pitch)?orbit.pitch:.55,cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const vertices=mesh.vertices.map(point=>{const [x,y,z]=point.map((n,i)=>n-center[i]),xx=x*cy+z*sy,zz=-x*sy+z*cy;return [xx,y*cp-zz*sp,y*sp+zz*cp];});
  let spanX=0,spanY=0;for(const [x,y]of vertices){spanX=Math.max(spanX,Math.abs(x));spanY=Math.max(spanY,Math.abs(y));}
  const scale=Math.min((width-88)/(2*spanX||1),(height-64)/(2*spanY||1)),project=point=>[width/2+point[0]*scale,height/2-point[1]*scale];
  ctx.strokeStyle='rgba(142,221,221,.09)';ctx.lineWidth=1;
  for(let x=36;x<width;x+=33){ctx.beginPath();ctx.moveTo(x,16);ctx.lineTo(x,height-16);ctx.stroke();}
  for(let y=16;y<height;y+=33){ctx.beginPath();ctx.moveTo(25,y);ctx.lineTo(width-25,y);ctx.stroke();}
  const ordered=mesh.faces.map((face,index)=>({face,index,depth:face.reduce((sum,i)=>sum+vertices[i][2],0)/face.length})).sort((a,b)=>a.depth-b.depth);
  for(const {face,index}of ordered){
   const a=vertices[face[0]],b=vertices[face[1]],c=vertices[face[2]],u=b.map((n,i)=>n-a[i]),v=c.map((n,i)=>n-a[i]),normal=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...normal)||1;
   const light=.60+.28*Math.max(0,(-.35*normal[0]+.65*normal[1]+.7*normal[2])/length),color=mesh.colors?.[index]||mesh.color||[120,174,181];
   const rgb=color.slice(0,3).map(n=>Math.round(Math.max(0,Math.min(255,n*(color.every(v=>v<=1)?255:1)*light))));
   ctx.beginPath();face.forEach((i,j)=>{const p=project(vertices[i]);if(j)ctx.lineTo(...p);else ctx.moveTo(...p);});ctx.closePath();ctx.fillStyle='rgb('+rgb.join(',')+')';ctx.fill();ctx.strokeStyle='rgba(16,43,52,.56)';ctx.lineWidth=.65;ctx.stroke();
  }
  return true;
 }
 function create(hooks={}){
  const host=hooks.root,document=host?.ownerDocument||global.document,model=hooks.model||global.QBitsMissionWorkshop;
  if(!host||!document?.createElement)throw new Error('Mission workshop needs a tablet container.');
  const id='mission-workshop-'+(++instance),elements={},listeners=[];let selected=null,filter='all',opened=true,destroyed=false,busy=false,lastModel=null,lastSnapshot={},orbit={yaw:-.65,pitch:.55},drag=null,previewMesh=null;
  const el=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
  const bind=(node,event,callback)=>{node.addEventListener(event,callback);listeners.push([node,event,callback]);};
  const button=(text,className)=>{const node=el('button',className,text);node.type='button';return node;};
  const shell=el('section','mission-workshop');shell.id=id;shell.setAttribute('aria-label','Tienda y planos de la misión');
  const header=el('header','mission-shop-header'),title=el('h3','mission-shop-title','Taller de la misión'),mission=el('span','mission-shop-mission');header.append(title,mission);
  const balances=el('dl','mission-shop-balances');
  function balance(name,label){const box=el('div','mission-shop-balance '+name),term=el('dt','',label),value=el('dd',''),note=el('small','');box.append(term,value,note);balances.append(box);elements[name]={box,value,note};}
  balance('matter','Materia disponible');balance('currency','Dodecaedros');
  const guide=el('p','mission-shop-intro','Elige un mecanismo y confirma dónde colocarlo. La tienda entrega el módulo armado con tu materia disponible.');
  const filters=el('div','mission-shop-filters');filters.setAttribute('role','group');filters.setAttribute('aria-label','Filtrar elementos');
  const grid=el('div','mission-shop-grid'),catalogue=el('div','mission-shop-catalogue'),list=el('div','mission-shop-items');list.setAttribute('role','group');list.setAttribute('aria-label','Elementos de la misión');catalogue.append(list);
  const detail=el('section','mission-shop-detail'),kind=el('p','mission-shop-kind'),heading=el('h4','mission-shop-heading'),description=el('p','mission-shop-description');heading.id=id+'-detail';detail.setAttribute('aria-labelledby',heading.id);
  const figure=el('figure','mission-shop-figure'),canvas=el('canvas','mission-shop-preview'),caption=el('figcaption','mission-shop-caption','Arrastra para girar. También puedes usar las flechas del teclado.');canvas.tabIndex=0;canvas.setAttribute('role','img');canvas.setAttribute('aria-describedby',id+'-preview-help');caption.id=id+'-preview-help';
  const rotateControls=el('div','mission-shop-rotate'),left=button('Girar a la izquierda'),right=button('Girar a la derecha'),reset=button('Restablecer vista');left.setAttribute('aria-label','Girar vista previa a la izquierda');right.setAttribute('aria-label','Girar vista previa a la derecha');rotateControls.append(left,right,reset);figure.append(canvas,caption,rotateControls);
  const facts=el('dl','mission-shop-facts'),help=el('p','mission-shop-help'),reason=el('p','mission-shop-reason'),actions=el('div','mission-shop-actions'),prepare=button('Preparar plano','mission-shop-prepare'),ask=button('Preguntar al Q-bit','mission-shop-ask');reason.id=id+'-reason';prepare.setAttribute('aria-describedby',reason.id);actions.append(prepare,ask);
  const feedback=el('p','mission-shop-feedback');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');feedback.setAttribute('aria-atomic','true');
  detail.append(kind,heading,description,figure,facts,help,reason,actions,feedback);grid.append(catalogue,detail);
  const manual=el('details','mission-shop-manual'),summary=el('summary','','Manual · productos, energía y planos'),terms=el('dl','mission-shop-terms');manual.append(summary,terms);
  shell.append(header,balances,guide,filters,grid,manual);host.append(shell);
  const itemButtons=new Map(),filterButtons=new Map();
  function note(message,error=false){feedback.textContent=message;feedback.dataset.error=String(error);}
  function available(item){return !!item&&item.allowed===true&&!(item.kind==='knowledge'&&item.owned);}
  function inspect(itemId,snapshot){const base=(snapshot.items||[]).find(item=>item.id===itemId)||{};return {...base,...(hooks.inspect?.(itemId,snapshot)||{}),id:itemId};}
  function redraw(){const hasGeometry=drawPreview(canvas,previewMesh,orbit);canvas.setAttribute('aria-label',hasGeometry?'Vista previa de '+(lastModel?.title||'la receta')+'. Usa las flechas para girar.':'Vista previa no disponible para este elemento');canvas.tabIndex=hasGeometry?0:-1;for(const control of [left,right,reset])control.disabled=!hasGeometry;caption.textContent=hasGeometry?'Arrastra para girar. También puedes usar las flechas del teclado.':lastModel?.previewNote||'El diseño se prepara en la escena al seleccionar este elemento.';}
  function rotateBy(yaw,pitch=0){orbit.yaw+=yaw;orbit.pitch=Math.max(-1.2,Math.min(1.2,orbit.pitch+pitch));redraw();}
  function select(itemId,{focus=false}={}){if(!lastSnapshot.items?.some(item=>item.id===itemId))return false;selected=itemId;orbit={yaw:-.65,pitch:.55};note('');render();if(focus)canvas.focus?.({preventScroll:true});return true;}
  function addFact(label,value){const row=el('div','mission-shop-fact');row.append(el('dt','',label),el('dd','',value));facts.append(row);}
  function render(){
   if(destroyed||!opened)return;
   let snapshot;
   try{snapshot=hooks.snapshot?.()||{};}catch(error){prepare.disabled=true;note('No se pudo leer el catálogo. Vuelve a abrir la tableta para reintentar.',true);return;}
   snapshot={...snapshot,items:Array.isArray(snapshot.items)?snapshot.items:[]};lastSnapshot=snapshot;mission.textContent=snapshot.missionLabel||'';
   const format=model?.formatMatter||(value=>String(value??0));
   elements.matter.value.textContent=format(snapshot.matter??0)+' u';elements.matter.note.textContent=snapshot.reservedMatter?'Reservadas: '+format(snapshot.reservedMatter)+' u':'Las piezas conservan su materia';
   elements.currency.box.hidden=snapshot.currencyVisible===false;elements.currency.value.textContent=String(snapshot.currency??0);elements.currency.note.textContent=snapshot.reservedCurrency?'Reservados: '+snapshot.reservedCurrency:'Saldo global';
   const shown=snapshot.items.filter(item=>filter==='all'||item.category===filter);
   if(!shown.some(item=>item.id===selected))selected=shown[0]?.id??null;
   for(const [category,control]of filterButtons){control.setAttribute('aria-pressed',String(category===filter));control.hidden=category!=='all'&&!snapshot.items.some(item=>item.category===category);}
   const active=document.activeElement?.dataset?.missionItem;list.replaceChildren();itemButtons.clear();
   for(const item of shown){
    const control=button('','mission-shop-item');control.dataset.missionItem=item.id;control.setAttribute('aria-pressed',String(item.id===selected));control.append(el('strong','',item.title||item.id));
    const label=item.subtitle||({mechanism:'Montar con tus piezas',adaptation:'Adaptar en la mesa',equipment:'Equipo de misión',knowledge:'Aprender diseño'}[item.kind]||'Ver diseño');control.append(el('span','',label));
    if(item.locked)control.append(el('small','','Todavía no disponible'));
    // Rebuilt choice nodes own these listeners; they are collected with the node.
    control.addEventListener('click',()=>select(item.id));list.append(control);itemButtons.set(item.id,control);
   }
   if(active&&itemButtons.has(active))itemButtons.get(active).focus?.({preventScroll:true});
   if(!selected){lastModel=null;previewMesh=null;heading.textContent='Catálogo en preparación';description.textContent='El Q-bit te indicará qué puedes utilizar en esta etapa.';kind.textContent='';help.textContent='';reason.textContent='';facts.replaceChildren();prepare.disabled=true;redraw();return;}
   let item;try{item=inspect(selected,snapshot);}catch(error){lastModel=null;prepare.disabled=true;note('No se pudo revisar este diseño. Selecciona otro o pide ayuda al Q-bit.',true);return;}lastModel=item;
   kind.textContent={mechanism:'Mecanismo listo',adaptation:'Trabajo en la mesa',equipment:'Equipo de misión',knowledge:'Conocimiento reutilizable'}[item.kind]||'Diseño';heading.textContent=item.title||selected;description.textContent=item.description||'';help.textContent=item.help||'';
   const needs=item.needs||(item.record&&model?.materialSummary(item.record));
   previewMesh=validMesh(item.preview)?item.preview:item.record?meshFromRecord(item.record,hooks.getProfile):null;redraw();facts.replaceChildren();
   if(needs?.ok){addFact('Material',model?.describeMaterials?.(needs)||needs.count+' piezas');if(needs.materialMode==='pieces')addFact('Materia del montaje',format(needs.matter)+' u · '+needs.count+(needs.count===1?' pieza':' piezas'));}
   else if(item.materialLabel)addFact('Material',item.materialLabel);
   if(snapshot.currencyVisible!==false&&Number.isSafeInteger(item.price))addFact('Precio',item.price?item.price+' dodecaedros':item.kind==='knowledge'?'Recompensa de misión':'Incluido en la misión');
   for(const fact of item.facts||[])if(Array.isArray(fact)&&fact.length===2)addFact(String(fact[0]),String(fact[1]));
   if(item.missing?.length)addFact('Falta material',item.missing.map(part=>part.count+' × '+({cube:'cubo',coupler:'enganche',pyramid:'pirámide',tetra:'tetraedro'}[part.shape]||part.shape)+' de '+format(part.weight)+' u').join(' · '));
   reason.textContent=item.owned&&item.kind==='knowledge'?'Ya conoces este plano. Cada montaje sigue necesitando material.':item.reason||item.message||(available(item)?'Prepara el plano y confirma su destino en la escena.':'El Q-bit te indicará cómo habilitar este elemento.');reason.dataset.error=String(!available(item)&&!item.owned);
   prepare.disabled=busy||!available(item);prepare.textContent=busy?'Preparando…':item.owned&&item.kind==='knowledge'?'Plano aprendido':item.prepareLabel||({equipment:'Preparar colocación',adaptation:'Ir a la mesa',knowledge:'Preparar compra'}[item.kind]||'Preparar plano');
   const manualOpen=manual.open;terms.replaceChildren();for(const term of snapshot.glossary||model?.glossary?.()||[]){if(term.id==='currency'&&snapshot.currencyVisible===false)continue;terms.append(el('dt','',term.title),el('dd','',term.text));}manual.open=manualOpen;
  }
  for(const [category,label]of CATEGORIES){const control=button(label);filterButtons.set(category,control);bind(control,'click',()=>{filter=category;note('');render();});filters.append(control);}
  bind(left,'click',()=>rotateBy(-Math.PI/8));bind(right,'click',()=>rotateBy(Math.PI/8));bind(reset,'click',()=>{orbit={yaw:-.65,pitch:.55};redraw();});
  bind(canvas,'keydown',event=>{const key=event.key||event.code;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(key)||!previewMesh)return;event.preventDefault();event.stopPropagation?.();if(key==='Home')orbit={yaw:-.65,pitch:.55};else rotateBy(key==='ArrowLeft'?-.15:key==='ArrowRight'?.15:0,key==='ArrowUp'?.10:key==='ArrowDown'?-.10:0);if(key==='Home')redraw();});
  bind(canvas,'pointerdown',event=>{if(!previewMesh||event.button!==undefined&&event.button!==0)return;drag={id:event.pointerId,x:event.clientX,y:event.clientY};canvas.setPointerCapture?.(event.pointerId);event.stopPropagation?.();});
  bind(canvas,'pointermove',event=>{if(!drag||drag.id!==event.pointerId)return;rotateBy((event.clientX-drag.x)*.01,(event.clientY-drag.y)*.008);drag.x=event.clientX;drag.y=event.clientY;event.preventDefault();event.stopPropagation?.();});
  const release=event=>{if(drag&&drag.id===event.pointerId){drag=null;if(canvas.hasPointerCapture?.(event.pointerId))canvas.releasePointerCapture?.(event.pointerId);}};
  bind(canvas,'pointerup',release);bind(canvas,'pointercancel',release);bind(canvas,'lostpointercapture',()=>{drag=null;});
  bind(ask,'click',()=>{if(!selected||destroyed)return;try{hooks.onHelp?.(selected);}catch(error){note('Puedes llamar al Q-bit desde la ayuda de la misión.',true);}});
  bind(prepare,'click',async()=>{
   if(busy||destroyed||!opened||!selected||!available(lastModel))return;
   const itemId=selected;let current;try{current=inspect(itemId,hooks.snapshot?.()||{});}catch(error){note('No se pudo comprobar el diseño. Inténtalo de nuevo.',true);return;}
   if(!available(current)){render();note(current.reason||current.message||'El material disponible cambió. Revisa el diseño.',true);return;}
   busy=true;prepare.disabled=true;prepare.textContent='Preparando…';let result;
   try{result=await hooks.prepare?.(itemId);}catch(error){result={ok:false,message:'No se pudo preparar el plano. Tu material sigue en la escena.'};}
   busy=false;if(destroyed)return;render();note(result?.message||(result?.ok?'Plano preparado. Elige su destino en la escena; puedes cancelar para liberar el material.':'No se pudo preparar. Revisa las piezas disponibles.'),!result?.ok);
  });
  function destroy(){destroyed=true;drag=null;for(const [node,event,callback]of listeners)node.removeEventListener?.(event,callback);shell.remove?.();itemButtons.clear();}
  render();
  return {refresh:render,select,show(){opened=true;shell.hidden=false;render();},hide(){opened=false;shell.hidden=true;drag=null;},destroy,get isOpen(){return opened&&!destroyed;},get selected(){return selected;},get model(){return lastModel?copy(lastModel):null;},get orbit(){return {...orbit};}};
 }
 return Object.freeze({create,drawPreview,meshFromRecord,meshFromBoxes,validMesh});
});
