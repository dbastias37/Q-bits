/* The tablet presents one offer per product. Its host owns inventory, currency and delivery. */
(function(root){
 'use strict';
 const categories=['Mecanismos','Cubos','Equipo','Mejoras','Planos'];
 const descriptions={
  cube:'Unidad básica de construcción. Une sus caras para formar una estructura o adáptala en la mesa.',
  tetra:'T-bit de base triangular. Su punta y sus caras permiten formar aspas y piezas inclinadas.',
  pyramid:'T-bit de base cuadrada. Su base se une a una cara del cubo y sus laterales permiten construir en ángulo.',
  coupler:'Enganche mecánico. Al enfrentar dos puntas se puede montar un eje de giro.',
  rotor:'Dos enganches enfrentados forman un eje. Selecciona el lado móvil y conecta energía para hacerlo girar.',
  cutter:'Emisor de corte. Monta dos emisores enfrentados en el mismo mecanismo para cortar la pieza que atraviesa el haz.',
  sensor:'Detecta contacto, proximidad, movimiento o peso. Elige el modo y el mecanismo que recibirá la señal.',
  gripper:'Pinza que sujeta piezas por la cara de agarre. Configura su carga antes de iniciar el recorrido.',
  propeller:'Dos T-bits giran sobre un enganche. Acopla la hélice al chasis y alimenta el conjunto para volar.',
  drone:'Chasis con hélice y batería. Activa la batería y asigna un recorrido desde los controles de vuelo.',
  arm:'La muñeca busca una pieza compatible en la cuadrícula de A. Ajusta la carga de la pinza y marca B para la entrega.',
  'servo-pivot':'Articulación que gira sobre el eje del pivote. Define su ángulo y velocidad en Mecanismos.',
  'servo-hinge':'Articulación de flexión. Controla los límites y la velocidad para usarla como rodilla.',
  assembler:'Acopla dos cubos que llegan por entradas distintas y entrega el par por su salida.',
  'conveyor-straight':'Sus rodillos llevan la carga en línea recta. Alinea la salida con la entrada del siguiente tramo y conecta energía.',
  'conveyor-left':'Desvía la carga hacia la izquierda. Une sus puertos a otros tramos y alimenta los rodillos.',
  'conveyor-right':'Desvía la carga hacia la derecha. Une sus puertos a otros tramos y alimenta los rodillos.',
  'crawler-chassis':'Cuatro rotores sobre un chasis de seis cubos. Fabrica huinchas en la aplanadora. Con clic derecho en una rueda, elige Calcular cinta de oruga y tiende los tramos por debajo.',
  'linear-rail':'Guía recta de tres Q-bits. Instálala en vertical u horizontal y une más tramos en B.',
  'rail-carriage':'Cubo móvil que encaja en una guía. Su cara exterior admite una bandeja o la base de un brazo.',
  'charging-rack':'Instala la columna en el suelo. Tiende un cable desde el depósito encendido al puerto trasero. Apunta a una bahía y pulsa E para insertar o retirar una batería apagada de su nivel. El clic derecho permite ampliar cada bahía.',
  'power-reservoir':'Reserva externa de 180.000 J. Conecta su salida a una máquina mediante un cable y enciende el depósito.',
  'tube-kit':'Equipa los módulos y coloca la entrada, los tramos y la salida en la sala. La toma aspira cubos sueltos y los expulsa al otro lado. Mantén Alt sobre una boca para seguir el viaje.',
  workshop:'Estación de fabricación. Colócala en el suelo y apoya los cubos sobre la mesa para trabajar con E.',
  shelf:'Sus compartimentos guardan mecanismos completos. Las piezas conservan su identidad, conexiones y energía.',
  'mineral-shelf':'Acopio mural de minerales con quince compartimentos. Puedes asignarlo como destino de los transportistas.',
  'tread-press':'Instala un diamante como punta del pistón. Cada Q-bit produce cuatro caras. Une hasta cuatro cubos por tira y tómala con la mano desde la ranura.',
  condenser:'Módulo mural con cuatro encajes. Inserta cuatro Q-bits para producir minerales y recógelos de la bandeja.',
  'delivery-hub':'Bandeja de pared que recibe pedidos. Configura el producto y la cantidad de cada tanda.',
  'ceiling-feeder':'Emite piezas a un ritmo configurable. Instálala en una pared o sobre el recorrido de una cinta.',
  cargo:'Cuerpo de carga que puede transportar un equipo de Q-bits.',
  cooler:'Estación de enfriamiento. Deja los cubos sobre la bandeja para que recuperen su disposición de trabajo.'
 };
 function description(key){
  if(key.startsWith('battery-'))return 'Reserva externa de '+key.slice(-1)+(key.endsWith('1')?' celda.':' celdas.')+' Acóplala al mecanismo y actívala para suministrar energía.';
  if(key.startsWith('cable-'))return 'Conductor formado con Q-bits. Desenróllalo desde la salida de una fuente hasta la entrada de una máquina.';
  return descriptions[key]||'Diseño guardado por el jugador. Sus uniones y configuraciones se recuperan al montarlo.';
 }
 function category(key){
  if(['cube','tetra','pyramid','coupler','gripper','cutter','sensor','cargo'].includes(key))return 'Cubos';
  if(/^(charging-rack$|tube-kit$|battery-|cable-|power-|workshop$|shelf$|mineral-|tread-press$|condenser$|cooler$|ceiling-|delivery-)/.test(key))return 'Equipo';
  return 'Mecanismos';
 }
 function supply(key){
  if(['workshop','power-reservoir'].includes(key))return 1;
  if(key==='delivery-hub')return 6;
  if(['condenser','assembler','arm','drone'].includes(key))return 4;
  return category(key)==='Cubos'?64:16;
 }
 function price(key,count){
  if(['workshop','mineral-shelf'].includes(key))return 0;
  if(key==='power-reservoir')return 24;
  if(key==='shelf')return 8;
  if(key==='cutter'||key==='sensor')return 5;
  return Math.max(1,Math.ceil(Math.sqrt(count||4)));
 }
 const ordering={
  Mecanismos:['arm','conveyor-straight','drone','rotor','assembler','servo-pivot','conveyor-left','propeller','conveyor-right','servo-hinge'],
  Cubos:['cube','sensor','cutter','coupler','tetra','pyramid','gripper','cargo'],
  Equipo:['workshop','shelf','tube-kit','battery-1','condenser','tread-press','charging-rack','power-reservoir','delivery-hub','ceiling-feeder','mineral-shelf']
 };
 function create(doc,hooks){
  const by=id=>doc.getElementById(id),filters=by('catalog-filters'),list=by('catalog-entries'),detail=by('store-detail'),message=by('store-feedback');
  const page=by('page-catalog'),pendingArt=new WeakMap();
  const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
    const img=entry.target;observer.unobserve(img);
    const draw=pendingArt.get(img);if(draw)img.src=draw();pendingArt.delete(img);
   }
  }):null;
  let filter='Mecanismos',selected=null,snapshot=null,destination='room',busy=false;
  const make=(tag,cls,text)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
  const button=(cls,label)=>{const el=make('button',cls,label);el.type='button';return el;};
  function cost(value){const node=make('span','store-cost','Costo: '+value+' '),icon=make('img');icon.src='assets/dodecaedro.svg';icon.alt='dodecaedros';node.append(icon);return node;}
  function art(item){const frame=make('span','store-art'),img=make('img');if(typeof item.image==='function'&&observer){pendingArt.set(img,item.image);observer.observe(img);}
   else img.src=typeof item.image==='function'?item.image():item.image;
   img.alt='';img.draggable=false;img.decoding='async';frame.append(img);if(item.swatch)frame.style.setProperty('--swatch',item.swatch);return frame;}
  function options(item){return item.destinations||[];}
  function destinationFor(item){const choices=options(item);return (choices.find(v=>v.id===destination&&!v.reason)||choices.find(v=>!v.reason)||choices[0])?.id;}
  function availability(item){return item.reason||options(item).find(v=>v.id===destinationFor(item))?.reason||'';}
  function purchase(item,event){
   if(busy)return;
   busy=true;
   try{
    const result=hooks.buy(item.id,destinationFor(item),item);
    root.QBitsUIAudio?.feedback(event,result.ok?(result.sound||'ui-confirm'):'ui-error');
    if(hooks.visible())refresh();
    message.textContent=result.message||'';
   }finally{busy=false;}
  }
  function inspect(item,jump=false,choose=false){
   selected=item.id;for(const tile of list.children)tile.dataset.selected=String(tile.dataset.offer===selected);
   if(jump)page.dataset.inspecting='true';
   if(observer)for(const img of detail.querySelectorAll('img'))observer.unobserve(img);
   detail.replaceChildren();detail.dataset.plan=String(item.category==='Planos');
   const title=make('h3','store-detail-title',item.title);title.tabIndex=-1;
   const description=make('p','store-description',item.description),facts=make('dl','store-facts');
   function fact(label,value){const line=make('div');line.append(make('dt','',label),make('dd','',String(value)));facts.append(line);}
   fact('Piezas',item.count);if(item.material)fact('Requiere',item.material);fact('Stock',item.stockText||item.stock);
   const reason=make('p','store-reason',availability(item));
   const back=button('store-back','‹ Volver a los artículos');
   back.dataset.uiSound='ui-back';back.addEventListener('click',()=>{page.dataset.inspecting='false';list.querySelector?.('[data-selected=true] .store-inspect')?.focus();});
   detail.append(back,art(item),title,description,reason,facts);
   if(options(item).length){
    const label=make('label','store-destination','Entregar en'),select=make('select');select.setAttribute('aria-label','Destino de la compra');
    for(const choice of options(item)){const opt=make('option','',choice.name);opt.value=choice.id;opt.disabled=!!choice.reason;select.append(opt);}
    select.value=destinationFor(item);select.addEventListener('change',()=>{destination=select.value;renderItems();});label.append(select);detail.append(label);
   }
   const buy=button('store-buy store-detail-buy',options(item).length>1?'Confirmar compra':item.action||'Comprar');buy.disabled=!!availability(item);buy.setAttribute('aria-label',(item.action||'Comprar')+' '+item.title);buy.dataset.uiSound='handled';buy.addEventListener('click',event=>purchase(item,event));
   detail.append(cost(item.price),buy);
   if(jump){detail.scrollTop=0;(choose?detail.querySelector?.('select')||title:title).focus({preventScroll:true});}
  }
  function renderItems(){
   const shown=snapshot.items.filter(p=>p.category===filter),order=ordering[filter];
   if(order){
    const rank=item=>{const i=order.indexOf(item.key);return i<0?order.length:i;};
    shown.sort((a,b)=>rank(a)-rank(b));
   }
   if(!shown.some(p=>p.id===selected))selected=(shown.find(p=>p.preferred)||shown[0])?.id;
   observer?.disconnect();list.replaceChildren();
   for(const item of shown){
    const tile=make('article','store-tile');tile.dataset.offer=item.id;tile.dataset.plan=String(filter==='Planos');
    const see=button('store-inspect');see.setAttribute('aria-label','Ver ficha de '+item.title);
    see.append(art(item),make('span','store-name',item.title));see.addEventListener('click',()=>inspect(item,true));
    const stock=make('span','store-stock',item.stockText||'Stock '+item.stock);
    const buy=button('store-buy',item.action||'Comprar');buy.dataset.creation=item.id;buy.disabled=!!availability(item);buy.title=availability(item)||item.title;
    buy.setAttribute('aria-label',(item.action||'Comprar')+' '+item.title);buy.dataset.uiSound='handled';buy.addEventListener('click',event=>{
     if(options(item).length>1){inspect(item,true,true);root.QBitsUIAudio?.feedback(event,'ui-forward');return;}
     inspect(item);purchase(item,event);
    });
    tile.append(see,stock,cost(item.price),buy);list.append(tile);
   }
   const current=shown.find(p=>p.id===selected);
   if(current)inspect(current);else{detail.replaceChildren();list.append(make('p','store-empty','Sin artículos disponibles en esta categoría.'));}
  }
  function refresh(next){
   if(next){filter=next;selected=null;list.scrollTop=0;page.dataset.inspecting='false';}snapshot=hooks.snapshot(filter);
   const available=categories.filter(c=>snapshot.categories.includes(c));
   if(!available.includes(filter)){filter=available[0];snapshot=hooks.snapshot(filter);}
   filters.replaceChildren();
   for(const name of available){
    const tab=button('store-filter',name);tab.setAttribute('aria-pressed',String(name===filter));tab.addEventListener('click',()=>{message.textContent='';refresh(name);});filters.append(tab);
   }
   by('store-context').textContent=snapshot.context;renderItems();
  }
  return {refresh,open(next){page.dataset.inspecting='false';message.textContent='';refresh(next);},get category(){return filter;}};
 }
 root.QBitsTabletStore=Object.freeze({categories,category,description,supply,price,create});
})(typeof globalThis==='object'?globalThis:this);
