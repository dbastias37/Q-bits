// The engine module is loaded only after a caller selects Jolt. Worlds can be
// destroyed between sessions while the Emscripten module remains reusable.
export const version = '1.1.2';
let loading;

export function loadJolt() {
  if (!loading) {
    // The official threaded build cannot deliver the game's synchronous JS
    // material and contact callbacks on worker threads. See PHYSICS_COMPATIBILITY.
    loading = import('./jolt-physics.wasm.js')
      .then(module => module.default({onAbort(){ loading = undefined; }}))
      .then(J => ({J, version, workers: 0}))
      .catch(error => {
        loading = undefined;
        throw error;
      });
  }
  return loading;
}
