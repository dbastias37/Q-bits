const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {create} = require('../assets/js/ui-audio.js');
const preferences = require('../assets/js/preferences.js');

function setup(missing) {
  const requests = [], starts = [], stops = [];
  const doc = new EventTarget(), host = new EventTarget();
  let ctx;
  class Context {
    constructor() { ctx = this; this.currentTime = 0; this.state = 'suspended'; }
    async resume() { this.state = 'running'; }
    async decodeAudioData(id) { return {duration: .25, id}; }
    createGain() {
      const gain = {setValueAtTime(){}, setTargetAtTime(){}, cancelScheduledValues(){}, linearRampToValueAtTime(){}};
      return {gain, connect(){}, disconnect(){}};
    }
    createBufferSource() {
      return {connect(){}, disconnect(){}, start(){ starts.push(this.buffer.id); }, stop(time){ stops.push(time); }};
    }
  }
  const listeners = {};
  doc.addEventListener = (name, fn) => (listeners[name] ||= []).push(fn);
  Object.assign(host, {document:doc, performance, AudioContext:Context, setTimeout, clearTimeout,
    async fetch(url) {
      requests.push(url);
      const file = path.join(__dirname, '..', url);
      assert.equal(fs.readFileSync(file).subarray(0,4).toString(), 'OggS');
      const id = path.basename(url, '.ogg');
      return {ok:id !== missing, arrayBuffer:async () => id};
    }
  });
  const audio = create(host);
  audio.init(preferences.defaults());
  return {audio, requests, starts, stops, doc, host, ctx, async gesture(event = {type:'keydown', isTrusted:true}) {
    for (const fn of listeners[event.type]) fn(event);
    await Promise.resolve();
  }};
}

test('each Ogg is decoded once and contextual hover uses the action click recording', async () => {
  const {audio, requests, starts, ctx, gesture} = setup();
  await Promise.all([audio.preload(), audio.preload()]);
  assert.equal(requests.length, 15);
  assert.equal(new Set(requests).size, 15);
  assert.ok(audio.getState().loaded.includes('qbit-pickup') && audio.getState().loaded.includes('qbit-drop'));
  assert.deepEqual(audio.getState().missing, []);
  assert.ok(!requests.some(s=>s.endsWith('/ui-hover.ogg')));
  audio.play('ui-click');
  assert.deepEqual(starts, []);
  await gesture();
  audio.play('ui-hover');
  ctx.currentTime += .3;
  audio.play('context-hover');
  assert.equal(audio.getState().active, 'context-hover');
  audio.play('context-click');
  audio.play('context-hover');
  assert.deepEqual(starts, ['context-hover', 'context-click', 'context-click']);
});

test('actions preempt hover and ticks, and focus loss or mute cuts the active voice', async () => {
  const {audio, starts, stops, doc, host, ctx, gesture} = setup();
  await audio.preload(); await gesture();
  audio.play('ui-hover');
  audio.play('game-click-secondary');
  audio.play('context-hover');
  audio.play('ui-tick');
  assert.deepEqual(starts, ['context-hover','game-click-secondary']);
  assert.deepEqual(stops, [.004]);
  ctx.currentTime += .2;
  audio.play('context-click');
  audio.configure({uiSounds:false,uiVolume:65});
  audio.play('game-click-primary');
  assert.equal(audio.getState().active,null);
  assert.equal(starts.length,3);
  audio.configure({uiSounds:true,uiVolume:0});
  audio.play('game-click-primary');
  assert.equal(starts.length,3);
  audio.configure({uiSounds:true,uiVolume:32});
  doc.hidden=true;
  audio.play('game-click-primary');
  doc.hidden=false;
  audio.play('game-click-primary');
  assert.deepEqual(starts.slice(2), ['context-click','game-click-primary']);
  host.dispatchEvent(new Event('blur'));
  assert.equal(audio.getState().active,null);
});

test('one unavailable clip leaves the other cues playable', async () => {
  const {audio, starts, gesture} = setup('ui-open');
  await audio.preload(); await gesture();
  assert.deepEqual(audio.getState().missing, ['ui-open']);
  audio.play('ui-open'); audio.play('ui-back');
  assert.deepEqual(starts, ['ui-back']);
});

test('an inventory sweep plays drop once and a placement can play pickup immediately', async () => {
  const {audio, starts, ctx, gesture} = setup();
  await audio.preload(); await gesture();
  audio.play('qbit-stow');
  ctx.currentTime += .05;
  audio.play('qbit-stow');
  audio.play('qbit-place');
  assert.deepEqual(starts, ['qbit-drop','qbit-pickup']);
  audio.configure({uiSounds:false, uiVolume:65});
  audio.play('qbit-stow'); audio.play('qbit-place');
  assert.equal(starts.length,2);
});

test('existing channel levels survive migration and interface settings round-trip independently', () => {
  const old = {volume:12, guideVolume:25, footstepVolume:44, joinVolume:71, music:false};
  const values = new Map([[preferences.KEY, JSON.stringify(old)]]);
  const storage = {getItem:key=>values.get(key), setItem:(key,value)=>values.set(key,value)};
  const tx=preferences.transaction(storage);
  assert.equal(tx.draft.uiVolume,65); assert.equal(tx.draft.uiSounds,true);
  tx.draft.uiVolume=31; tx.draft.uiSounds=false; tx.save();
  const loaded=preferences.load(storage);
  assert.equal(loaded.uiVolume,31); assert.equal(loaded.uiSounds,false);
  for(const [key,value] of Object.entries(old)) assert.equal(loaded[key],value);
  assert.equal(preferences.sanitize({uiVolume:110}).uiVolume,100);
});

test('a trusted game gesture unlocks the press on alternative entries, including with the interface muted', async () => {
  const {audio, host, starts, doc, gesture} = setup();
  const machines = host.QBitsPressAudio = require('../assets/js/press-audio.js').create(host);
  await Promise.all([audio.preload(), machines.preload()]);
  const key = {}, point = {x: 1, y: 1, z: 0}, ear = [0,1,0];
  const tick = () => machines.sync(key, {time: .1}, false, point, ear);
  audio.configure({uiSounds:false});
  await gesture({type:'keydown', isTrusted:false}); tick();
  doc.hidden = true; await gesture(); doc.hidden = false; tick();
  await gesture({type:'pointerdown', pointerType:'touch', isTrusted:true}); tick();
  assert.deepEqual(starts, []);
  await gesture({type:'pointerup', pointerType:'touch', isTrusted:true}); tick();
  await gesture(); tick();
  machines.sync(key, null, true, point, ear);
  assert.deepEqual(starts, ['press-loop','press-complete']);
});
