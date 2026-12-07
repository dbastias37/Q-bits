const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../assets/js/preferences.js');
const createGame = require('./game-harness.cjs');

function storage(raw = {}) {
  const data = new Map(Object.entries(raw));
  return {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
}

test('legacy culling flags are ignored, including after quality changes, save and reload', () => {
  const store = storage({[P.KEY]: JSON.stringify({culling:false, resolution:75})});
  const tx = P.transaction(store);
  assert.equal(tx.draft.resolution, 75);
  assert.equal('culling' in tx.draft, false);
  P.setQuality(tx.draft, 'high');
  tx.save();
  assert.equal('culling' in P.load(store), false);

  const {t} = createGame({storage:store});
  t.beginVisibilityFrame();
  assert.equal(t.renderVisibility.enabled, true);
});

function settingsFixture() {
  const game = createGame(), {t, sandbox} = game, document = sandbox.document;
  sandbox.localStorage = storage();
  const tabs = ['look', 'performance', 'game', 'audio', 'keyboard', 'mando', 'subtitles'].map(name => {
    const node = document.createElement('button');
    node.dataset.settingsTab = name;
    return node;
  });
  document.querySelector('#settings-screen').querySelectorAll = query => query === '[data-settings-tab]' ? tabs : [];
  Object.assign(t.story, {ready: true, mode: 'pause'});
  t.initSettingsScreen();
  const settings = t.getSettingsScreen();
  settings.open('pause');
  tabs[1].dispatchEvent({type: 'click'});
  return {...game, settings, document, click: id => document.querySelector('#' + id).dispatchEvent({type: 'click'})};
}

test('the performance menu offers no culling control, and the public game API cannot switch it off', () => {
  const {t, api, document} = settingsFixture();
  const controls = document.querySelector('#settings-fields').children.flatMap(row => row.children.flatMap(child => child.children));
  assert(controls.some(control => control.id === 'pref-quality'));
  assert(!controls.some(control => control.id === 'pref-culling'));
  assert.equal('culling' in api, false);
  t.beginVisibilityFrame();
  assert.equal(t.renderVisibility.enabled, true);
});
