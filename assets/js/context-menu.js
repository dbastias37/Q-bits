/* The game supplies executable leaves and explicit category paths. Only the open
   branch owns DOM nodes, including on touch where it occupies the parent's space. */
window.QBitsContextMenu = (() => {
  'use strict';
  const categories = {
    select:'Seleccionar', operate:'Operar', configure:'Configurar', split:'Separar',
    store:'Guardar', build:'Construir', move:'Mover', contents:'Contenido',
    selection:'Piezas seleccionadas', rotate:'Rotación', side:'Lado móvil',
    extract:'Retirar', power:'Alimentación', timing:'Intervalo', inspect:'Mecanismo'
  };
  const icons = {
    select:'M4 3l6 15 2-6 6-2z', operate:'M6 4l11 6-11 6z',
    configure:'M3 5h5m4 0h5M3 14h9m4 0h1M8 2v6m5 3v6',
    split:'M10 17V9M10 10L4 4m0 5V4h5m1 6l6-6m-5 0h5v5',
    store:'M3 7h14v10H3zM2 3h16v4H2zm5 7h6',
    build:'M10 2l7 4v8l-7 4-7-4V6zm0 8l7-4m-7 4L3 6m7 4v8',
    move:'M2 10h16m-4-4l4 4-4 4M6 6l-4 4 4 4',
    contents:'M2 5h6l2 2h8v10H2z', inspect:'M2 5h6l2 2h8v10H2z',
    power:'M11 2L5 11h5l-1 7 7-10h-6z', rotate:'M16 7a7 7 0 1 0 1 6m-5-6h5V2',
    selection:'M3 3h5v5H3zm9 0h5v5h-5zM3 12h5v5H3zm9 0h5v5h-5z',
    extract:'M3 12v5h14v-5M10 13V3m-4 4l4-4 4 4', side:'M3 4h14v12H3zm7 0v12',
    timing:'M10 3a7 7 0 1 0 .1 0M10 6v5l3 2',
    help:'M10 2a8 8 0 1 0 .1 0M8 7a2 2 0 1 1 3 2c-1 1-1 2-1 3m0 2v.2',
    style:'M3 15l1-4L13 2l4 4-9 9-5 1zm8-11l4 4'
  };
  const storageKey='qbits.context-menu.v1';
  const defaultInks={graphite:'#f2f5f7',glass:'#20303c'};
  const choices={
    mode:[['icons','Con iconos'],['text','Solo texto']],
    font:[['normal','Normal'],['robot','Robótica'],['bold','Negrita']],
    theme:[['graphite','Plomo'],['glass','Vidrio blanco']]
  };
  function loadAppearance() {
    let saved;
    try { saved=JSON.parse(localStorage.getItem(storageKey)); } catch {}
    const out={inks:{...defaultInks},size:100};
    for(const [key,options] of Object.entries(choices))
      out[key]=options.some(([id])=>id===saved?.[key])?saved[key]:options[0][0];
    if(Number.isFinite(saved?.size))out.size=Math.max(80,Math.min(140,saved.size));
    for(const key of Object.keys(defaultInks))
      if(/^#[0-9a-f]{6}$/i.test(saved?.inks?.[key]))out.inks[key]=saved.inks[key];
    return out;
  }
  const appearance=loadAppearance();
  const byId=id=>document.getElementById(id);
  const make=(tag,cls,text)=>{
    const el=document.createElement(tag);el.className=cls;el.hidden=false;
    if(text!==undefined)el.textContent=text;
    return el;
  };
  function icon(id){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',icons[id]);svg.append(path);return svg;
  }
  function button(label,cls,action,symbol){
    const el=make('button',cls,label);el.type='button';
    if(symbol)el.prepend?.(icon(symbol));
    if(action)el.addEventListener('click',action);
    return el;
  }
  function tree(items){
    const root=[];
    for(const item of items){
      let list=root;
      for(const key of item.path?.split('/')||[]){
        let branch=list.find(node=>node.category===key);
        if(!branch){branch={category:key,label:categories[key],children:[]};list.push(branch);}
        list=branch.children;
      }
      list.push(item);
    }
    return root;
  }
  const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));
  let session=null,hoverTimer=0,hoverTarget=null;
  function stopHover(){clearTimeout(hoverTimer);hoverTimer=0;hoverTarget=null;}
  function hoverAfter(event,el,delay,action){
    if(event.pointerType!=='mouse'||!session||session.touch||hoverTarget===el)return;
    stopHover();hoverTarget=el;hoverTimer=setTimeout(action,delay);
  }
  function trim(level) {
    stopHover();
    while(session.layers.length>level+1){
      const child=session.layers.pop();child.trigger.setAttribute('aria-expanded','false');child.panel.remove();
    }
  }
  function close(){
    if(!session)return;
    byId('context-dismiss').hidden=true;trim(0);
    const root=session.layers[0];root.panel.hidden=false;
    if(session.prefix==='command')root.list.replaceChildren();
    byId(session.prefix+'-footer').replaceChildren();session=null;
  }
  function paint(){
    const host=session.host,skin=appearance.theme;
    host.dataset.theme=skin;host.dataset.menuMode=appearance.mode;host.dataset.font=appearance.font;
    host.style.setProperty('--ctx-ink',appearance.inks[skin]);
    host.style.setProperty('--ctx-size',14*appearance.size/100+'px');
    host.style.setProperty('--ctx-width',Math.round(236*appearance.size/100)+'px');
  }
  function layout(){
    if(!session||session.host.hidden||!session.anchor)return;
    const {layers,host,anchor}=session;
    const bounds=byId('context-bounds').getBoundingClientRect(),vv=window.visualViewport;
    const x0=Math.max(bounds.left,vv?.offsetLeft||0),y0=Math.max(bounds.top,vv?.offsetTop||0);
    const x1=Math.min(bounds.right,(vv?.offsetLeft||0)+(vv?.width||window.innerWidth));
    const y1=Math.min(bounds.bottom,(vv?.offsetTop||0)+(vv?.height||window.innerHeight));
    host.style.setProperty('--ctx-max-width',Math.max(1,x1-x0)+'px');
    host.style.setProperty('--ctx-max-height',Math.max(1,y1-y0)+'px');
    for(const layer of layers)layer.panel.hidden=false;
    const w=layers[0].panel.offsetWidth;
    const slots=session.touch||x1-x0<550?1:Math.max(1,Math.floor((x1-x0)/w));
    const visible=Math.min(slots,layers.length),first=layers.length-visible;
    const side=anchor.x<(x0+x1)/2?1:-1;host.dataset.direction=slots>1&&side===-1?'left':'right';
    // Slide the cascade just enough to fit the next column. Each visible
    // parent still has its own column at either edge of the viewport.
    const start=clamp(anchor.x+(side===1?14:-14-visible*w),x0,x1-visible*w);
    const rootX=start+(side===1?0:(visible-1)*w);
    let y=clamp(anchor.y-16,y0,y1-layers[first].panel.offsetHeight);
    host.style.left=rootX+'px';host.style.top=y+'px';session.width=w;
    for(let i=0;i<layers.length;i++){
      const layer=layers[i];layer.panel.hidden=i<first;
      if(i<=0||i<first)continue;
      if(i>first)y=clamp(layer.trigger.getBoundingClientRect().top-4,y0,y1-layer.panel.offsetHeight);
      layer.panel.style.left=rootX+side*(i-first)*w+'px';layer.panel.style.top=y+'px';
    }
  }
  function back(){
    if(!session||session.layers.length<2)return false;
    const end=session.layers.length-1,trigger=session.layers[end].trigger;
    trim(end-1);layout();trigger.focus({preventScroll:true});return true;
  }
  function openBranch(level,trigger,label,build,focus=false){
    if(!session)return;
    if(session.layers[level+1]?.trigger===trigger){if(focus)session.layers[level+1].first?.focus();return;}
    trim(level);
    const panel=make('section','context-pane context-flyout');
    panel.setAttribute('aria-label',label);panel.id='context-level-'+(level+1);
    const up=button(label,'context-back',back);up.setAttribute('aria-label','Volver desde '+label);
    const list=make('div','context-list');
    panel.append(up,list);session.host.append(panel);
    trigger.setAttribute('aria-expanded','true');trigger.setAttribute('aria-controls',panel.id);
    const layer={panel,list,trigger};session.layers.push(layer);
    panel.addEventListener('pointerenter',stopHover);
    build(list,level+1);
    layer.first=list.querySelector('button:not(:disabled),select,input')||up;
    layout();if(focus)layer.first.focus({preventScroll:true});
  }
  function bindBranch(el,level,label,build,hover=true){
    el.setAttribute('aria-haspopup','true');el.setAttribute('aria-expanded','false');
    const show=focus=>openBranch(level,el,label,build,focus);
    el.addEventListener('click',()=>show(true));
    // Reflow under a stationary cursor (for example while scaling the menu)
    // can fire pointerenter. Only real movement should change the open branch.
    if(hover)el.addEventListener('pointermove',e=>{
      if(session?.layers[level+1]?.trigger!==el)hoverAfter(e,el,140,()=>show(false));
    });
    el.addEventListener('pointerleave',stopHover);
  }
  function render(list,items,level){
    for(const item of items){
      const label=(item.caption||item.label).replace(/…$/,'');
      const current=session,el=button(label,'context-row',null,item.category||item.icon);
      el.disabled=!!item.disabled;
      if(item.children){
        el.dataset.branch=item.category||item.label;
        if(!el.disabled)bindBranch(el,level,label,(box,depth)=>render(box,typeof item.children==='function'?item.children():item.children,depth));
      }else{
        el.dataset.action=item.label;
        el.addEventListener('click',()=>{if(!el.disabled&&session===current&&current.layers[level]?.list===list)session.run(item);});
        el.addEventListener('pointermove',e=>{
          if(session?.layers.length>level+1)hoverAfter(e,el,215,()=>{trim(level);layout();});
        });
        el.addEventListener('pointerleave',stopHover);
      }
      list.append(el);
    }
    list.onscroll=()=>{if(session?.layers.length>level+1){trim(level);layout();}};
  }
  function editor(list){
    list.classList.add('context-editor');
    const field=(label,control)=>{
      const row=make('label','context-field'),name=make('span','',label);
      row.append(name,control);list.append(row);
    };
    function save(){
      paint();layout();
      try{localStorage.setItem(storageKey,JSON.stringify(appearance));}catch{}
    }
    const color=make('input','');color.setAttribute('aria-label','Color del texto');color.type='color';color.value=appearance.inks[appearance.theme];
    for(const [key,label] of [['mode','Presentación'],['font','Tipografía'],['theme','Fondo']]){
      const select=make('select','');select.setAttribute('aria-label',label);
      for(const [id,name] of choices[key]){const opt=make('option','',name);opt.value=id;select.append(opt);}
      select.value=appearance[key];field(label,select);
      select.addEventListener('change',()=>{appearance[key]=select.value;color.value=appearance.inks[appearance.theme];save();});
    }
    const range=make('input',''),size=make('span','context-range'),output=make('output','',appearance.size+' %');
    range.setAttribute('aria-label','Tamaño');range.type='range';range.min='80';range.max='140';range.step='5';range.value=String(appearance.size);
    size.append(range,output);field('Tamaño',size);
    range.addEventListener('input',()=>{appearance.size=Number(range.value);output.textContent=appearance.size+' %';save();});
    const setColor=value=>{appearance.inks[appearance.theme]=value;color.value=value;save();};
    field('Color del texto',color);color.addEventListener('input',()=>setColor(color.value));
    const palette=make('div','context-palette');
    for(const [name,value] of [['Calipso','#00ffd5'],['Lima','#bdff36'],['Fucsia','#ff64e0']]){
      const swatch=button('','context-swatch',()=>setColor(value));swatch.style.setProperty('--swatch',value);
      swatch.title=name;swatch.setAttribute('aria-label','Neón '+name.toLowerCase());palette.append(swatch);
    }
    palette.append(button('Automático','context-auto',()=>setColor(defaultInks[appearance.theme])));
    list.append(palette);
  }
  function open(prefix,title,items,run,onClose,status=''){
    close();
    const host=byId(prefix+'-menu'),panel=byId(prefix+'-pane'),list=byId(prefix+'-actions');
    const heading=byId(prefix+'-title'),footer=byId(prefix+'-footer');
    const notes=items?.filter(i=>i.note).map(i=>i.label)||[];
    if(status)notes.unshift(status);
    session={prefix,host,run,onClose,layers:[{panel,list}],touch:window.matchMedia('(pointer: coarse)').matches};
    paint();host.hidden=false;panel.hidden=false;byId('context-dismiss').hidden=false;heading.textContent=title;
    if(items){list.replaceChildren();render(list,tree(items.filter(i=>!i.note)),0);}
    footer.replaceChildren();
    const help=button('Ayuda','context-tool',null,'help'),style=button('Apariencia','context-tool',null,'style');
    footer.append(help,style);
    bindBranch(help,0,'Ayuda',box=>{
      for(const note of [...notes,session.touch?'Toca una categoría para abrirla. Usa Volver para subir un nivel.':'Pasa el mouse por una categoría. También puedes usar las flechas y Enter.']){
        box.append(make('p','context-note',note));
      }
    },false);
    bindBranch(style,0,'Apariencia',editor,false);
    host.tabIndex=-1;host.focus({preventScroll:true});
  }
  function navigate(e){
    if(!session||session.host.hidden)return false;
    const code=e.code,target=e.target||document.activeElement,layer=session.layers[session.layers.length-1];
    if(code==='Escape'){const deeper=back();if(!deeper)session.onClose();window.QBitsUIAudio?.play(deeper?'ui-back':'ui-close');return true;}
    if(['INPUT','SELECT','TEXTAREA'].includes(target?.tagName))return false;
    const nodes=Array.from(layer.panel.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')).filter(n=>n.getClientRects().length);
    const current=nodes.indexOf(target);
    if(code==='ArrowLeft'){if(back())window.QBitsUIAudio?.play('ui-back');return true;}
    if(code==='ArrowRight'&&target?.getAttribute?.('aria-haspopup')){window.QBitsUIAudio?.forwardControl(target);target.click();return true;}
    if(['ArrowUp','ArrowDown','Home','End'].includes(code)&&nodes.length){
      const next=code==='Home'?0:code==='End'?nodes.length-1:((current<0&&code==='ArrowUp'?0:current)+(code==='ArrowUp'?-1:1)+nodes.length)%nodes.length;
      nodes[next].focus();if(next!==current)window.QBitsUIAudio?.play('context-hover');return true;
    }
    if(code==='Tab'&&nodes.length&&(e.shiftKey?current<=0:current===nodes.length-1)){nodes[e.shiftKey?nodes.length-1:0].focus();return true;}
    return false;
  }
  byId('context-dismiss').addEventListener('click',()=>session?.onClose());
  window.addEventListener('resize',layout);
  window.visualViewport?.addEventListener('resize',layout);
  window.visualViewport?.addEventListener('scroll',layout);
  return {open,close,back,navigate,position(point){if(session){session.anchor=point;layout();}},get width(){return session?.width||0;}};
})();
