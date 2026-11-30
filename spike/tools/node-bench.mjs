import fs from 'node:fs';
import os from 'node:os';
import {performance} from 'node:perf_hooks';
import legacy from './legacy.cjs';
import {cannonReference} from '../adapters/cannon-reference.mjs';
import {makeRun,protocol,cases,order,stats} from '../workload.mjs';
import {engineVersion,initPhysics} from '../adapters/rapier.mjs';

const data=JSON.parse(fs.readFileSync(new URL('../scenes.json',import.meta.url)));
await initPhysics();
const keepAwake=process.argv.includes('--awake-pile'), output=process.argv.slice(2).find(a=>!a.startsWith('--'));
const report={environment:{node:process.version,cpu:os.cpus()[0].model,rapier:engineVersion()},protocol,keepAwake,runs:[]};
for (const id of (keepAwake?['pile']:cases)) for (const hz of [60,240]) for (let rep=0;rep<protocol.repetitions;rep++) {
  for (const engine of order(rep)) {
    const reference=engine==='cannon'?cannonReference(legacy.setupOriginal(id,hz),data.scenes[id],hz,keepAwake):null;
    const run=await makeRun(data,id,hz,reference,keepAwake);
    try {
      for (let f=0;f<protocol.warmup;f++) {run.prepare(f);run.physics();}
      const initial=run.snapshot(), wall=[], cpu=[];
      for (let f=0;f<protocol.frames;f++) {
        run.prepare(protocol.warmup+f);
        const start=performance.now(), before=process.cpuUsage();
        run.physics();
        const used=process.cpuUsage(before);
        wall.push(performance.now()-start);cpu.push((used.user+used.system)/1000);
      }
      report.runs.push({id,hz,rep:rep+1,engine,initial,final:run.snapshot(),physicsCpu:stats(cpu),wall:stats(wall),samples:{cpu,wall}});
      process.stderr.write([id,hz,rep+1,engine].join(' ')+'\n');
    } finally {run.dispose();}
  }
}
const json=JSON.stringify(report)+'\n';
if(output) fs.writeFileSync(output,json);else process.stdout.write(json);
