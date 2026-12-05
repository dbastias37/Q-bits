// Each working wall press owns its motor and its latest completion chime.
(function (root) {
  'use strict';

  function create(host) {
    const buffers = new Map(), voices = new Map();
    let context, master, loading, resuming, retryAfter = 0;
    let unlocked = false, paused = false, enabled = true, volume = .65;

    function preload() {
      if (loading) return loading;
      loading = (async () => {
        if (!host.fetch) return;
        if (!master) {
          const Context = host.AudioContext || host.webkitAudioContext;
          context = host.QBitsGuideAudio?.getContext?.() || (Context && new Context());
          if (!context) return;
          master = context.createGain();
          master.gain.value = enabled ? volume : 0;
          master.connect(context.destination);
        }
        await Promise.all(['loop', 'complete'].map(async kind => {
          if (buffers.has(kind)) return;
          try {
            const response = await host.fetch('assets/audio/ui/press-' + kind + '.ogg');
            if (response.ok) buffers.set(kind, await context.decodeAudioData(await response.arrayBuffer()));
          } catch { /* The other recording can still play. */ }
        }));
      })().catch(() => {}).finally(() => {
        if (buffers.size < 2) {
          retryAfter = Date.now() + 5000;
          loading = null;
        }
      });
      return loading;
    }

    function unlock() {
      unlocked = true;
      if (!loading && Date.now() >= retryAfter) preload();
      if (!resuming && (context?.state === 'suspended' || context?.state === 'interrupted')) {
        resuming = context.resume().catch(() => {}).finally(() => { resuming = null; });
      }
    }

    function stopVoice(voice) {
      if (!voice || voice.stopping) return;
      voice.stopping = true;
      const now = context.currentTime, param = voice.gain.gain;
      if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
      else { param.cancelScheduledValues(now); param.setValueAtTime(param.value, now); }
      param.linearRampToValueAtTime(0, now + .012);
      voice.source.stop(now + .012);
    }

    function start(key, station, kind, point, offset = 0) {
      const buffer = buffers.get(kind);
      if (!buffer) return;
      const now = context.currentTime, source = context.createBufferSource(), gain = context.createGain();
      const pan = host.QBitsSpatialAudio?.createPanner(context, point);
      // The stereo game cues fold down to one channel at the emitter. Give these
      // loudness-matched mono masters the same centre level at equal distance.
      const level = pan ? Math.SQRT1_2 : 1;
      source.buffer = buffer;
      source.loop = kind === 'loop';
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(level, now + .008);
      source.connect(gain);
      gain.connect(pan || master);
      if (pan) pan.connect(master);
      const voice = { source, gain, pan, level, stopping: false };
      station[kind] = voice;
      source.onended = () => {
        source.disconnect(); gain.disconnect(); pan?.disconnect();
        if (station[kind] === voice) station[kind] = null;
        if (!station.loop && !station.complete && voices.get(key) === station) voices.delete(key);
      };
      source.start(now, offset % buffer.duration);
    }

    function sync(key, job, completed, point, camera) {
      if (!unlocked || paused || !enabled || !volume || host.document?.hidden || context?.state !== 'running') return;
      let station = voices.get(key);
      const dx = point.x - camera[0], dy = point.y - camera[1], dz = point.z - camera[2];
      // Avoid constructing HRTF nodes for inaudible machines in a large room.
      if (dx*dx + dy*dy + dz*dz > 24*24) { if (station) remove(key); return; }
      if (!station) {
        if (!(job && buffers.has('loop') || completed && buffers.has('complete'))) return;
        station = { loop: null, complete: null, point };
        voices.set(key, station);
      }
      if (station.point !== point) {
        for (const voice of [station.loop, station.complete]) {
          if (voice?.pan) host.QBitsSpatialAudio.move(voice.pan, point);
        }
        station.point = point;
      }
      if (job && !station.loop) start(key, station, 'loop', point, job.time);
      if (!job && station.loop) { stopVoice(station.loop); station.loop = null; }
      if (completed) {
        stopVoice(station.complete);
        start(key, station, 'complete', point);
        if (station.loop && station.complete) {
          // A new automatic batch may already be pressing when the previous one chimes.
          const param = station.loop.gain.gain, now = context.currentTime;
          param.cancelScheduledValues(now);
          param.setTargetAtTime(station.loop.level * .40, now, .015);
          param.setTargetAtTime(station.loop.level, now + .36, .10);
        }
      }
    }

    function remove(key) {
      const station = voices.get(key);
      if (!station) return;
      voices.delete(key);
      stopVoice(station.loop); stopVoice(station.complete);
    }
    function reset() { for (const key of voices.keys()) remove(key); }
    function setPaused(value) { if (value && !paused) reset(); paused = !!value; }
    function configure(settings) {
      enabled = settings.machineSounds !== false;
      if (Number.isFinite(settings.machineVolume)) volume = Math.min(100, Math.max(0, settings.machineVolume)) / 100;
      if (master) master.gain.setTargetAtTime(enabled ? volume : 0, context.currentTime, .01);
      if (!enabled || !volume) reset();
    }
    host.document?.addEventListener?.('visibilitychange', () => { if (host.document.hidden) reset(); });

    return { preload, unlock, sync, remove, reset, setPaused, configure };
  }

  if (typeof module === 'object' && module.exports) module.exports = { create };
  else root.QBitsPressAudio = create(root);
})(typeof window === 'object' ? window : globalThis);
