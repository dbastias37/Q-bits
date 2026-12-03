// The pocket owns each unit. Cells move references to whole stacks.
(function(root){
  'use strict';
  function create(doc,rules,actions){
    const byId=id=>doc.getElementById(id);
    function element(tag,cls){
      const el=doc.createElement(tag);el.className=cls;return el;
    }
    const name=rules.pocketName;
    const bar=byId('farm-pocket'),hand=byId('pocket-hand'),caption=byId('pocket-equipped-name');
    const place=byId('farm-pocket-place'),stow=byId('pocket-stow'),open=byId('pocket-open');
    const hint=byId('pocket-assign-hint'),empty=byId('pocket-empty'),free=byId('pocket-unequip');
    const detail=byId('pocket-inspect-model'),detailName=byId('pocket-inspect-name');
    const reducedMotion=root.matchMedia('(prefers-reduced-motion: reduce)');
    let pocket=rules.newPocket(),counts={},equipped=null,chosen=null,inspected=null,placing=false,panelOpen=false,labels={};
    let drag=null,suppressClick=null;
    const cells=new Map(),pictures=new Map();
    const live=element('canvas','pocket-live-model');
    live.width=live.height=192;live.setAttribute('aria-hidden','true');
    let renderer,appearance,cargoColor,lastKind=null,lastTime=-Infinity;
    function render(kind,angle){
      if(renderer===undefined)renderer=actions.createRenderer(live);
      if(!renderer)return false;
      renderer(kind,angle,cargoColor);return true;
    }
    // Each material is rendered once for all its cells. Only the hand or the
    // inventory inspector needs a moving camera-space view between changes.
    function picture(kind){
      if(pictures.has(kind))return pictures.get(kind);
      if(!render(kind,0))return null;
      const copy=element('canvas','pocket-picture');
      copy.width=copy.height=96;
      copy.getContext('2d').drawImage(live,0,0,96,96);
      pictures.set(kind,copy);lastKind=null;
      return copy;
    }
    function paint(view,kind){
      view.hidden=!kind;
      if(!kind){view.dataset.kind='';return;}
      const source=picture(kind);
      if(!source)return;
      if(view.dataset.kind===kind&&view.picture===source)return;
      view.dataset.kind=kind;view.picture=source;
      view.width=view.height=source.width;
      view.getContext('2d').drawImage(source,0,0);
    }
    function inspectedKind(){
      return [chosen,inspected,equipped,...pocket.reserve,...pocket.slots].find(kind=>counts[kind])||null;
    }
    function draw(){
      const kind=panelOpen?inspectedKind():!hand.hidden?equipped:null;
      if(!kind){lastKind=null;return;}
      const host=panelOpen?detail:hand,time=performance.now();
      if(live.parentNode!==host){host.append(live);lastKind=null;}
      if(lastKind===kind&&(reducedMotion.matches||time-lastTime<50))return;
      const angle=reducedMotion.matches?0:.26*Math.sin(time/2500);
      if(render(kind,angle)){lastKind=kind;lastTime=time;}
    }
    function updateDetail(){
      const kind=inspectedKind();
      detail.hidden=!kind;detailName.hidden=!kind;empty.hidden=!!kind;hint.hidden=!kind;
      if(kind){
        const unit=kind==='qbit'&&pocket.qbits[0]?.mood?.name;
        detailName.textContent=(unit?name(kind)+' · '+unit:name(kind))+' ×'+counts[kind];
      }
      hint.textContent=chosen?name(chosen)+' · Elige una casilla de destino.':'Arrastra la pila a otra casilla o toca el origen y el destino.';
      free.disabled=!equipped;
    }
    function cellName(area,index){
      return (area==='slots'?'Barra rápida':'Mochila')+', casilla '+(index+1);
    }
    function paintCells(list){
      for(const cell of list){
        const {area,index,button,view,quantity,label}=cell,kind=pocket[area][index];
        paint(view,kind);
        quantity.textContent=kind?String(counts[kind]):'';
        if(label)label.textContent=kind?name(kind):'';
        const title=cellName(area,index)+', '+(kind?name(kind)+' ×'+counts[kind]:'vacía');
        button.title=title;button.setAttribute('aria-label',title);
        button.dataset.filled=String(!!kind);
        button.dataset.equipped=String(!!kind&&kind===equipped);
        button.setAttribute('aria-pressed',String(!!kind&&kind===(label?chosen:equipped)));
      }
    }
    function updateTablet(){
      paintCells(reserve);paintCells(bindings);updateDetail();
    }
    function clickCell(cell){
      if(suppressClick===cell){suppressClick=null;return;}
      const {area,index}=cell,kind=pocket[area][index];
      if(chosen){
        const source=chosen;chosen=null;
        if(source!==kind)actions.move(source,area,index);
      }else if(kind){
        chosen=kind;inspected=kind;
        if(area==='slots')actions.equip(kind);
      }
      updateTablet();draw();
    }
    function targetAt(event){
      const button=doc.elementFromPoint(event.clientX,event.clientY)?.closest('button');
      return cells.get(button)||null;
    }
    function markTarget(cell){
      if(drag.target===cell)return;
      if(drag.target)delete drag.target.button.dataset.drop;
      drag.target=cell;
      if(cell)cell.button.dataset.drop='true';
    }
    function endDrag(){
      if(!drag)return;
      const {cell,ghost,id}=drag;
      markTarget(null);drag=null;ghost?.remove();
      delete cell.button.dataset.dragging;
      if(cell.button.hasPointerCapture?.(id))cell.button.releasePointerCapture(id);
    }
    function bindDrag(cell){
      const {button,area,index}=cell;
      button.addEventListener('pointerdown',event=>{
        if(drag||event.button!==0)return;
        suppressClick=null;
        const kind=pocket[area][index];if(!kind)return;
        drag={cell,kind,id:event.pointerId,x:event.clientX,y:event.clientY,ghost:null,target:null};
        button.setPointerCapture?.(event.pointerId);
      });
      button.addEventListener('pointermove',event=>{
        if(!drag||drag.id!==event.pointerId||drag.cell!==cell)return;
        if(!drag.ghost){
          if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<5)return;
          chosen=null;inspected=drag.kind;updateTablet();
          const ghost=element('div','pocket-drag-ghost'),view=element('canvas','pocket-model'),amount=element('b','pocket-quantity');
          ghost.setAttribute('aria-hidden','true');paint(view,drag.kind);amount.textContent=String(counts[drag.kind]);
          ghost.append(view,amount);doc.body.append(ghost);drag.ghost=ghost;
          button.dataset.dragging='true';
        }
        drag.ghost.style.left=event.clientX+'px';drag.ghost.style.top=event.clientY+'px';
        markTarget(targetAt(event));event.preventDefault();
      });
      button.addEventListener('pointerup',event=>{
        if(!drag||drag.id!==event.pointerId||drag.cell!==cell)return;
        const {ghost,kind}=drag;
        const target=ghost?targetAt(event):null;
        endDrag();
        if(!ghost)return;
        suppressClick=cell;
        if(target&&target!==cell&&pocket[area][index]===kind)actions.move(kind,target.area,target.index);
        updateTablet();event.preventDefault();
      });
      for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,event=>{
        if(drag?.id===event.pointerId){suppressClick=cell;endDrag();}
      });
    }
    function makeCells(container,area,size,tablet){
      return Array.from({length:size},(_,index)=>{
        const button=element('button','pocket-slot'),key=element('kbd','pocket-key');
        const view=element('canvas','pocket-model'),quantity=element('span','pocket-quantity');
        button.type='button';button.hidden=false;view.setAttribute('aria-hidden','true');
        key.textContent=String(index+1);key.hidden=area!=='slots';
        button.append(key,view,quantity);
        const label=tablet?element('span','pocket-item-name'):null;
        const cell={area,index,button,view,quantity,label};container.append(button);
        if(tablet){
          button.append(label);cells.set(button,cell);
          button.addEventListener('click',()=>clickCell(cell));
          for(const type of ['pointerenter','focus'])button.addEventListener(type,()=>{
            if(!drag&&pocket[area][index]){inspected=pocket[area][index];updateDetail();draw();}
          });
          bindDrag(cell);
        }else button.addEventListener('click',()=>actions.equip(pocket.slots[index]));
        return cell;
      });
    }
    const slots=makeCells(byId('farm-pocket-items'),'slots',rules.hotbarSize,false);
    const reserve=makeCells(byId('pocket-stacks'),'reserve',rules.reserveSize,true);
    const bindings=makeCells(byId('pocket-bindings'),'slots',rules.hotbarSize,true);
    function actionLabels(){
      place.textContent=equipped==='tube'?'Trazar tubería':placing==='draft'?labels.stow+' · Rellenar':labels.place+' · Colocar';
      place.title=placing==='draft'?'Coloca todas las unidades trazadas':placing?'Coloca una unidad de la pila':labels.plan+' · Abrir el plano de construcción';
      stow.textContent=placing?'Cancelar':labels.stow+' · Guardar';
      stow.title=placing?'Descartar el plano y guardar la pila':'Guardar una unidad · '+labels.stow+' | Recoger varias · mantén '+labels.sweep+' y pasa la mira';
    }
    live.addEventListener('webglcontextlost',event=>{event.preventDefault();renderer=null;lastKind=null;});
    live.addEventListener('webglcontextrestored',()=>{
      renderer=undefined;pictures.clear();paintCells(slots);if(panelOpen)updateTablet();draw();
    });
    return {
      draw,
      visibility(visible,showHand,openPanel,preview){
        if(placing!==preview){placing=preview;actionLabels();}
        if(bar.hidden===visible)bar.hidden=!visible;
        if(hand.hidden===showHand)hand.hidden=!showHand;
        if(panelOpen!==openPanel){
          endDrag();chosen=null;inspected=null;suppressClick=null;panelOpen=openPanel;
          if(panelOpen)updateTablet();
        }
      },
      update(next,amounts,controls,style){
        if(appearance!==style){appearance=style;pictures.clear();lastKind=null;}
        if(cargoColor!==next.cargos?.[0]?.color){
          cargoColor=next.cargos?.[0]?.color;pictures.delete('cargo');lastKind=null;
        }
        pocket=next;labels=controls;counts=amounts;equipped=counts[pocket.selected]?pocket.selected:null;
        if(!counts[chosen])chosen=null;
        if(drag&&pocket[drag.cell.area][drag.cell.index]!==drag.kind)endDrag();
        paintCells(slots);
        caption.textContent=equipped?name(equipped):'Manos libres';
        place.hidden=!equipped;actionLabels();
        open.querySelector('kbd').textContent=labels.inventory;
        open.title='Inventario · '+labels.inventory;open.setAttribute('aria-label',open.title);
        empty.textContent='Mantén '+labels.sweep+' y pasa la mira por Q-bits, minerales o cargas de 1 u para guardarlos. También puedes usar '+labels.stow+' o '+labels.pickup+'.';
        if(panelOpen)updateTablet();
      }
    };
  }
  root.QBitsInventoryView={create};
})(typeof globalThis!=='undefined'?globalThis:this);
