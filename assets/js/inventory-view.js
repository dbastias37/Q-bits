// The quick bar, tablet and held preview share the same lightweight model.
// Its six faces are presentation only. Equipping never enters the physics world.
(function(root){
  'use strict';
  function create(doc,rules,actions){
    const byId=id=>doc.getElementById(id);
    const element=(tag,cls)=>{const el=doc.createElement(tag);el.className=cls;return el;};
    const name=kind=>kind==='qbit'?'Q-bit':rules.ores[kind].name;
    const bar=byId('farm-pocket'),hand=byId('pocket-hand'),caption=byId('pocket-equipped-name');
    const place=byId('farm-pocket-place'),stow=byId('pocket-stow'),open=byId('pocket-open');
    const hint=byId('pocket-assign-hint'),empty=byId('pocket-empty'),free=byId('pocket-unequip');
    let layout=[],counts={},equipped=null,chosen=null,placing=false,labels={};
    const reducedMotion=root.matchMedia('(prefers-reduced-motion: reduce)');
    function model(){
      const view=element('span','pocket-model'),solid=element('span','pocket-solid');
      view.setAttribute('aria-hidden','true');view.append(solid);
      for(let i=0;i<6;i++)solid.append(element('i','pocket-face'));
      return view;
    }
    function paint(view,kind){
      view.hidden=!kind;
      if(!kind||view.dataset.kind===kind)return;
      view.dataset.kind=kind;
      view.dataset.finish=kind==='qbit'?'graphite':rules.ores[kind].glass?'glass':'metal';
      view.style.setProperty('--ore',kind==='qbit'?'#323a3c':rules.ores[kind].color);
    }
    const heldModel=model();hand.append(heldModel);
    function makeSlots(list,assigning){
      return Array.from({length:rules.hotbarSize},(_,i)=>{
        const button=element('button','pocket-slot'),key=element('kbd','pocket-key');
        const view=model(),quantity=element('span','pocket-quantity');
        button.type='button';key.textContent=String(i+1);
        button.append(key,view,quantity);list.append(button);
        button.addEventListener('click',()=>{
          if(assigning&&chosen)actions.assign(chosen,i);
          else actions.equip(layout[i]||null);
        });
        return {button,view,quantity};
      });
    }
    const slots=makeSlots(byId('farm-pocket-items'),false);
    const bindings=makeSlots(byId('pocket-bindings'),true);
    const stacks=rules.pocketKinds.map(kind=>{
      const button=element('button','pocket-stack'),view=model(),label=element('span','pocket-stack-name');
      const quantity=element('b','pocket-stack-count'),where=element('small','pocket-location');
      button.type='button';paint(view,kind);label.textContent=name(kind);
      button.append(view,label,quantity,where);byId('pocket-stacks').append(button);
      button.addEventListener('click',()=>{chosen=kind;updateTablet();});
      return {kind,button,quantity,where};
    });
    function updateSlots(list,assigning){
      list.forEach(({button,view,quantity},i)=>{
        const kind=layout[i],occupied=!!counts[kind];
        paint(view,occupied?kind:null);
        quantity.textContent=occupied?String(counts[kind]):'';
        button.dataset.filled=String(occupied);
        button.setAttribute('aria-pressed',String(occupied&&equipped===kind));
        const item=occupied?name(kind)+' ×'+counts[kind]:'vacía';
        const label='Casilla '+(i+1)+' · '+item+(assigning&&chosen?' · asignar '+name(chosen):'');
        button.setAttribute('aria-label',label);button.title=label;
      });
    }
    function updateTablet(){
      for(const {kind,button,quantity,where} of stacks){
        button.hidden=!counts[kind];if(button.hidden)continue;
        quantity.textContent='×'+counts[kind];
        const slot=layout.indexOf(kind);
        where.textContent=slot<0?'En reserva':'Casilla '+(slot+1);
        button.setAttribute('aria-pressed',String(chosen===kind));
      }
      hint.textContent=chosen?'Elige la casilla para equipar '+name(chosen)+'.':'Elige una pila y después su casilla.';
      empty.hidden=stacks.some(({kind})=>counts[kind]>0);
      free.disabled=!equipped;
      updateSlots(bindings,true);
    }
    function actionLabels(){
      place.textContent=placing?labels.confirm+' · Colocar':labels.place+' · Plano';
      stow.textContent=placing?'Cancelar':labels.stow+' · Guardar';
      stow.title=placing?'Guardar sin colocar':'Guardar el cubo o mineral que llevas o al que apuntas';
    }
    let wasOpen=false;
    return {
      visibility(visible,showHand,panelOpen,preview){
        if(placing!==preview){placing=preview;actionLabels();}
        if(bar.hidden===visible)bar.hidden=!visible;
        if(hand.hidden===showHand)hand.hidden=!showHand;
        if(panelOpen!==wasOpen){chosen=null;wasOpen=panelOpen;if(panelOpen)updateTablet();}
      },
      update(pocket,amounts,controls){
        const previous=counts,previousKind=equipped;
        labels=controls;layout=pocket.slots;counts=amounts;equipped=counts[pocket.selected]?pocket.selected:null;
        if(!counts[chosen])chosen=null;
        updateSlots(slots,false);paint(heldModel,equipped);
        caption.textContent=equipped?name(equipped):'Manos libres';
        place.hidden=!equipped;actionLabels();
        if(!bar.hidden&&!reducedMotion.matches){
          layout.forEach((kind,i)=>{
            if(kind&&counts[kind]>(previous[kind]||0))slots[i].view.animate?.(
              [{transform:'translateY(3px) scale(.8)'},{transform:'translateY(-2px) scale(1.12)'},{transform:'none'}],260);
          });
          if(equipped&&equipped!==previousKind)hand.animate?.(
            [{transform:'translateY(12px)',opacity:.3},{transform:'none',opacity:1}],170);
        }
        open.querySelector('kbd').textContent=labels.inventory;
        open.title='Inventario · '+labels.inventory;open.setAttribute('aria-label',open.title);
        empty.textContent='Apunta a un Q-bit suelto y usa '+labels.stow+' para guardarlo, o recoge material del condensador.';
        if(wasOpen)updateTablet();
      }
    };
  }
  root.QBitsInventoryView={create};
})(typeof globalThis!=='undefined'?globalThis:this);
