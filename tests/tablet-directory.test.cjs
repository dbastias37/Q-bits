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

test('directory contains installed builds and their real pieces, with one row per controller',() => {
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
  assert.deepEqual(Array.from(items.values(), i=>i.kind).sort(), ['arm','assembler','belt','flight','flight']);
  for (const build of [drone, extended]) {
    const entry = Array.from(items.values()).find(i=>i.groups.includes(build));
    assert.equal(entry.kind,'flight');
    assert.strictEqual(entry.groups[0].parts, build.parts);
  }
  open();
  assert.equal(rows(el).length, 5);
  const item = Array.from(items.values()).find(i=>i.groups.includes(extended));
  rowFor(el,item.key).click();
  assert.equal(t.getSelected().part.id,item.partId);
  assert.match(el('directory-location').textContent,/5 piezas/);
  el('directory-settings').click();
  assert.equal(el('directory-controls').dataset.kind,'flight');
  assert.equal(el('directory-controls').hidden,false);
  el('directory-back').click();
  const search = el('directory-search');
  search.value='cinta';search.dispatchEvent({type:'input'});
  assert.deepEqual(rows(el).filter(b=>!b.hidden).map(b=>b.dataset.key),[Array.from(items.values()).find(i=>i.kind==='belt').key]);
});

test('a command stays on its displayed rotor even when the rotors share a named control set',() => {
  const {t,el,open} = room();
  const a = t.spawnRotor(t.V(-1,.1,0)), b = t.spawnRotor(t.V(1,.1,0));
  t.createRotorSet('Ruedas',[a,b]);
  open();
  const keyA='rotor-'+a.id,keyB='rotor-'+b.id;
  rowFor(el,keyA).click();
  assert.equal(el('directory-command').dataset.command,'rotor-start');
  el('directory-command').click();assert.equal(a.enabled,true);assert.equal(b.enabled,false);
  rowFor(el,keyB).click();
  t.runDirectoryCommand(keyA,'rotor-stop');assert.equal(a.enabled,true);
  el('directory-command').click();assert.equal(b.enabled,true);
  el('directory-command').click();assert.equal(a.enabled,true);assert.equal(b.enabled,false);
});

test('room view follows the live assembly, leaves the player in place and releases a removed target',() => {
  const {t,el,doc,open} = room();
  const drone = t.spawnSavedMechanism(t.propellerBlueprintTemplate(true),t.V(1,0,-1));
  open();const row=rows(el)[0],position = Array.from(t.position);
  row.click();el('directory-locate').click();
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
  const row=rows(el)[0];assert.match(row.dataset.key,/^gripper-/);row.click();
  assert.equal(el('directory-status').textContent,'Pinza libre');
  assert.match(el('directory-reading').textContent,/Capacidad de la pinza/);
});
