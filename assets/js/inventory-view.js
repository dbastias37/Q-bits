// The pocket owns each unit. Cells move references to whole stacks.
(function(root){
  'use strict';
  function create(doc,rules,actions){
    const byId=id=>doc.getElementById(id);
    function element(tag,cls){
      const el=doc.createElement(tag);el.className=cls;return el;
    }
    const name=kind=>kind?.startsWith('family-')?(actions.describe(kind)?.name||'Familia'):rules.pocketName(kind);
    const bar=byId('farm-pocket'),hand=byId('pocket-hand'),caption=byId('pocket-equipped-name');
    const place=byId('farm-pocket-place'),stow=byId('pocket-stow'),open=byId('pocket-open');
    const hint=byId('pocket-assign-hint'),empty=byId('pocket-empty'),free=byId('pocket-unequip');
    const detail=byId('pocket-inspect-model'),detailName=byId('pocket-inspect-name');
    const reducedMotion=root.matchMedia('(prefers-reduced-motion: reduce)');
    let pocket=rules.newPocket(),counts={},equipped=null,chosen=null,inspected=null,placing=false,panelOpen=false,labels={};
    const organizer=byId('pocket-organizer'),container=byId('pocket-container'),transfers=byId('pocket-transfers');
    const compartments=byId('pocket-compartments'),contents=byId('pocket-contents'),status=byId('pocket-transfer-status');
    const withdraw=byId('pocket-withdraw'),deposit=byId('pocket-deposit'),whole=byId('pocket-whole');
    const members=byId('pocket-members'),memberList=byId('pocket-member-list'),familyAction=byId('pocket-family-action');
    let storage=null,selectedRow=null,drag=null,suppressClick=null;
    const compartmentButtons=[],rowButtons=new Map();
    const kindAt=cell=>cell.area==='contents'?cell.key:cell.area==='compartments'?null:pocket[cell.area][cell.index];
    const rowFor=key=>storage?.rows.find(row=>row.key===key);
    const cells=new Map(),pictures=new Map();
    const live=element('canvas','pocket-live-model');
    live.width=live.height=192;live.setAttribute('aria-hidden','true');
    let renderer,appearance,cargoColor,lastKind=null,lastTime=-Infinity;
    function render(kind,angle,moving=false){
      if(renderer===undefined)renderer=actions.createRenderer(live);
      if(!renderer)return false;
      renderer(kind,angle,cargoColor,moving);return true;
    }
    // Each material is rendered once for all its cells. Only the hand or the
    // inventory inspector needs a moving camera-space view between changes.
    function picture(kind){
      if(pictures.has(kind))return pictures.get(kind);
      if(!render(kind,0))return null;
      const copy=element('canvas','pocket-picture');
      copy.width=copy.height=96;
      copy.getContext('2d').drawImage(live,0,0,96,96);
      if(kind.startsWith('family-'))copy.familyColor=actions.describe(kind)?.color;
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
      const kind=panelOpen?(storage?null:inspectedKind()):!hand.hidden?equipped:null;
      if(!kind){lastKind=null;return;}
      const host=panelOpen?detail:hand,time=performance.now();
      if(live.parentNode!==host){host.append(live);lastKind=null;}
      if(lastKind===kind&&(reducedMotion.matches||time-lastTime<50))return;
      const angle=reducedMotion.matches?0:.26*Math.sin(time/2500);
      if(render(kind,angle,true)){lastKind=kind;lastTime=time;}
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
      if(storage)deposit.disabled=!storage.canDeposit||!chosen||(chosen==='tube'||chosen?.startsWith('wincha-'));
    }
    function showMembers(){
      const detail=rowFor(selectedRow)?.detail;
      members.hidden=!detail?.length;
      memberList.replaceChildren();
      if(detail&&members.open)for(const line of detail){
        const li=element('li','');li.textContent=line;memberList.append(li);
      }
    }
    function chooseRow(key){
      selectedRow=key;
      for(const [id,cell] of rowButtons)cell.button.setAttribute('aria-pressed',String(id===key));
      withdraw.disabled=!rowFor(key);
      withdraw.dataset.uiSound=key==='qbit'?'handled':'ui-click';
      showMembers();
    }
    function updateStorage(next){
      const changed=storage?.owner!==next?.owner||storage?.index!==next?.index;
      if(changed){endDrag();selectedRow=null;members.open=false;suppressClick=null;}
      if(storage?.owner!==next?.owner){chosen=null;inspected=null;whole.checked=false;}
      storage=next;
      organizer.dataset.exchange=String(!!next);container.hidden=!next;transfers.hidden=!next||next.readOnly;
      status.hidden=!next?.message;status.textContent=next?.message||'';
      if(!next){for(const cell of rowButtons.values())cells.delete(cell.button);rowButtons.clear();contents.replaceChildren();return;}
      byId('pocket-container-title').textContent=next.title;
      byId('pocket-container-count').textContent=next.subtitle;
      compartments.hidden=!next.cells;
      if(next.cells){
        for(const [index,slot] of next.cells.entries()){
          let button=compartmentButtons[index];
          if(!button){
            button=element('button','');button.type='button';button.hidden=false;
            button.append(element('small',''),element('span',''));compartments.append(button);compartmentButtons.push(button);
            cells.set(button,{area:'compartments',index,button});
            button.addEventListener('click',()=>actions.selectCell(index));
          }
          button.children[0].textContent=String(index+1);button.children[1].textContent=slot.count?'×'+slot.count:'';
          const title='Compartimento '+(index+1)+' · '+(slot.count?slot.label+' ×'+slot.count:'Vacío');
          button.title=title;button.setAttribute('aria-label',title);
          button.style.gridColumn=slot.col;button.style.gridRow=slot.row+' / span 2';
          button.setAttribute('aria-pressed',String(index===next.index));
        }
      }
      const keys=new Set(next.rows.map(row=>row.key));
      for(const [key,cell] of rowButtons)if(!keys.has(key)){
        if(drag?.cell===cell)endDrag();
        cells.delete(cell.button);rowButtons.delete(key);cell.button.remove();
      }
      for(const row of next.rows){
        let cell=rowButtons.get(row.key);
        if(!cell){
          const button=element('button','');button.type='button';button.hidden=false;
          cell={area:'contents',key:row.key,button};contents.append(button);
          rowButtons.set(row.key,cell);cells.set(button,cell);
          button.addEventListener('click',()=>chooseRow(row.key));bindDrag(cell);
        }
        cell.button.textContent=row.name+' ×'+row.count;
      }
      chooseRow(keys.has(selectedRow)?selectedRow:next.rows[0]?.key||null);
      if(!next.rows.length)byId('pocket-container-count').textContent+=' · Vacío';
      familyAction.hidden=!next.familyAction;familyAction.textContent=next.familyAction;
      byId('pocket-shelf-family').hidden=!next.inspect;
      deposit.disabled=!next.canDeposit||!chosen||(chosen==='tube'||chosen?.startsWith('wincha-'));
    }
    members.addEventListener('toggle',showMembers);
    familyAction.addEventListener('click',()=>actions.familyAction());
    byId('pocket-shelf-family').addEventListener('click',()=>actions.inspectStoredFamily());
    byId('pocket-container-close').addEventListener('click',()=>actions.closeStorage());
    withdraw.addEventListener('click',()=>actions.transfer('withdraw',selectedRow,whole.checked));
    deposit.addEventListener('click',()=>actions.transfer('deposit',chosen,whole.checked));
    function moveBetween(source,kind,target){
      if(source.area==='contents'){
        if(target.area==='reserve'||target.area==='slots')actions.transfer('withdraw',kind,whole.checked,target);
      }else if(target.area==='compartments'||target.area==='contents'){
        const all=whole.checked;
        if(target.area==='compartments'&&storage.index!==target.index)actions.selectCell(target.index);
        actions.transfer('deposit',kind,all);
      }else actions.move(kind,target.area,target.index);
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
      if(kind?.startsWith('family-')&&(!storage||chosen===kind)&&actions.openFamily(kind))return;
      if(storage&&kind){
        chosen=kind;inspected=kind;
      }else if(chosen){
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
        const kind=kindAt(cell);if(!kind)return;
        drag={cell,kind,id:event.pointerId,x:event.clientX,y:event.clientY,ghost:null,target:null};
        button.setPointerCapture?.(event.pointerId);
      });
      button.addEventListener('pointermove',event=>{
        if(!drag||drag.id!==event.pointerId||drag.cell!==cell)return;
        if(!drag.ghost){
          if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<5)return;
          chosen=null;inspected=drag.kind;updateTablet();
          const ghost=element('div','pocket-drag-ghost'),view=element('canvas','pocket-model'),amount=element('b','pocket-quantity');
          ghost.setAttribute('aria-hidden','true');
          const row=area==='contents'?rowFor(drag.kind):null;
          if(!row||rules.pocketKinds.includes(row.key))paint(view,drag.kind);else ghost.append(row.name);
          amount.textContent=String(row?.count||counts[drag.kind]);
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
        if(target&&target!==cell&&kindAt(cell)===kind)moveBetween(cell,kind,target);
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
      const label=(binding,action)=>labels.touch?action:binding+' · '+action;
      place.textContent=equipped==='tube'?'Trazar tubería':placing==='draft'?label(labels.stow,'Rellenar'):label(labels.place,'Colocar');
      place.title=placing==='draft'?'Coloca todas las unidades trazadas':labels.touch||placing?'Coloca una unidad de la pila':labels.plan+' · Abrir el plano de construcción';
      stow.textContent=placing?'Cancelar':label(labels.stow,'Guardar');
      stow.title=placing?'Descartar el plano y guardar la pila':labels.touch?'Guardar la pieza o dejar las manos libres':'Guardar una unidad · '+labels.stow+' | Recoger varias · mantén '+labels.sweep+' y pasa la mira';
      if(equipped?.startsWith('wincha-')){place.textContent=label(labels.place,'Tomar');place.title='Sacar la huincha y moverla con la mira';}
      if(!placing&&equipped?.startsWith('family-')){
        const packed=actions.describe(equipped)?.packedItem;
        place.textContent=label(labels.place,packed?'Colocar':'Abrir');place.title=packed?'Colocar con la guía':'Abrir la familia';
      }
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
      update(next,amounts,controls,style,external=null){
        if(appearance!==style){appearance=style;pictures.clear();lastKind=null;}
        if(cargoColor!==next.cargos?.[0]?.color){
          cargoColor=next.cargos?.[0]?.color;pictures.delete('cargo');lastKind=null;
        }
        for(const key of pictures.keys())if(key.startsWith('family-')&&(!amounts[key]||pictures.get(key).familyColor!==actions.describe(key)?.color)){
          pictures.delete(key);if(lastKind===key)lastKind=null;
        }
        pocket=next;labels=controls;counts=amounts;equipped=counts[pocket.selected]?pocket.selected:null;
        if(!counts[chosen])chosen=null;
        if(drag&&kindAt(drag.cell)!==drag.kind)endDrag();
        if(external||storage)updateStorage(external);
        paintCells(slots);
        caption.textContent=equipped?name(equipped):'Manos libres';
        place.hidden=!equipped;actionLabels();
        open.querySelector('kbd').textContent=labels.inventory;
        open.title='Inventario · '+labels.inventory;open.setAttribute('aria-label',open.title);
        empty.textContent=labels.touch?'Deja la mano libre, apoya un dedo en la escena o la palanca y toca un Q-bit o un mineral suelto con el otro para guardarlo.':'Mantén '+labels.sweep+' y pasa la mira por Q-bits, minerales o cargas de 1 u para guardarlos. También puedes usar '+labels.stow+' o '+labels.pickup+'.';
        if(panelOpen)updateTablet();
      }
    };
  }
  root.QBitsInventoryView={create};
})(typeof globalThis!=='undefined'?globalThis:this);
