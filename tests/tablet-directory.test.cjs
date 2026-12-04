const test = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('./game-harness.cjs');

function room() {
  const {t,sandbox} = createGame(), doc = sandbox.document;
  t.clearNarrativeScene();
  Object.assign(t.story, {ready:true, mode:'playing', scene:'lab', phase:'idle'});
  doc.body.dataset.booting = 'false';
  const el = id => doc.getElementById(id);
  function open() {
    t.canvas.dispatchEvent({type:'mousedown',button:1});
    el('wheel-machines').click();
  }
  return {t,doc,el,open};
}
const rows = el => Array.from(el('directory-list').children);
const rowFor = (el,key) => rows(el).find(button=>button.dataset.key===key);

test('directory contains installed builds and their real pieces, with one folder per physical assembly',() => {
  const {t,el,open} = room();
  const stock = t.propellerBlueprintTemplate(true);
  const drone = t.spawnSavedMechanism(stock,t.V(-1,0,0));
  const custom = t.propellerBlueprintTemplate(true);
  custom.groups[0].parts.push({key:4,shape:'cube',weight:1,p:[.09,.045,0],q:[0,0,0,1]});
  const extended = t.spawnSavedMechanism(custom,t.V(1,0,0));
  t.spawnSavedMechanism(t.robotArmBlueprintTemplate(),t.V(0,0,-2));
  t.spawnSavedMechanism(t.conveyorBlueprintTemplate('left'),t.V(-2,0,-2));
  t.spawnSavedMechanism(t.assemblerBlueprintTemplate(),t.V(3,0,3));
  const items = t.directoryInstances();
  assert.deepEqual(Array.from(items.values(), i=>i.kind).sort(), ['arm','assembler','battery','battery','belt','belt','belt','belt','flight','flight','gripper','rotor','rotor','rotor','rotor']);
  for (const build of [drone, extended]) {
    const entry = Array.from(items.values()).find(i=>i.groups.includes(build));
    assert.equal(entry.kind,'flight');
    assert.strictEqual(entry.groups[0].parts, build.parts);
  }
  open();
  assert.equal(rows(el).length, 5);
  const item = Array.from(items.values()).find(i=>i.groups.includes(extended));
  rowFor(el,item.folderKey).click();
  assert.deepEqual(rows(el).map(b=>b.dataset.kind).sort(),['battery','flight']);
  rowFor(el,item.key).click();
  assert.equal(t.getSelected().part.id,item.partId);
  assert.match(el('directory-location').textContent,/5 piezas/);
  el('directory-settings').click();
  assert.equal(el('directory-controls').dataset.kind,'flight');
  assert.equal(el('directory-controls').hidden,false);
  el('directory-back').click();
  el('directory-up').click();
  const search = el('directory-search');
  search.value='cinta';search.dispatchEvent({type:'input'});
  assert.deepEqual(rows(el).filter(b=>!b.hidden).map(b=>b.dataset.key),[Array.from(items.values()).find(i=>i.kind==='belt').folderKey]);
});

test('a command stays on its displayed rotor even when the rotors share a named control set',() => {
  const {t,el,open} = room();
  const a = t.spawnRotor(t.V(-1,.1,0)), b = t.spawnRotor(t.V(1,.1,0));
  t.createRotorSet('Ruedas',[a,b]);
  open();
  const keyA='rotor-'+a.id,keyB='rotor-'+b.id;
  const items=t.directoryInstances();rowFor(el,items.get(keyA).folderKey).click();rowFor(el,keyA).click();
  assert.equal(el('directory-command').dataset.command,'rotor-start');
  el('directory-command').click();assert.equal(a.enabled,true);assert.equal(b.enabled,false);
  el('directory-back').click();el('directory-up').click();
  rowFor(el,items.get(keyB).folderKey).click();rowFor(el,keyB).click();
  t.runDirectoryCommand(keyA,'rotor-stop');assert.equal(a.enabled,true);
  el('directory-command').click();assert.equal(b.enabled,true);
  el('directory-command').click();assert.equal(a.enabled,true);assert.equal(b.enabled,false);
});

test('room view follows the live assembly, leaves the player in place and releases a removed target',() => {
  const {t,el,doc,open} = room();
  const drone = t.spawnSavedMechanism(t.propellerBlueprintTemplate(true),t.V(1,0,-1));
  open();const row=rows(el)[0],position = Array.from(t.position);
  row.click();rows(el).find(b=>b.dataset.kind==='flight').click();el('directory-locate').click();
  assert.equal(el('directory-observation').hidden,false);
  const first=t.directoryRoomView();drone.body.position.x+=.24;
  assert.notDeepEqual(Array.from(t.directoryRoomView().eye),Array.from(first.eye));
  assert.deepEqual(Array.from(t.position),position);
  doc.dispatchEvent({type:'keydown',code:'Escape',repeat:false});
  assert.equal(t.directoryRoomView(),null);assert.equal(el('page-mechanisms').dataset.view,'detail');
  el('directory-locate').click();t.removeGroup(drone);t.refreshDirectory();
  assert.equal(el('directory-observation').hidden,true);assert.equal(rows(el).length,0);
  row.click();assert.equal(el('page-mechanisms').dataset.view,'list');
  assert.equal(el('directory-empty').hidden,false);
});

test('a standalone gripper adapted in place appears in an already open directory',() => {
  const {t,el,open} = room(),g=t.addQubit([0,.05,-1]);
  open();assert.equal(rows(el).length,0);
  assert.equal(t.configureGripper(g.parts[0]),true);t.refreshDirectory();
  const folder=rows(el)[0];assert.match(folder.dataset.key,/^mount-/);folder.click();
  const row=rows(el)[0];assert.match(row.dataset.key,/^gripper-/);row.click();
  assert.equal(el('directory-status').textContent,'Pinza libre');
  assert.match(el('directory-reading').textContent,/Capacidad de la pinza/);
});

test('a mount owns its name across a lab reload and filters its own battery and flight controller',() => {
  const {t,el,open}=room();
  const drone=t.spawnSavedMechanism(t.propellerBlueprintTemplate(true),t.V(0,0,-1));
  const other=t.spawnSavedMechanism(t.propellerBlueprintTemplate(true),t.V(2,0,-1));
  const flights=Array.from(t.directoryInstances().values()).filter(item=>item.kind==='flight');
  const item=flights.find(i=>i.groups.includes(drone)),neighbour=flights.find(i=>i.groups.includes(other));
  open();
  rowFor(el,item.folderKey).click();
  el('directory-kind').value='battery';el('directory-kind').dispatchEvent({type:'change'});
  assert.deepEqual(rows(el).filter(b=>!b.hidden).map(b=>b.dataset.kind),['battery']);
  el('directory-edit').click();assert.equal(el('directory-rename').hidden,false);
  el('directory-folder-name').value='Transporte norte';el('directory-rename').dispatchEvent({type:'submit'});
  assert.equal(el('directory-heading').textContent,'Transporte norte');
  el('directory-up').click();
  assert.equal(rowFor(el,item.folderKey).children[1].children[0].textContent,'Transporte norte');
  assert.notEqual(rowFor(el,neighbour.folderKey).children[1].children[0].textContent,'Transporte norte');
  const saved=t.hydrateLabSnapshot(JSON.parse(JSON.stringify(t.saveLab({passive:true}))));
  t.clearNarrativeScene();t.story.scene='campaign';t.story.lab=saved;t.enterLab(false);
  el('wheel-machines').click();
  assert.equal(rowFor(el,item.folderKey).children[1].children[0].textContent,'Transporte norte');
  rowFor(el,item.folderKey).click();
  assert.equal(el('directory-folder-name').value,'Transporte norte');
});
