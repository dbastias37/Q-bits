const test = require('node:test');
const assert = require('node:assert/strict');
const spatial = require('../assets/js/spatial-audio.js');
const press = require('../assets/js/press-audio.js');
const preferences = require('../assets/js/preferences.js');

function setup(missing) {
  const requests = [], sources = [], panners = [];
  const param = () => ({ value: 0, setValueAtTime(v){ this.value = v; }, setTargetAtTime(v){ this.value = v; },
    linearRampToValueAtTime(v){ this.value = v; }, cancelScheduledValues(){} });
  const axes = names => Object.fromEntries(names.split(' ').map(name => [name, param()]));
  const node = () => ({ connect(output){ this.output = output; }, disconnect(){ this.disconnected = true; } });
  const context = {
    state: 'running', currentTime: 0, destination: {},
    listener: axes('positionX positionY positionZ forwardX forwardY forwardZ upX upY upZ'),
    createGain(){ return {...node(), gain: param()}; },
    createPanner(){ const p = {...node(), ...axes('positionX positionY positionZ')}; panners.push(p); return p; },
    createBufferSource(){
      const s = {...node(), playbackRate: param(), start(time, offset){ this.offset = offset; }, stop(time){ this.stopped = time; }};
      sources.push(s); return s;
    },
    async decodeAudioData(file){ return {file, duration: 3.6}; }
  };
  const host = {document: {}, QBitsGuideAudio: { getContext: () => context }, QBitsSpatialAudio: spatial.create(),
    async fetch(url){ requests.push(url); return {ok: !missing || !url.includes(missing), arrayBuffer: async () => url}; }};
  return {audio: press.create(host), host, context, requests, sources, panners};
}

test('HRTF sources use the camera position, full forward/up basis and authored distance curves', () => {
  const {host, context} = setup(), api = host.QBitsSpatialAudio;
  const ear = [2, 3, 4], point = {x: -1, y: .4, z: 2};
  api.updateListener(ear, Math.PI / 2, Math.PI / 3);
  const p = api.createPanner(context, point), l = context.listener;
  assert.equal(p.panningModel, 'HRTF'); assert.equal(p.distanceModel, 'inverse');
  assert.equal(p.rolloffFactor, 1); assert.equal(p.channelCount, 1);
  assert.deepEqual([l.positionX.value,l.positionY.value,l.positionZ.value], ear);
  assert(Math.abs(l.forwardX.value + .5) < 1e-6); assert(Math.abs(l.forwardY.value - Math.sqrt(.75)) < 1e-6);
  assert(Math.abs(l.forwardZ.value) < 1e-6); assert(Math.abs(l.upX.value - Math.sqrt(.75)) < 1e-6);
  assert(Math.abs(l.upY.value - .5) < 1e-6);
  api.move(p, {x: 9, y: 0, z: 5}); assert.equal(p.positionX.value, 9);
  api.updateListener([3, 4, 5], 0, 0); assert.equal(l.forwardZ.value, -1); assert.equal(l.upY.value, 1);
  assert.equal(api.createPanner(context, point, 0).rolloffFactor, 0);
});

test('two machines have distinct emitters, one loop each and a single chime at the finishing machine', async () => {
  const {audio, requests, sources, panners} = setup();
  await Promise.all([audio.preload(), audio.preload()]); assert.equal(requests.length, 2);
  const a = {}, b = {}, left = {x: -4,y: 1,z: 0}, right = {x: 4,y: 1,z: 0}, ear = [0,1,0];
  audio.sync(a, {time: 1.5}, false, left, ear); assert.equal(sources.length, 0);
  audio.unlock();
  for (let i = 0; i < 100; i++) {
    audio.sync(a, {time: 1.5}, false, left, ear); audio.sync(b, {time: 4}, false, right, ear);
  }
  assert.equal(sources.length, 2); assert.equal(sources[0].offset, 1.5);
  assert.equal(sources[0].output.gain.value, Math.SQRT1_2);
  assert(Math.abs(sources[1].offset - .4) < 1e-6);
  assert(sources.every(s => s.loop)); assert.deepEqual(panners.map(p => p.positionX.value), [-4,4]);
  audio.sync(a, null, true, left, ear); assert(sources[0].stopped > 0);
  assert.equal(sources[1].stopped, undefined); assert.equal(sources[2].loop, false);
  assert.equal(panners.at(-1).positionX.value, -4); sources[0].onended(); sources[2].onended();
  audio.sync(b, {time: .1}, true, right, ear); assert.equal(sources.length, 4);
  audio.setPaused(true); assert(sources[1].stopped && sources[3].stopped);
  audio.sync(b, null, true, right, ear); assert.equal(sources.length, 4);
  audio.setPaused(false); audio.sync(b, {time: 2.3}, false, right, ear); assert.equal(sources.at(-1).offset, 2.3);
  sources[1].onended(); sources[3].onended(); audio.remove(b); assert(sources.at(-1).stopped);
  assert(panners[0].disconnected && panners[1].disconnected);
});

test('machine preferences migrate independently and muting, distance or a missing asset do not queue old sounds', async () => {
  const {audio, host, sources} = setup('complete');
  const config = preferences.sanitize({uiVolume: 21, joinVolume: 8});
  assert.equal(config.machineVolume, 65); assert.equal(config.machineSounds, true);
  assert.equal(preferences.sanitize({...config, machineVolume: 114}).machineVolume, 100);
  audio.configure({...config, machineSounds: false}); await audio.preload(); audio.unlock();
  const key = {}, point = {x: 0,y: 0,z: 0}, ear = [0,0,0];
  audio.sync(key, {time: .3}, true, point, ear); assert.equal(sources.length, 0);
  audio.configure({...config, uiSounds: false}); audio.sync(key, null, true, point, ear); assert.equal(sources.length, 0);
  audio.sync(key, {time: 1}, false, point, [30,0,0]); assert.equal(sources.length, 0);
  audio.sync(key, {time: 1.5}, false, point, ear); assert.equal(sources[0].offset, 1.5);
  audio.sync(key, {time: 2}, false, point, [30,0,0]); assert(sources[0].stopped);
  host.document.hidden = true; audio.sync(key, {time: 3}, true, point, ear); assert.equal(sources.length, 1);
  host.document.hidden = false; audio.configure({...config, machineVolume: 0});
  audio.sync(key, {time: 3}, true, point, ear); assert.equal(sources.length, 1);
});

test('footsteps follow the moving group and a joining impact stays at the seam as the head turns', async () => {
  const {host, context, sources, panners} = setup();
  Object.assign(host, {AbortController, setTimeout, clearTimeout});
  host.document.baseURI = 'https://qbits.test/';
  host.fetch = async url => ({ok:true, json:async () => ({clips:['hit.wav']}), arrayBuffer:async () => url});
  context.decodeAudioData = async () => ({duration:.25});
  const feet = host.QBitsFootsteps = require('../assets/js/footsteps.js').create({host});
  const joins = require('../assets/js/join-audio.js').create({host});
  await Promise.all([feet.preload(), joins.preload()]);
  const key = {}, listener = [0,1,0], point = {x:-1, y:.3, z:-1};
  feet.update(listener, 0, [{key,position:point}], .1); assert(feet.step(key));
  assert(joins.play(point, listener, 0)); assert.equal(panners.length, 2);
  assert(panners.every(p => p.panningModel === 'HRTF' && p.rolloffFactor === 0));
  feet.update(listener, 0, [{key,position:{x:2,y:.6,z:1}}], .1);
  host.QBitsSpatialAudio.updateListener(listener, Math.PI, 0); joins.update(listener, Math.PI, .1);
  assert.equal(context.listener.forwardZ.value, 1);
  assert.equal(panners[0].positionX.value, 2); assert.equal(panners[1].positionX.value, -1);
  sources[1].onended(); assert(panners[1].disconnected);
});

test('a later gesture resumes interrupted machine audio without duplicating pending resume requests', async () => {
  const {audio, context, sources} = setup();
  await audio.preload(); context.state = 'interrupted';
  let resumes = 0, finish;
  context.resume = () => { resumes++; return new Promise(resolve => { finish = resolve; }); };
  audio.unlock(); audio.unlock(); assert.equal(resumes, 1);
  finish(); await new Promise(resolve => setImmediate(resolve));
  audio.unlock(); assert.equal(resumes, 2);
  context.state = 'running'; finish();
  audio.sync({}, {time:.9}, false, {x:0,y:1,z:0}, [0,1,0]);
  assert.equal(sources.length, 1); assert.equal(sources[0].offset, .9);
});

test('a transient preload failure retries the missing recording on interaction and reuses the mixer', async t => {
  const {audio, context, host, sources} = setup(), requests = [];
  let now = 10000, gains = 0, unavailable = true;
  t.mock.method(Date, 'now', () => now);
  const originalGain = context.createGain;
  context.createGain = () => { gains++; return originalGain(); };
  host.fetch = async url => {
    requests.push(url);
    return {ok: !(unavailable && url.endsWith('/press-loop.ogg')), arrayBuffer:async () => url};
  };
  await audio.preload(); assert.equal(gains, 1);
  audio.unlock(); audio.unlock(); assert.equal(requests.length, 2);
  unavailable = false; now += 30000; audio.unlock();
  await audio.preload();
  assert.equal(gains, 1); assert.equal(requests.length, 3);
  assert(requests[2].endsWith('/press-loop.ogg'));
  const key = {}, point = {x:0,y:0,z:0};
  audio.sync(key, {time:1.25}, false, point, [0,1,0]); audio.sync(key, null, true, point, [0,1,0]);
  assert.deepEqual(sources.map(s => s.loop), [true,false]);
});
