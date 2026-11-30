const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('./game-harness.cjs');
const plain = x => JSON.parse(JSON.stringify(x));
function lab(){
  const {t,sandbox} = game();
  t.clearNarrativeScene();
  Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
  sandbox.document.body.dataset.booting='false';
  sandbox.document.pointerLockElement=t.canvas;
  return t;
}
const ground=(t,x,z)=>({point:t.V(x,0,z),normal:t.V(0,1,0)});
function finish(t){
  let frames=0;
  while(t.getFamilyGroupingJob()){assert(++frames<1000);t.advanceFamilyGrouping();}
}
function inventory(t){
  const parts=t.groups.flatMap(g=>g.parts).concat(t.families.flatMap(f=>f.items.flatMap(i=>i.groups.flatMap(g=>g.parts))));
  return plain(parts.map(p=>[p.id,p.shape,p.weight,p.mood]).sort((a,b)=>a[0]-b[0]));
}
function reload(t){
  const snapshot=t.hydrateLabSnapshot(plain(t.saveLab()));
  t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=snapshot;t.enterLab(false);
}
const recipes=[
  ['acoplador',t=>t.assemblerBlueprintTemplate()],
  ...['straight','left','right'].map(kind=>['cinta '+kind,t=>t.conveyorBlueprintTemplate(kind,true)]),
  ['brazo',t=>t.robotArmBlueprintTemplate()],
  ['hélice con batería',t=>t.propellerBlueprintTemplate(true)],
  ['servo pivote',t=>t.servoBlueprintTemplate('pivot')],
  ['servo rodilla',t=>t.servoBlueprintTemplate('hinge')],
  ['pata articulada',t=>t.servoBlueprintTemplate('pivot',true)],
  ['cortador',t=>t.cutterBlueprintTemplate()]
];
for(const [label,recipe] of recipes)test('contenedor completo conserva '+label+' al girar, guardar y desplegar',()=>{
  const t=lab(),record=recipe(t);
  assert(t.spawnSavedMechanism(record,t.V(-3,0,-2)));
  const original=inventory(t),before=plain(t.saveLab());
  const source=t.groups[0],count=original.length;
  assert(t.beginContainerPacking([source],'mechanism'));
  t.cancelFamilyPlacement();assert.deepEqual(inventory(t),original);assert.equal(t.families.length,0);
  assert(t.beginContainerPacking([source],'mechanism'));
  assert(t.confirmFamilyPlacement(ground(t,2,1)));finish(t);
  assert.equal(t.groups.length,0);assert.equal(t.families.length,1);
  assert.equal(t.families[0].container,'mechanism');assert.equal(t.families[0].count,count);
  assert.equal(t.rotors.length,0);assert.equal(t.conveyors.length,0);
  assert.deepEqual(inventory(t),original);reload(t);
  const family=t.families[0];assert.equal(family.container,'mechanism');
  assert.equal(t.splitFamily(family,10),null);assert(t.beginFamilyPlacement(family,'withdraw',1));
  t.getFamilyPlacement().turns=1;
  assert.equal(t.confirmFamilyPlacement(ground(t,50,50)),null);
  assert.equal(t.families[0],family);assert.equal(t.groups.length,0);
  assert(t.confirmFamilyPlacement(ground(t,2,-3)));
  assert.equal(t.scenePartCount(),count);assert.deepEqual(inventory(t),original);
  const after=plain(t.saveLab());
  for(const key of ['rotors','rotorSets','conveyors','robotArms','contacts'])assert.deepEqual(after[key],before[key],key);
  assert.deepEqual(after.groups.map(g=>g.parts.map(p=>p.id).sort()).sort(),before.groups.map(g=>g.parts.map(p=>p.id).sort()).sort());
});
test('un contenedor mixto guarda 2000 piezas, rechaza duplicados y retira solo el tipo escogido',()=>{
  const t=lab(),parts=Array.from({length:2000},(_,i)=>({id:t.allocateUnitId(),shape:i%2?'cube':'tetra',weight:1,p:t.V(-3+i%40*.09,.05,-3+Math.floor(i/40)*.09),q:t.Q()}));
  const g=t.makeGroup(parts),original=inventory(t);
  assert(t.startFamilyGrouping([g],{container:'pieces'}));finish(t);reload(t);
  const [f]=t.families;assert.equal(t.families.length,1);assert.equal(f.count,2000);assert.equal(f.container,'pieces');
  t.spawnQubit('cube');assert.equal(t.scenePartCount(),2000);assert.equal(t.groups.length,0);
  const saved=plain(t.saveLab());saved.families[0].items[2].groups[0].parts[0].id=saved.families[0].items[0].groups[0].parts[0].id;
  assert.throws(()=>t.hydrateLabSnapshot(saved));
  assert(t.beginFamilyPlacement(f,'withdraw',8,{kind:'Triangulares'}));
  assert.equal(t.getFamilyPlacement().local.length,8);
  assert(t.confirmFamilyPlacement(ground(t,3,1)));
  assert.equal(f.count,1992);assert(t.groups.every(g=>g.parts[0].shape==='tetra'));
  assert.deepEqual(inventory(t),original);
});
test('guías por tipo se confirman por separado y cancelar conserva el resto disponible tras recarga',()=>{
  const t=lab(),a=t.addQubit([-2,.2,0],1,'cube'),b=t.addQubit([-1,.2,0],1,'pyramid');
  const original=inventory(t);
  assert(t.startFamilyGrouping([a,b],{disassemble:true,byType:true,floor:true}));finish(t);
  assert.equal(t.families.length,2);const first=t.getFamilyPlacement().family;
  assert(t.confirmFamilyPlacement(ground(t,3,1)));assert.equal(t.groups.length,1);
  assert.notEqual(t.getFamilyPlacement().family,first);t.cancelFamilyPlacement();reload(t);
  assert.equal(t.groups.length,1);assert.equal(t.families.length,1);assert.deepEqual(inventory(t),original);
});
test('datos inválidos en la última pieza abortan antes de cambiar propietarios',()=>{
 const t=lab(),groups=Array.from({length:110},(_,i)=>t.addQubit([i*.09-5,.1,2]));
 groups.at(-1).parts[0].mood.energy=NaN;
 const bodies=Array.from(t.world.bodies);
 assert(t.startFamilyGrouping(groups,{container:'pieces'}));finish(t);
 assert.equal(t.families.length,0);assert.deepEqual(Array.from(t.world.bodies),bodies);assert.equal(t.groups.length,110);
});

test('una edición concurrente durante la preparación conserva el propietario actual',()=>{
 const t=lab(),members=Array.from({length:400},(_,i)=>t.addQubit([-4+i%40*.12,.1,-3+Math.floor(i/40)*.12]));
 assert(t.startFamilyGrouping(members,{disassemble:true,byType:true}));
 t.advanceFamilyGrouping();assert(t.getFamilyGroupingJob());
 t.removeGroup(members[0]);
 finish(t);assert.equal(t.familyInventoryCount(),0);assert.equal(t.scenePartCount(),399);
});
