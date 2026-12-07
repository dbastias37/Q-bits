// Run with Node 24. Each repetition starts a fresh process and the catalog plant.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {openLab, useEngine} from './engine-fixture.mjs';

const engine = process.argv[2];
const hz = 240, dt = 1/hz, warmup = 5*hz, samples = 8*hz;
if (engine) {
  assert(['cannon', 'jolt'].includes(engine));
  const game = openLab(), {t, api} = game;
  t.applyPreferences({physicsHz:hz});
  Object.assign(t.story, {started:false, mode:'menu'});
  assert(api.factory.open());
  const backend = await useEngine(game, engine);
  try {
    assert(api.factory.play());
    for (let i=0; i<warmup; i++) t.stepSimulation(dt);
    const durations=[], start=process.cpuUsage();
    for (let i=0; i<samples; i++) {
      const before=performance.now();
      t.stepSimulation(dt);
      durations.push(performance.now()-before);
    }
    const used=process.cpuUsage(start), plant=t.getFactoryPlant();
    assert.equal(plant.phase,'running');
    durations.sort((a,b)=>a-b);
    const memory=process.memoryUsage();
    console.log(JSON.stringify({engine,cpuMs:(used.user+used.system)/(samples*1000),
      p95Ms:durations[Math.ceil(samples*.95)-1],p99Ms:durations[Math.ceil(samples*.99)-1],
      bodies:t.world.bodies.length, issued:plant.issued.map(items=>items.length),
      transfers:plant.transfers,rss:memory.rss,heap:memory.heapUsed,wasm:backend.metrics().wasmBytes??null}));
  } finally { backend.dispose(); }
} else {
  const runs=[];
  for(let i=0;i<3;i++){
    for(const name of (i%2?['jolt','cannon']:['cannon','jolt'])){
      const result=execFileSync(process.execPath,[fileURLToPath(import.meta.url),name],{encoding:'utf8'});
      runs.push({repetition:i+1,...JSON.parse(result)});
    }
  }
  console.log(JSON.stringify({hz,warmup,samples,node:process.version,runs},null,2));
}
