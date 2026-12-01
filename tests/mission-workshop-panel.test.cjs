const test=require('node:test');
const assert=require('node:assert/strict');
const shop=require('../assets/js/mission-workshop.js');
const panel=require('../assets/js/mission-workshop-panel.js');

function dom(){
 const document={activeElement:null};
 class Element{
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.listeners={};this.hidden=false;this.disabled=false;this.className='';this._text='';this.ownerDocument=document;this.draws=[];}
  append(...nodes){for(const node of nodes){this.children.push(node);node.parent=this;}}
  replaceChildren(...nodes){for(const node of this.children)node.parent=null;this.children=[];this.append(...nodes);}
  set textContent(value){this._text=String(value);this.children=[];}
  get textContent(){return this._text+this.children.map(node=>node.textContent).join('');}
  setAttribute(key,value){this.attributes[key]=String(value);}
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
  removeEventListener(name,fn){this.listeners[name]=(this.listeners[name]||[]).filter(item=>item!==fn);}
  dispatch(name,extra={}){return Promise.all((this.listeners[name]||[]).map(fn=>fn({target:this,preventDefault(){},stopPropagation(){},...extra})));}
  focus(){document.activeElement=this;}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(node=>node!==this);this.parent=null;}
  setPointerCapture(id){this.capture=id;}
  hasPointerCapture(id){return this.capture===id;}
  releasePointerCapture(){this.capture=null;}
  getContext(){const self=this;return {clearRect(){self.draws=[];},beginPath(){},moveTo(...args){self.draws.push(args);},lineTo(){},closePath(){},fill(){},stroke(){},fillText(text){self.draws.push(text);}};}
 }
 document.createElement=tag=>new Element(tag);
 const host=new Element('div'),find=(className,node=host)=>node.className.split(' ').includes(className)?node:node.children.map(child=>find(className,child)).find(Boolean);
 return {document,host,find};
}
const mesh={vertices:[[-1,-1,0],[1,-1,0],[0,1,0]],faces:[[0,1,2]],color:[100,160,180]};
function setup(){
 const d=dom();let snapshot={missionLabel:'Misión A',matter:300,currency:12,reservedMatter:0,reservedCurrency:0,items:shop.catalogue()},allowed=true,result={ok:true},prepareHook=null;const calls=[],help=[];
 const inspect=(id)=>({...snapshot.items.find(item=>item.id===id),allowed,price:4,record:{parts:[{key:0,shape:'cube',weight:1,p:[0,0,0],q:[0,0,0,1]}]},preview:mesh});
 const ui=panel.create({root:d.host,model:shop,snapshot:()=>snapshot,inspect,prepare:id=>{calls.push(id);return prepareHook?prepareHook(id):result;},onHelp:id=>help.push(id)});
 return {...d,ui,calls,help,setSnapshot:value=>{snapshot={...snapshot,...value};ui.refresh();},setAllowed:value=>allowed=value,setResult:value=>result=value,setPrepare:value=>prepareHook=value};
}

test('panel embeds in the supplied tablet, labels balances separately, and cleans up',()=>{
 const p=setup();assert.equal(p.host.children.length,1);assert.equal(p.host.children[0].tagName,'section');assert.match(p.find('mission-shop-balances').textContent,/Materia disponible300 u/);assert.match(p.find('mission-shop-balances').textContent,/Dodecaedros12/);assert.match(p.find('mission-shop-mission').textContent,/Misión A/);assert.equal(p.find('mission-shop-feedback').attributes['aria-live'],'polite');assert.match(p.find('mission-shop-facts').textContent,/1 u · 1 pieza/);
 p.ui.hide();assert.equal(p.ui.isOpen,false);assert.equal(p.host.children[0].hidden,true);p.ui.show();assert.equal(p.ui.isOpen,true);p.ui.destroy();assert.equal(p.host.children.length,0);assert.equal(p.ui.isOpen,false);
});

test('currency and its manual entry remain hidden before the first independent delivery',()=>{
 const p=setup();p.setSnapshot({currencyVisible:false});const box=p.find('currency');assert.equal(box.hidden,true);assert.doesNotMatch(p.find('mission-shop-facts').textContent,/dodecaedros/i);assert.doesNotMatch(p.find('mission-shop-terms').textContent,/Dodecaedros/);
 p.setSnapshot({currencyVisible:true});assert.equal(box.hidden,false);assert.match(p.find('mission-shop-terms').textContent,/Dodecaedros/);
});

test('selection is read-only and rotation uses supplied recipe vertices',async()=>{
 const p=setup(),before=JSON.stringify(mesh);assert.equal(p.ui.select('conveyor-left'),true);assert.equal(p.calls.length,0);assert.equal(p.ui.selected,'conveyor-left');assert.match(p.find('mission-shop-heading').textContent,/izquierda/);const canvas=p.find('mission-shop-preview'),yaw=p.ui.orbit.yaw,draw=JSON.stringify(canvas.draws);
 await canvas.dispatch('keydown',{key:'ArrowRight'});assert.ok(p.ui.orbit.yaw>yaw);assert.notEqual(JSON.stringify(canvas.draws),draw);await canvas.dispatch('keydown',{key:'Home'});assert.equal(p.ui.orbit.yaw,yaw);
 await canvas.dispatch('pointerdown',{button:0,pointerId:2,clientX:10,clientY:10});await canvas.dispatch('pointermove',{pointerId:2,clientX:40,clientY:40});assert.ok(p.ui.orbit.yaw>yaw);await canvas.dispatch('pointerup',{pointerId:2});assert.equal(canvas.capture,null);assert.equal(JSON.stringify(mesh),before);assert.equal(p.calls.length,0);
});

test('prepare only emits a recipe ID, blocks rapid repeats, and preserves feedback',async()=>{
 const p=setup();p.ui.select('conveyor-straight');let finish;p.setPrepare(()=>new Promise(resolve=>{finish=resolve;}));const apply=p.find('mission-shop-prepare'),pending=apply.dispatch('click');assert.equal(apply.disabled,true);await apply.dispatch('click');assert.deepEqual(p.calls,['conveyor-straight']);finish({ok:true,message:'Elige dónde colocar el plano.'});await pending;assert.equal(apply.disabled,false);assert.equal(p.find('mission-shop-feedback').textContent,'Elige dónde colocar el plano.');p.ui.refresh();assert.equal(p.find('mission-shop-feedback').textContent,'Elige dónde colocar el plano.');
});

test('prepare rechecks availability; failures and help are reachable without discarding selection',async()=>{
 const p=setup();p.ui.select('battery-2');const apply=p.find('mission-shop-prepare');p.setAllowed(false);await apply.dispatch('click');assert.equal(p.calls.length,0);assert.equal(apply.disabled,true);assert.equal(p.find('mission-shop-feedback').dataset.error,'true');p.setAllowed(true);p.ui.refresh();p.setResult({ok:false,message:'Falta un cubo en la mesa.'});await apply.dispatch('click');assert.equal(p.find('mission-shop-feedback').textContent,'Falta un cubo en la mesa.');assert.equal(p.ui.selected,'battery-2');await p.find('mission-shop-ask').dispatch('click');assert.deepEqual(p.help,['battery-2']);
 p.setPrepare(()=>{throw new Error('root adapter');});await apply.dispatch('click');assert.match(p.find('mission-shop-feedback').textContent,/No se pudo preparar/);assert.equal(apply.disabled,false);
});

test('filter selection stays accessible and render preserves focus and open manual',async()=>{
 const p=setup(),filter=p.find('mission-shop-filters').children.find(node=>node.textContent==='Cintas');await filter.dispatch('click');assert.equal(filter.attributes['aria-pressed'],'true');assert.equal(p.find('mission-shop-items').children.length,3);const choice=p.find('mission-shop-items').children[1];choice.focus();p.find('mission-shop-manual').open=true;p.ui.refresh();assert.equal(p.document.activeElement.dataset.missionItem,'conveyor-left');assert.equal(p.find('mission-shop-manual').open,true);assert.match(p.find('mission-shop-terms').textContent,/Tanda/);
});

test('preview assembly transforms the actual provided unit profiles without changing them',()=>{
 const profile={vertices:[{x:1,y:0,z:0},{x:0,y:1,z:0},{x:0,y:0,z:1}],faces:[[0,1,2]]},record={groups:[{parts:[{key:0,shape:'cube',weight:1,p:[1,2,3],q:[0,0,Math.SQRT1_2,Math.SQRT1_2]}]}]},before=JSON.stringify({profile,record}),result=panel.meshFromRecord(record,()=>profile);
 assert.equal(panel.validMesh(result),true);assert.ok(Math.abs(result.vertices[0][0]-1)<1e-10);assert.ok(Math.abs(result.vertices[0][1]-3)<1e-10);assert.equal(result.vertices[0][2],3);assert.equal(JSON.stringify({profile,record}),before);assert.equal(panel.meshFromRecord(record,null),null);assert.equal(panel.validMesh({...mesh,faces:[[0,1,99]]}),false);
});

test('missing geometry has a clear empty state instead of a fabricated machine preview',()=>{
 const d=dom(),ui=panel.create({root:d.host,model:shop,snapshot:()=>({items:[{id:'shelf',title:'Repisa',kind:'equipment'}]}),inspect:()=>({allowed:true}),prepare:()=>({ok:true})});const canvas=d.find('mission-shop-preview');assert.equal(canvas.tabIndex,-1);assert.match(canvas.attributes['aria-label'],/no disponible/);assert.equal(d.find('mission-shop-rotate').children.every(button=>button.disabled),true);assert.equal(ui.selected,'shelf');
});

test('furniture preview follows the same boxes and dimensions as the physical models',()=>{
 const furniture=require('../assets/js/furniture-models.js');
 for(const source of [furniture.desk(),furniture.shelf()]){const preview=panel.meshFromBoxes(source.parts);assert.equal(panel.validMesh(preview),true);assert.equal(preview.vertices.length,source.parts.length*8);assert.equal(preview.faces.length,source.parts.length*6);for(let axis=0;axis<3;axis++){assert.ok(Math.abs(Math.min(...preview.vertices.map(p=>p[axis]))-source.bounds.min[axis])<1e-10);assert.ok(Math.abs(Math.max(...preview.vertices.map(p=>p[axis]))-source.bounds.max[axis])<1e-10);}}
 assert.equal(panel.meshFromBoxes([{half:[1,1,1],p:[0,0,0],q:[0,0,0,0]}]),null);
});
