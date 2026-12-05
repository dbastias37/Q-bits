// The listener uses the same metres, forward vector and head tilt as the camera.
(function (root) {
  'use strict';

  function create() {
    const listeners = new Set();
    let x = 0, y = 1.68, z = 0, yaw = 0, pitch = 0;
    let fx = 0, fy = 0, fz = -1, ux = 0, uy = 1, uz = 0;

    function move(node, point) {
      if (node.positionX) {
        node.positionX.value = point.x;
        node.positionY.value = point.y;
        node.positionZ.value = point.z;
      } else node.setPosition(point.x, point.y, point.z);
    }

    function apply(listener, position, orientation) {
      if (position) {
        if (listener.positionX) {
          listener.positionX.value = x;
          listener.positionY.value = y;
          listener.positionZ.value = z;
        } else listener.setPosition(x, y, z);
      }
      if (orientation) {
        if (listener.forwardX) {
          listener.forwardX.value = fx;
          listener.forwardY.value = fy;
          listener.forwardZ.value = fz;
          listener.upX.value = ux;
          listener.upY.value = uy;
          listener.upZ.value = uz;
        } else listener.setOrientation(fx, fy, fz, ux, uy, uz);
      }
    }

    function updateListener(camera, heading, tilt) {
      const position = x !== camera[0] || y !== camera[1] || z !== camera[2];
      const orientation = yaw !== heading || pitch !== tilt;
      if (!position && !orientation) return;
      if (position) [x, y, z] = camera;
      if (orientation) {
        yaw = heading; pitch = tilt;
        const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
        fx = -sy * cp; fy = sp; fz = -cy * cp;
        ux = sy * sp; uy = cp; uz = cy * sp;
      }
      for (const listener of listeners) apply(listener, position, orientation);
    }

    function createPanner(context, point, rolloff = 1) {
      if (!context.createPanner || !context.listener) return null;
      if (!listeners.has(context.listener)) {
        apply(context.listener, true, true);
        listeners.add(context.listener);
      }
      const node = context.createPanner();
      node.panningModel = 'HRTF';
      node.distanceModel = 'inverse';
      node.refDistance = 1.5;
      node.rolloffFactor = rolloff;
      node.channelCount = 1;
      move(node, point);
      return node;
    }

    return { createPanner, move, updateListener };
  }

  if (typeof module === 'object' && module.exports) module.exports = { create };
  else root.QBitsSpatialAudio = create();
})(typeof window === 'object' ? window : globalThis);
