/* Short, loudness-matched UI cues. Nothing in this module runs on the game clock. */
(function (root) {
  'use strict';

  const clips = [
    'game-click-primary', 'game-click-secondary', 'qbit-pickup', 'qbit-drop', 'context-hover', 'context-click',
    'ui-click', 'ui-open', 'ui-close', 'ui-back', 'ui-forward',
    'ui-confirm', 'ui-error', 'ui-toggle', 'ui-tick'
  ];
  const controls = 'button,summary,select,input,[role="button"],[role="tab"],[role="switch"],#context-dismiss';
  const quietInput = new Set(['ui-hover', 'context-hover', 'ui-tick']);
  // Keep the interaction's priority even when two interactions share a recording.
  const recordingFor = new Map([
    ['ui-hover', 'context-hover'], // The supplied ui-hover.ogg is silent.
    ['context-hover', 'context-click'],
    ['qbit-stow', 'qbit-drop'],
    ['qbit-place', 'qbit-pickup']
  ]);

  function create(host) {
    const doc = host.document;
    const buffers = new Map(), missing = new Set();
    let context, master, loading, resuming, pending, voice, forwarded, hovered;
    let enabled = true, volume = .65, unlocked = false, initialized = false;
    let nextLightCue = 0, pointerX, pointerY, hoverTimer;

    function preload() {
      if (loading) return loading;
      try {
        const Context = host.AudioContext || host.webkitAudioContext;
        if (!Context || !host.fetch) return;
        context = new Context();
        master = context.createGain();
        master.gain.value = enabled ? volume : 0;
        master.connect(context.destination);
      } catch { return; }
      loading = Promise.all(clips.map(async id => {
        try {
          const response = await host.fetch('assets/audio/ui/' + id + '.ogg');
          if (!response.ok) throw Error('HTTP ' + response.status);
          const buffer = await context.decodeAudioData(await response.arrayBuffer());
          buffers.set(id, buffer);
        } catch { missing.add(id); }
      }));
      return loading;
    }

    function cancelHover() {
      host.clearTimeout(hoverTimer);
      hoverTimer = undefined;
    }

    function stop() {
      pending = null;
      if (!voice) return;
      const { source, gain } = voice, now = context.currentTime;
      voice = null;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(1, now);
      gain.gain.linearRampToValueAtTime(0, now + .004);
      source.stop(now + .004);
    }

    function play(id, point) {
      const buffer = buffers.get(recordingFor.get(id) || id);
      if (!unlocked || !enabled || !volume || doc.hidden || doc.hasFocus?.() === false || !buffer) return;
      if (context.state !== 'running') {
        // A first tap may finish unlocking just after click. Never replay an old gesture.
        if (resuming && !quietInput.has(id)) pending = { id, point: point && { x: point.x, y: point.y, z: point.z }, at: host.performance.now() };
        return;
      }
      if (!quietInput.has(id)) cancelHover();
      const now = context.currentTime;
      if (quietInput.has(id) && (now < nextLightCue || (voice && !quietInput.has(voice.id) && now < voice.protectUntil))) return;
      // A sweep or a multi-slot machine action can move several cubes at once.
      if ((id === 'qbit-stow' || id === 'qbit-place') && voice?.id === id && now < voice.protectUntil) return;
      stop();
      const source = context.createBufferSource(), gain = context.createGain();
      source.buffer = buffer;
      source.connect(gain);
      const pan = point && host.QBitsSpatialAudio?.createPanner(context, point);
      gain.connect(pan || master);
      if (pan) pan.connect(master);
      voice = { id, source, gain, protectUntil: now + Math.min(source.buffer.duration, .16) };
      source.onended = () => {
        if (voice?.source === source) voice = null;
        source.disconnect();
        gain.disconnect();
        pan?.disconnect();
      };
      source.start(now);
      nextLightCue = now + .085;
    }

    function unlock(event) {
      if (!event.isTrusted || doc.hidden) return;
      if (event.type === 'pointerdown') {
        cancelHover();
        if (event.pointerType === 'touch' || event.pointerType === 'pen') return;
      }
      if (!unlocked && host.navigator?.userActivation?.isActive === false) return;
      unlocked = true;
      // The workshop can be entered without passing through Comenzar or Despertar.
      host.QBitsPressAudio?.unlock();
      if (!context) preload();
      if (!context || context.state === 'running' || resuming) return;
      resuming = context.resume().then(() => {
        const first = pending;
        pending = null;
        if (first && host.performance.now() - first.at < 200) play(first.id, first.point);
      }).catch(() => { pending = null; }).finally(() => { resuming = null; });
    }

    function configure(settings) {
      enabled = settings.uiSounds !== false;
      if (Number.isFinite(settings.uiVolume)) volume = Math.max(0, Math.min(100, settings.uiVolume)) / 100;
      if (!enabled || !volume) { cancelHover(); stop(); }
      if (master) master.gain.setTargetAtTime(enabled ? volume : 0, context.currentTime, .006);
    }

    function controlFor(target) {
      const el = target?.closest?.(controls);
      if (!el || el.disabled || el.closest('[hidden],[inert],[aria-hidden="true"],[aria-disabled="true"],fieldset:disabled')) return null;
      return el;
    }

    // A remapped key or a gamepad may explicitly activate one DOM control via click()/change.
    // Ignore other synthetic events, including mirrored tablet buttons and layout focus.
    function forwardControl(el) {
      forwarded = el;
      queueMicrotask(() => { if (forwarded === el) forwarded = null; });
    }

    function feedback(event, id, point) {
      if (event?.isTrusted || event?.source === 'gamepad' || (forwarded && event?.target === forwarded)) play(id, point);
    }

    function activation(el) {
      if (el.closest('.context-host')) return 'context-click';
      if (el.dataset.uiSound) return el.dataset.uiSound === 'handled' ? null : el.dataset.uiSound;
      if (el.tagName === 'SUMMARY') return el.parentElement.open ? 'ui-close' : 'ui-open';
      if (el.hasAttribute('aria-expanded')) return el.getAttribute('aria-expanded') === 'true' ? 'ui-close' : 'ui-open';
      if (el.matches('[role="tab"],.store-filter')) return el.matches('[aria-selected="true"],[aria-pressed="true"]') ? null : 'ui-forward';
      if (el.matches('[aria-pressed],[role="switch"]')) return 'ui-toggle';
      return 'ui-click';
    }

    function route(event) {
      if (!event.isTrusted && event.target !== forwarded) return;
      const el = controlFor(event.target);
      if (!el || el.closest('[data-binding-capture="keyboard"],[data-binding-capture="gamepad"]')) return;
      let id;
      if (el.matches('input,select')) {
        if (el.dataset.uiSound === 'handled') return;
        if (event.type === 'input' && el.type === 'range') id = 'ui-tick';
        if (event.type === 'change') {
          if (el.matches('select,input[type="color"]')) id = el.closest('.context-host') ? 'context-click' : 'ui-tick';
          if (el.type === 'checkbox' || el.type === 'radio') id = 'ui-toggle';
        }
      } else if (event.type === 'click' && event.button === 0) id = activation(el);
      if (id) play(id);
    }

    function pointerMove(event) {
      if (!event.isTrusted || event.pointerType !== 'mouse' || event.buttons || doc.pointerLockElement || !enabled || !volume) return;
      // Opening a submenu under the cursor or moving between a button's SVG children is silent.
      if ((!event.movementX && !event.movementY) || (event.clientX === pointerX && event.clientY === pointerY)) return;
      pointerX = event.clientX; pointerY = event.clientY;
      const el = controlFor(event.target);
      if (el === hovered) return;
      cancelHover();
      hovered = el;
      if (el && el.id !== 'context-dismiss' && el.id !== 'touch-context' &&
          !el.closest('[data-binding-capture="keyboard"],[data-binding-capture="gamepad"]')) {
        hoverTimer = host.setTimeout(() => {
          if (!doc.pointerLockElement && el.isConnected && el.matches(':hover') && controlFor(el))
            play(el.closest('.context-host') ? 'context-hover' : 'ui-hover');
        }, 45);
      }
    }

    function init(settings) {
      configure(settings);
      if (initialized) return;
      initialized = true;
      preload();
      for (const type of ['pointerdown', 'pointerup', 'keydown', 'click'])
        doc.addEventListener(type, unlock, { capture: true, passive: true });
      for (const type of ['click', 'input', 'change'])
        doc.addEventListener(type, route, { capture: true, passive: true });
      doc.addEventListener('pointermove', pointerMove, { passive: true });
      doc.addEventListener('pointerout', event => { if (!event.relatedTarget) { hovered = null; cancelHover(); } });
      const reset = () => { hovered = null; cancelHover(); stop(); };
      host.addEventListener('blur', reset);
      doc.addEventListener('visibilitychange', () => { if (doc.hidden) reset(); });
    }

    return { init, configure, play, feedback, forwardControl, preload,
      getState: () => ({ loaded: [...buffers.keys()], missing: [...missing], enabled, volume, active: voice?.id || null }) };
  }

  if (typeof module === 'object' && module.exports) module.exports = { create };
  else root.QBitsUIAudio = create(root);
})(typeof window === 'object' ? window : globalThis);
