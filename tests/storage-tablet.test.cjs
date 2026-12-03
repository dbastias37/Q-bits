// Real ownership, keyboard and DOM actions. WebGL pixels are checked separately.
const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const rules=require('../assets/js/mineral-farm.js');
const clone=record=>JSON.parse(JSON.stringify(record));

function lab(){
 const game=createGame(),{t,sandbox}=game;
 t.clearNarrativeScene();
 Object.assign(t.story,{ready:true,started:true,mode:'playing',scene:'lab',phase:'idle'});
 sandbox.document.body.dataset.booting='false';
 t.canvas.requestPointerLock=()=>{sandbox.document.pointerLockElement=t.canvas;sandbox.document.dispatchEvent({type:'pointerlockchange'});};
 t.canvas.requestPointerLock();t.setRunning(true);t.missionInitUI();
 return {t,doc:sandbox.document,ui:id=>sandbox.document.getElementById(id),key:code=>t.handleKey({code,preventDefault(){}})};
}
function shelf(t){return t.createShelf({p:t.V(0,.85,-t.room.length/2+.004),q:t.Q(),wall:'north'});}
function aim(t,point,back=1){
 t.position.splice(0,3,point.x,point.y,point.z+back);
 t.setLook({camera:[...t.position],yaw:0,pitch:0});
}
function save(t){
 const snapshot=clone(t.saveLab());
 assert.ok(rules.valid(snapshot.mineralFarm,snapshot));
 assert.ok(t.hydrateLabSnapshot(snapshot));return snapshot;
}
function reload(t){
 const snapshot=save(t);t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=t.hydrateLabSnapshot(snapshot);t.enterLab(false);return snapshot;
}
function storeSelection(t,s,group){
 t.setMultiSelection([group]);t.setSelected({g:group,part:group.parts[0]});
 assert.ok(t.storeShelfSelection(s,0));
}

test('E opens the aimed compartment, the arrows move originals in both directions, backing away leaves just the inventory',()=>{
 const {t,ui,key}=lab(),s=shelf(t),a=t.addQubit([0,.1,1]);
 const id=a.parts[0].id;a.parts[0].mood.name='Bruma';a.parts[0].mood.energy=.37;
 storeSelection(t,s,a);const point=t.shelfCellPoint(s,0,true);
 aim(t,point);key('KeyE');
 assert.equal(ui('pocket-container').hidden,false);assert.equal(ui('pocket-compartments').children.length,15);
 ui('pocket-withdraw').click();const p=save(t).playerPocket;
 assert.deepEqual(p.qbits.map(unit=>[unit.id,unit.mood.name,unit.mood.energy]),[[id,'Bruma',.37]]);
 assert.equal(p.reserve[0],'qbit');assert.equal(s.cells[0].items.length,0);
 ui('pocket-compartments').children[3].click();ui('pocket-stacks').children[0].click();ui('pocket-deposit').click();
 assert.equal(s.cells[3].items[0].groups[0].parts[0].id,id);assert.equal(save(t).playerPocket,undefined);
 aim(t,point,3);t.farmPocketRender();
 assert.equal(ui('pocket-container').hidden,true);assert.equal(ui('page-inventory').hidden,false);
 assert.equal(t.transferStorage('withdraw','qbit'),false);
 reload(t);assert.equal(t.shelves[0].cells[3].items[0].groups[0].parts[0].id,id);
});

test('a family opens in the world, in the hand and in its own backpack slot, reloads once, and can be placed again',()=>{
 const {t,ui,key}=lab();
 const members=[t.addQubit([2,.1,1]),t.addQubit([2.3,.1,1],1,'tetra')];
 members[0].parts[0].mood.name='Azul';const ids=members.map(g=>g.parts[0].id);
 const [f]=t.groupIntoFamilies(members,{name:'Taller',color:'#4e826d'});f.body.position.set(0,1,0);aim(t,f.body.position);
 t.onCanvasMouseDown({button:0,preventDefault(){}});t.onCanvasMouseUp({button:0,preventDefault(){}});
 assert.equal(ui('pocket-container-title').textContent,'Taller');assert.equal(ui('pocket-contents').children.length,2);
 key('Escape');t.grabFamily({family:f,point:f.body.position,distance:1});key('KeyE');
 assert.equal(ui('pocket-container-title').textContent,'Taller');
 ui('pocket-family-action').click();assert.equal(t.families.length,0);assert.equal(t.world.bodies.includes(f.body),false);
 assert.equal(t.scenePartCount(),2);
 const initial=reload(t),kind='family-'+f.id,slot=initial.playerPocket.reserve.indexOf(kind);
 assert.ok(slot>=0);assert.equal(t.families.length,0);assert.equal(initial.families.length,1);assert.equal(initial.families[0].name,'Taller');
 assert.equal(initial.families[0].color,'#4e826d');
 ui('pocket-open').click();ui('pocket-stacks').children[slot].click();
 assert.equal(ui('pocket-container-title').textContent,'Taller');
 assert.equal(t.transferStorage('deposit',kind),false);
 assert.ok(t.transferStorage('withdraw','qbit'));assert.deepEqual(save(t).playerPocket.qbits.map(p=>p.id),[ids[0]]);
 assert.ok(t.transferStorage('deposit','qbit'));ui('pocket-family-action').click();
 assert.ok(t.getFamilyPlacement());t.cancelFamilyPlacement();assert.ok(save(t).playerPocket.reserve.includes(kind));
 ui('pocket-open').click();ui('pocket-stacks').children[slot].click();ui('pocket-family-action').click();
 const made=t.confirmFamilyPlacement({point:t.V(2,0,3),normal:t.V(0,1,0)});assert.ok(made);
 assert.equal(t.families.length,1);assert.equal(save(t).playerPocket,undefined);
 assert.deepEqual(Array.from(made.partIds).sort(),ids.sort());
});

test('a named family kept in a shelf survives reload, has one owner, and releases the cell after its last piece',()=>{
 const {t,ui,key}=lab(),s=shelf(t),[f]=t.groupIntoFamilies([t.addQubit([2,.1,1])],{name:'Única'});
 aim(t,f.body.position);assert.ok(t.storeWorldFamily(f));
 aim(t,t.shelfCellPoint(s,0,true));key('KeyE');const keyF='family-'+f.id;
 assert.ok(t.transferStorage('deposit',keyF));assert.equal(s.cells[0].familyId,f.id);
 assert.equal(save(t).playerPocket,undefined);reload(t);
 const loaded=t.shelves[0];assert.equal(t.families.length,0);assert.equal(loaded.cells[0].familyId,f.id);
 aim(t,t.shelfCellPoint(loaded,0,true));assert.ok(t.openStorage({shelf:loaded,index:0}));
 ui('pocket-shelf-family').click();assert.equal(ui('pocket-container-title').textContent,'Única');
 assert.ok(t.openStorage({shelf:loaded,index:0}));assert.ok(t.transferStorage('withdraw',keyF));
 assert.ok(t.openStorage({shelf:loaded,index:0}));assert.ok(t.transferStorage('deposit',keyF));
 const invalid=save(t);invalid.shelves[0].cells[1].familyId=f.id;assert.throws(()=>t.hydrateLabSnapshot(invalid));
 ui('pocket-shelf-family').click();ui('pocket-withdraw').click();
 assert.equal(loaded.cells[0].familyId,undefined);assert.equal(save(t).families.length,0);
 assert.equal(save(t).playerPocket.qbits.length,1);
});

test('a stored rotor moves between the shelf and backpack as an intact module',()=>{
 const {t}=lab(),s=shelf(t),r=t.spawnRotor(t.V(2,.3,0));t.toggleRotorSelection(r);assert.ok(t.storeShelfSelection(s));
 const item=clone(s.cells[0].items[0]),key='item-'+item.groups[0].parts[0].id;
 aim(t,t.shelfCellPoint(s,0,true));assert.ok(t.openStorage({shelf:s,index:0}));
 assert.ok(t.transferStorage('withdraw',key));let snapshot=save(t);const bundle=snapshot.families.find(f=>f.packedItem);
 assert.ok(bundle);assert.equal(t.rotors.length,0);assert.deepEqual(bundle.items[0],item);
 assert.ok(t.transferStorage('deposit','family-'+bundle.id));assert.deepEqual(clone(s.cells[0].items[0]),item);
 reload(t);assert.ok(t.withdrawShelf(t.shelves[0],0,1));assert.ok(t.rotors.some(j=>j.aId===r.aId&&j.bId===r.bId));
});

test('a harvested mineral stack goes directly into its shelf and back with the same ore IDs and origin',()=>{
 const {t}=lab(),s=shelf(t);
 assert.ok(t.startCreationTool('quick-condenser'));
 const hit={mount:'north',point:t.V(-3,1.15,-t.room.length/2)},fixture=t.farmWallPreview(hit).fixture;
 assert.ok(t.farmDesignateWall(fixture));const bed=t.farmBeds()[0];
 for(let i=0;i<4;i++){const worker=t.addQubit([i*.25,.05,-2]);assert.ok(t.farmWallInsertWorker(bed,i,worker));}
 bed.rolls.fill('gold');for(let i=0;i<3700;i++)t.farmTick(1/60);
 assert.ok(t.farmWallCollect(bed,true));const original=clone(bed.pocket.ores);
 assert.equal(original.length,5);assert.ok(original.every(r=>r.kind==='gold'));
 aim(t,t.shelfCellPoint(s,2,true));assert.ok(t.openStorage({shelf:s,index:2}));
 assert.ok(t.transferStorage('deposit','gold',true));assert.deepEqual(clone(s.cells[2].minerals),original);
 reload(t);const loaded=t.shelves[0];aim(t,t.shelfCellPoint(loaded,2,true));
 assert.ok(t.openStorage({shelf:loaded,index:2}));assert.ok(t.transferStorage('withdraw','gold',true));
 assert.deepEqual(save(t).mineralFarm.pocket.ores,original);assert.equal(t.cargos.length,0);
});

test('Ctrl-picked loose cargo and Q-bits pass through the same tablet and survive a standalone save',()=>{
 const {t,doc,ui,key}=lab(),s=shelf(t);
 const cargo=t.newCargo(t.V(0,0,0),1,1,'#ac637e');cargo.assemblyPasses=[{station:73,port:'B'}];
 const q=t.addQubit([.4,.045,0]).parts[0];q.mood.name='Marea';q.mood.energy=.41;
 for(const x of [0,.4]){
  t.setLook({camera:[x,.045,1],yaw:0,pitch:0});
  doc.dispatchEvent({type:'keydown',code:'ControlLeft'});doc.dispatchEvent({type:'keyup',code:'ControlLeft'});
 }
 const original=save(t).playerPocket;assert.deepEqual(original.cargos,[{id:cargo.id,color:cargo.color,robotPhysical:false,assemblyPasses:[{station:73,port:'B'}]}]);
 aim(t,t.shelfCellPoint(s,0,true));key('KeyE');assert.ok(t.transferStorage('deposit','cargo',true));
 assert.equal(t.transferStorage('deposit','qbit'),false);
 ui('pocket-compartments').children[1].click();assert.ok(t.transferStorage('deposit','qbit'));
 const saved=reload(t);assert.equal(saved.playerPocket,undefined);assert.deepEqual(saved.shelves[0].cells[0].cargos,original.cargos);
 const dup=clone(saved);dup.shelves[0].cells[2].cargos=clone(original.cargos);assert.throws(()=>t.hydrateLabSnapshot(dup));
 const bad=clone(saved);bad.shelves[0].cells[0].cargos[0].assemblyPasses[0].port='X';assert.throws(()=>t.hydrateLabSnapshot(bad));
 const next=t.newCargo(t.V(3,0,2),1,1,'#ac637e');assert.ok(next.id>cargo.id);
 const loaded=t.shelves[0];aim(t,t.shelfCellPoint(loaded,0,true));assert.ok(t.openStorage({shelf:loaded,index:0}));
 assert.ok(t.transferStorage('withdraw','cargo'));ui('pocket-compartments').children[1].click();
 assert.ok(t.transferStorage('withdraw','qbit'));const pocket=save(t).playerPocket;
 assert.deepEqual(pocket.cargos,original.cargos);assert.deepEqual(pocket.qbits,original.qbits);
 ui('pocket-compartments').children[2].click();assert.ok(t.transferStorage('deposit','cargo'));
 assert.ok(t.withdrawShelf(loaded,2));const returned=t.cargos.find(c=>c.id===cargo.id);
 assert.equal(returned.color,cargo.color);assert.equal(returned.required,1);assert.deepEqual(clone(returned.assemblyPasses),original.cargos[0].assemblyPasses);
});

test('incompatible and full shelf compartments leave both inventories untouched',()=>{
 const {t,ui}=lab(),s=shelf(t);
 const first=t.addQubit([1,.1,1]);storeSelection(t,s,first);
 const items=Array.from({length:50},(_,i)=>t.addQubit([2+i*.12,.12,0]));
 t.setMultiSelection(items);t.setSelected({g:items[0],part:items[0].parts[0]});assert.ok(t.storeShelfSelection(s,1));
 t.setMultiSelection([]);const partial=t.addQubit([1,.12,1],1,'pyramid');t.setMultiSelection([partial]);assert.ok(t.storeShelfSelection(s,2));
 aim(t,t.shelfCellPoint(s,0,true));assert.ok(t.openStorage({shelf:s,index:0}));assert.ok(t.transferStorage('withdraw','qbit'));
 for(const i of [1,2]){
  ui('pocket-compartments').children[i].click();const before=save(t);
  assert.equal(t.transferStorage('deposit','qbit',true),false);const after=save(t);
  assert.deepEqual(after.playerPocket,before.playerPocket);assert.deepEqual(after.shelves,before.shelves);
 }
});

test('campaign families expose their manifest while protected mission material stays in its owner',()=>{
 const {t,ui,key}=lab(),[f]=t.groupIntoFamilies([t.addQubit([1,.1,0])],{name:'Campaña'});
 f.body.position.set(0,.5,0);aim(t,f.body.position);t.story.scene='campaign';
 t.onCanvasMouseDown({button:0,preventDefault(){}});t.onCanvasMouseUp({button:0,preventDefault(){}});
 assert.equal(ui('pocket-container-title').textContent,'Campaña');key('Escape');key('KeyE');
 assert.equal(ui('pocket-container').hidden,false);assert.equal(ui('pocket-transfers').hidden,true);
 assert.equal(t.transferStorage('withdraw','qbit'),false);assert.equal(f.count,1);assert.equal(t.families.length,1);
});
