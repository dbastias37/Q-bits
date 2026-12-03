// Real input handlers, controllers and Cannon; DOM/GPU are simulated by the harness.
const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const preferences=require('../assets/js/preferences.js');
const controls=require('../assets/js/controls.js');

function lab(){
 const game=createGame({graphics:false}),{t,sandbox}=game;
 t.clearNarrativeScene();Object.assign(t.story,{ready:true,scene:'lab',mode:'playing',phase:'idle'});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;
 return game;
}
function battery(t,part,energy=.5,enabled=false,packId=part.id){
 part.mood.externalBattery={version:1,ownerId:part.id,packId,enabled};part.mood.energy=energy;
 assert(t.isExternalBattery(part));return part;
}
function fixture(t){
 const height=.3,parts=[0,.18].map(x=>({id:t.allocateUnitId(),shape:'coupler',weight:1,p:t.V(x,height,0),q:t.Q()}));
 for(const x of [-.09,-.18])parts.push({id:t.allocateUnitId(),shape:'cube',weight:1,p:t.V(x,height-.09*5/56,0),q:t.Q()});
 const base=t.makeGroup(parts),cells=base.parts.filter(p=>p.shape==='cube'),motors=[];
 cells.forEach((p,i)=>battery(t,p,.2+.2*i,i===0));
 const flip=t.Q();flip.setFromAxisAngle(t.V(0,0,1),Math.PI);
 for(const [i,part]of base.parts.filter(p=>p.shape==='coupler').entries()){
  const endpoint=[{id:t.allocateUnitId(),shape:'coupler',weight:1,p:t.V(i*.18,height+2*.09*51/56,0),q:flip.clone()}];
  if(!i)endpoint.push({id:t.allocateUnitId(),shape:'cube',weight:1,p:t.V(.09,height+2*.09*51/56-.09*5/56,0),q:t.Q()});
  const group=t.makeGroup(endpoint);
  if(!i)cells.push(battery(t,group.parts[1],.6));
  const rotor=t.connectRotorTips(part.id,group.parts[0].id,{rpm:30,capacity:256});assert(rotor);motors.push(rotor);
 }
 return {base,cells,motors};
}
function key(game,code='KeyE',extra={}){game.sandbox.document.dispatchEvent({type:'keydown',code,repeat:false,...extra});}
function up(game,code='KeyE'){game.sandbox.document.dispatchEvent({type:'keyup',code});}
function select(t,id){const hit=t.rotorPart(id);t.setSelected(hit);t.setLook({camera:[10,2,10],yaw:0,pitch:0});}
function aim(t,id){const hit=t.rotorPart(id);t.setLook({camera:[hit.p.x,hit.p.y,hit.p.z+2],yaw:0,pitch:0});}
function matter(t){return JSON.stringify(t.groups.map(g=>({ids:g.parts.map(p=>p.id),mass:g.body.mass,p:g.body.position,q:g.body.quaternion,v:g.body.velocity,w:g.body.angularVelocity,charge:g.parts.map(p=>p.mood.energy)})));}
function cableMaterial(t,count=4){const parts=[];for(let i=0;i<count;i++){const g=t.addQubit([5+i*.12,.045,5]);parts.push(...t.worldParts(g));t.removeGroup(g);}return parts;}

test('battery scope crosses hinges and packs without reaching nearby or same-pack loose pieces',()=>{
 const {t}=lab(),{base,cells,motors}=fixture(t),loose=t.addQubit([3,.045,0]);
 const outside=battery(t,loose.parts[0],.9,false,cells[0].mood.externalBattery.packId),scope=t.mechanismPowerScope(cells[2].id);
 assert.equal(scope.groups.length,3);assert.equal(scope.batteries.length,3);assert.equal(scope.motors.length,2);assert(!scope.batteries.includes(outside));
 const before=matter(t);assert(t.setMechanismPower(base,true,{batteriesOnly:true}));
 assert(cells.every(p=>t.externalBatteryState(p).enabled));assert(!outside.mood.externalBattery.enabled);
 assert(motors.every(r=>!r.enabled),'switching the sources does not start their controllers');assert.equal(matter(t),before,'switches never move matter or change stored joules');
 assert(t.configureRotorSet({rotorIds:motors.map(r=>r.id)},{enabled:true}));
 assert(t.setMechanismPower(cells[0].id,false,{batteriesOnly:true}));assert(motors.every(r=>r.enabled),'battery-only commands preserve controller orders');
 assert(cells.every(p=>!p.mood.externalBattery.enabled));assert(!outside.mood.externalBattery.enabled);
});

test('secondary click on any battery offers explicit all-on and all-off actions for that assembly',()=>{
 const game=lab(),{t,sandbox}=game,{cells}=fixture(t);aim(t,cells[2].id);
 t.onCanvasMouseDown({button:2,clientX:640,clientY:360,preventDefault(){}});
 const menu=sandbox.document.querySelector('#command-actions');
 const button=label=>{const found=menu.children.find(b=>b.textContent===label);assert(found,label);return found;};
 assert(!button('Encender todas las baterías').disabled);assert(!button('Apagar todas las baterías').disabled);
 button('Encender todas las baterías').click();assert(cells.every(p=>p.mood.externalBattery.enabled));
 assert(button('Encender todas las baterías').disabled);button('Apagar todas las baterías').click();
 assert(cells.every(p=>!p.mood.externalBattery.enabled));assert(button('Apagar todas las baterías').disabled);
});

test('E on a battery enables every mixed source, then switches them all off without starting motors',()=>{
 const game=lab(),{t}=game,{cells,motors}=fixture(t);select(t,cells[0].id);
 key(game);assert(cells.every(p=>p.mood.externalBattery.enabled));assert(motors.every(r=>!r.enabled));
 key(game,'KeyE',{repeat:true});assert(cells.every(p=>p.mood.externalBattery.enabled));
 up(game);assert(cells.every(p=>p.mood.externalBattery.enabled),'keyup is not another toggle');
 key(game);assert(cells.every(p=>!p.mood.externalBattery.enabled));assert(motors.every(r=>!r.enabled));
});

test('E on a mechanism starts its controllers and batteries, and mixed running selection enables the rest',()=>{
 const game=lab(),{t}=game,{base,cells,motors}=fixture(t);
 assert(t.configureRotor(motors[0],{enabled:true}));select(t,base.parts[0].id);
 const before=t.groups.flatMap(g=>g.parts.map(p=>[p.id,p.mood.energy]));
 key(game);assert(motors.every(r=>r.enabled));assert(cells.every(p=>p.mood.externalBattery.enabled));
 assert.deepEqual(t.groups.flatMap(g=>g.parts.map(p=>[p.id,p.mood.energy])),before);
 up(game);key(game);assert(motors.every(r=>!r.enabled));assert(cells.every(p=>!p.mood.externalBattery.enabled));
});

test('a selected set controls its two disconnected machines without changing a third',()=>{
 const game=lab(),{t}=game,first=t.spawnRotor(t.V(-3,.2,0),{mount:'wheel'}),second=t.spawnRotor(t.V(0,.2,0),{mount:'wheel'}),outside=t.spawnRotor(t.V(3,.2,0),{mount:'wheel'});
 const set=t.createRotorSet('Seleccionados',[first,second]);assert(t.selectRotorSet(set));key(game);
 assert(first.enabled&&second.enabled);assert(!outside.enabled);up(game);key(game);assert(!first.enabled&&!second.enabled&&!outside.enabled);
});

test('a shared cable supply does not broaden power commands to the neighboring machine or reservoir',()=>{
 const {t}=lab(),reservoir=t.createPowerReservoir(t.V(0,0,0),{enabled:true,energy:.6});
 const first=t.spawnRotor(t.V(-1,.2,2)),second=t.spawnRotor(t.V(1,.2,2));
 for(const rotor of [first,second])assert(t.connectPowerCable({kind:'reservoir',id:reservoir.id},{kind:'part',id:rotor.aId},[],cableMaterial(t)).ok);
 const before=t.rotorGroups(second).map(g=>JSON.stringify({p:g.body.position,q:g.body.quaternion,energy:g.parts.map(p=>p.mood.energy)}));
 assert(t.setMechanismPower(first,true));assert(first.enabled);assert(!second.enabled);assert(reservoir.enabled);assert.equal(reservoir.cell.mood.energy,.6);
 assert(t.setMechanismPower(first,false));assert(!second.enabled);assert(reservoir.enabled);
 assert.deepEqual(t.rotorGroups(second).map(g=>JSON.stringify({p:g.body.position,q:g.body.quaternion,energy:g.parts.map(p=>p.mood.energy)})),before);
});

test('E uses the conveyor controller and actually transports a loose cube with finite energy',()=>{
 const game=lab(),{t}=game,base=t.spawnSavedMechanism(t.conveyorBlueprintTemplate('straight'),t.V());assert(base);
 const belt=t.conveyors[0],root=t.rotorPart(belt.baseId),point=root.p.vadd(root.q.vmult(t.V(0,0,-.09))),pack=t.addQubit([point.x,point.y,point.z]);
 const cellId=battery(t,pack.parts[0],1).id;assert(t.weld({source:pack,target:root.g,position:pack.body.position.clone(),quaternion:pack.body.quaternion.clone()}));
 t.stepSimulation(1/240);const cell=t.rotorPart(cellId).part,hit=t.rotorPart(belt.baseId),path=belt.path.map(p=>hit.p.vadd(hit.q.vmult(p))),direction=path[1].vsub(path[0]);direction.normalize();
 const at=path[0].vadd(direction.scale(.06));at.y+=.055;const load=t.addQubit([at.x,at.y,at.z]),start=load.body.position.clone();
 select(t,belt.baseId);key(game);assert(belt.running);assert(cell.mood.externalBattery.enabled);
 const charge=t.externalBatterySummary(base).storedJ;
 for(let i=0;i<240;i++)t.stepSimulation(1/240);
 assert(t.externalBatterySummary(base).storedJ<charge,'the normal physical pipeline consumes energy');
 assert(load.body.position.vsub(start).dot(direction)>.03,'the actual loose cube travels along the powered belt');
 up(game);key(game);assert(!belt.running);assert(!cell.mood.externalBattery.enabled);
});

test('E starts the arm sequencer instead of directly energizing its joints',()=>{
 const game=lab(),{t}=game,base=t.spawnSavedMechanism(t.robotArmBlueprintTemplate(),t.V());assert(base);
 const arm=t.robotArms[0];assert(arm);select(t,arm.baseId);key(game);
 assert(arm.running,arm.status);assert(t.robotArmRotors(arm).every(r=>r.enabled));
 up(game);key(game);assert(!arm.running);assert(t.robotArmRotors(arm).every(r=>!r.enabled));
});

test('E on a single servo keeps its configured target rather than creating a marching program',()=>{
 const game=lab(),{t}=game,rotor=t.spawnSavedMechanism(t.servoBlueprintTemplate('pivot'),t.V());assert(rotor?.servo);
 assert(t.configureServo(rotor,{mode:'once',target:25}));select(t,rotor.aId);key(game);
 assert(rotor.enabled);assert.equal(rotor.servoGoal,25);assert.equal(t.servoMarches.size,0);
 up(game);key(game);assert(!rotor.enabled);assert.equal(rotor.servo.target,25);
});

test('E starts and stops the drone controller without teleporting or refilling its battery',()=>{
 const game=lab(),{t}=game,base=t.spawnSavedMechanism(t.propellerBlueprintTemplate(true),t.V());assert(base);
 const flight=t.flightForGroup(base),cell=base.parts.find(t.isExternalBattery);cell.mood.energy=.8;cell.mood.externalBattery.enabled=false;
 select(t,flight.id);const before=matter(t);key(game);assert(flight.enabled,flight.status);assert.equal(matter(t),before);
 up(game);key(game);assert(!flight.enabled);assert(!cell.mood.externalBattery.enabled);assert.equal(matter(t),before);
});

test('a power command cannot activate an unselected loose laser as its opposite head',()=>{
 const {t}=lab(),first=t.addQubit([0,.048,0]),second=t.addQubit([.5,.048,0]);
 for(const g of [first,second])assert(t.adaptCutter({g,part:g.parts[0]}));
 second.parts[0].mood.cutter.face=t.unitProfile('cube').faceNormals.findIndex(n=>n.x<-.9);
 assert.equal(t.setMechanismPower(first,true),false);assert.equal(t.cutterRuns.size,0);
 assert(t.setMechanismPower([first,second],true));assert.equal(t.cutterRuns.size,2);
 assert(t.setMechanismPower([first,second],false));assert.equal(t.cutterRuns.size,0);
});

test('typing, dialogs, operational menus, pause and blueprint placement cannot leak an E power command',()=>{
 const game=lab(),{t,sandbox}=game,{base,motors,cells}=fixture(t);select(t,base.parts[0].id);
 for(const target of [{tagName:'INPUT'},{tagName:'TEXTAREA'},{tagName:'SELECT'},{isContentEditable:true}]){key(game,'KeyE',{target});up(game);assert(motors.every(r=>!r.enabled));}
 for(const modal of ['command-menu','detach-menu','panel']){const element=sandbox.document.querySelector('#'+modal);element.hidden=false;key(game);up(game);assert(motors.every(r=>!r.enabled),modal);element.hidden=true;}
 t.story.mode='pause';key(game);up(game);assert(motors.every(r=>!r.enabled));t.story.mode='playing';
 assert(t.beginCreationPlacement('cube'));key(game);up(game);assert(motors.every(r=>!r.enabled));
 assert.equal(cells[1].mood.externalBattery.enabled,false);
});

test('interact with an equipped stack opens its preview on the floor and operates the mechanism in the crosshair',()=>{
 const game=lab(),{t}=game,{base,motors}=fixture(t);
 assert(t.farmPocketReceiveOre({id:1,bed:0,kind:'copper'}));
 select(t,base.parts[0].id);t.setLook({camera:[2,1,2],yaw:0,pitch:-Math.PI/4});
 key(game);up(game);assert.equal(t.getCreationPreview().pocketKind,'copper');
 assert(motors.every(r=>!r.enabled));t.cancelUnitCreation();
 aim(t,base.parts[0].id);key(game);up(game);
 assert.equal(t.getCreationPreview(),null);assert(motors.every(r=>r.enabled));
});

test('E retains workshop and dialog priority, and its remapped binding activates power once',()=>{
 const game=lab(),{t,sandbox}=game,{base,motors}=fixture(t);select(t,base.parts[0].id);
 t.story.dialogue={text:'Texto',timing:sandbox.QBitsDialogueTiming.create('Texto'),time:0,hold:true};key(game);up(game);assert(motors.every(r=>!r.enabled));t.hideStoryDialogue();
 t.setupWorkshop();const bench=t.getWorkshopBench().p;t.setLook({camera:[bench.x,bench.y+.8,bench.z],yaw:0,pitch:-Math.PI/2});key(game);up(game);assert(t.getWorkshopPanel().isOpen);assert(motors.every(r=>!r.enabled));t.closeWorkshopPanel(true);select(t,base.parts[0].id);
 const settings=preferences.defaults();controls.assignBinding(settings.controls,'keyboard','interact','KeyZ');t.applyPreferences(settings);sandbox.document.pointerLockElement=t.canvas;
 key(game);up(game);assert(motors.every(r=>!r.enabled));key(game,'KeyZ');assert(motors.every(r=>r.enabled));key(game,'KeyZ',{repeat:true});assert(motors.every(r=>r.enabled));up(game,'KeyZ');
});

test('empty batteries and a held mechanism retain their normal start restrictions',()=>{
 const {t}=lab(),{base,cells,motors}=fixture(t);cells.forEach(p=>{p.mood.energy=0;p.mood.externalBattery.enabled=false;});
 assert.equal(t.setMechanismPower(base,true),false);assert(motors.every(r=>!r.enabled));assert(cells.every(p=>p.mood.energy===0));
 cells.forEach(p=>{p.mood.energy=.5;p.mood.externalBattery.enabled=false;});t.setHeld({g:base,items:[{g:base}]});
 assert.equal(t.setMechanismPower(base,true),false);assert(cells.every(p=>!p.mood.externalBattery.enabled));assert(motors.every(r=>!r.enabled));
});
