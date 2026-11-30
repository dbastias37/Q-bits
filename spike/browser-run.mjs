import {protocol,stats} from './workload.mjs';
const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));

// Timer queries are asynchronous. A disjoint event invalidates outstanding
// samples, and a missing/timed-out result stays missing (never zero).
function gpuTimers(gl) {
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pending=[], values=[], timeoutMs=1500;
  let disjoint=0, expired=0;
  function poll() {
    if (!ext) return;
    if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
      disjoint+=pending.length;
      for (const q of pending) gl.deleteQuery(q);
      pending.length=0;
      return;
    }
    while (pending.length && gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)) {
      const q=pending.shift();values.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);
    }
  }
  return {
    start() {if (ext) {const q=gl.createQuery();gl.beginQuery(ext.TIME_ELAPSED_EXT,q);pending.push(q);}},
    end() {if (ext) gl.endQuery(ext.TIME_ELAPSED_EXT);},poll,
    async finish() {
      const start=performance.now();
      while (pending.length && performance.now()-start<timeoutMs) {await raf();poll();}
      expired=pending.length;
      for (const q of pending) gl.deleteQuery(q);
      return {supported:!!ext,disjoint,expired,ms:stats(values),samples:values};
    }
  };
}
export async function measureBrowser(run,view,config=protocol,trace=false) {
  const canvas=view.gl.canvas, bounds=canvas.getBoundingClientRect();
  if(document.hidden || getComputedStyle(canvas).visibility!=='visible' || !bounds.width || !bounds.height)
    throw Error('La medición necesita un lienzo visible');
  const gpu=gpuTimers(view.gl), samples={physics:[],render:[],raf:[]};
  let initial,previous;
  for (let i=0;i<config.warmup+config.frames;i++) {
    if (i===config.warmup) initial=run.snapshot();
    const stamp=await raf();
    if (i>config.warmup) samples.raf.push(stamp-previous);
    previous=stamp;
    const measuring=i>=config.warmup;
    run.prepare(i);
    if (measuring && trace) performance.mark('qbits.physics.begin');
    const start=performance.now();run.physics();const physicalEnd=performance.now();
    if (measuring && trace) performance.mark('qbits.physics.end');
    if (measuring) gpu.start();
    if (measuring && trace) performance.mark('qbits.render.begin');
    const drawStart=performance.now();view.draw();const drawEnd=performance.now();
    if (measuring && trace) performance.mark('qbits.render.end');
    if (measuring) {
      gpu.end();gpu.poll();samples.physics.push(physicalEnd-start);samples.render.push(drawEnd-drawStart);
    }
  }
  samples.raf.push((await raf())-previous);
  if (view.gl.isContextLost()) throw Error('Contexto WebGL perdido');
  return {initial,final:run.snapshot(),meta:view.meta,physics:stats(samples.physics),render:stats(samples.render),
    raf:stats(samples.raf),gpu:await gpu.finish(),samples};
}
