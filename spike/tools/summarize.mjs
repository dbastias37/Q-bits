import fs from 'node:fs';
import assert from 'node:assert/strict';
import {cases,order,percentile,protocol} from '../workload.mjs';

const source=process.argv[2]||new URL('../results/',import.meta.url).pathname;
const read=name=>JSON.parse(fs.readFileSync(source+'/'+name+'.json'));
const node=read('node'), chrome=read('chromium');
const inventory={sleep:[2000,2000,0],rotors:[500,129,64],pile:[400,400,0],chassis:[38,5,4]};
const median=values=>percentile(values,.5);
const lines=[],rows=[];
const heavy=['rotors','pile'];
for(const report of [node,chrome]) {
  assert.deepEqual(report.protocol,protocol);
  assert.equal(report.runs.length,48);
}
for(const id of cases) for(const hz of [60,240]) {
  const rowsFor=report=>{
    const rows=report.runs.filter(r=>r.id===id && r.hz===hz);
    assert.deepEqual(rows.map(r=>[r.rep,r.engine]),[0,1,2].flatMap(i=>order(i).map(e=>[i+1,e])));
    for(const r of rows) {
      const {initial,final}=r;
      assert.equal(initial.substeps,protocol.warmup*hz/60);
      assert.equal(final.substeps-initial.substeps,protocol.frames*hz/60);
      for(const snapshot of [initial,final]) {
        assert.deepEqual([snapshot.pieces,snapshot.dynamicBodies,snapshot.joints],inventory[id]);
        assert.equal(snapshot.driven,snapshot.joints);
        assert.ok(Number.isFinite(snapshot.minY) && snapshot.minY>-.005);
        if(id==='sleep') assert.equal(snapshot.sleeping,2000);
        if(id==='pile') assert.ok(snapshot.maxY>.20 && snapshot.maxY<.7);
        if(id==='chassis') assert.ok(snapshot.firstTravelXZ>.025);
      }
    }
    return rows;
  };
  const n=rowsFor(node), c=rowsFor(chrome);
  for(const r of n) assert.equal(r.samples.cpu.length,protocol.frames);
  for(const r of c) {
    for(const phase of ['physics','render','raf','physicsThread','renderThread'])
      assert.equal(r.samples[phase].length,protocol.frames,'Faltan muestras de '+phase);
    assert.equal(r.meta.instances.cube+r.meta.instances.coupler,inventory[id][0]);
    if(r.gpu.supported) assert.equal(r.gpu.samples.length+r.gpu.disjoint+r.gpu.expired,protocol.frames);
  }
  const metric=(list,engine,get)=>median(list.filter(r=>r.engine===engine).map(get));
  const pair=(list,get)=>['cannon','rapier'].map(e=>metric(list,e,get));
  const nodeCpu=pair(n,r=>r.physicsCpu.mean),thread=pair(c,r=>r.threadCpu.physics.mean);
  rows.push({id,hz,node:nodeCpu,chromium:thread,nodeRatio:nodeCpu[0]/nodeCpu[1],chromeRatio:thread[0]/thread[1]});
  for(const engine of ['cannon','rapier']) {
    const current=c.filter(r=>r.engine===engine);
    const available=current.every(r=>r.gpu.ms);
    lines.push({id,hz,engine,physics:metric(c,engine,r=>r.threadCpu.physics.mean),render:metric(c,engine,r=>r.threadCpu.render.mean),
      gpu:available?metric(c,engine,r=>r.gpu.ms.mean):null,raf:metric(c,engine,r=>r.raf.mean),
      rafP95:metric(c,engine,r=>r.raf.p95),gpuSamples:current.reduce((s,r)=>s+r.gpu.samples.length,0)});
  }
}
const performanceGate={};
for(const hz of [60,240]) performanceGate[hz]=rows.filter(r=>r.hz===hz && heavy.includes(r.id)).every(r=>r.nodeRatio>=2 && r.chromeRatio>=2);
const awakePile=[];
if (fs.existsSync(source+'/node-awake.json') || fs.existsSync(source+'/chromium-awake.json')) {
  for (const name of ['node-awake','chromium-awake']) {
    const control=read(name);assert.equal(control.keepAwake,true);
    assert.deepEqual(control.protocol,protocol);assert.equal(control.runs.length,12);
    for (const hz of [60,240]) {
      const runs=control.runs.filter(r=>r.hz===hz);
      assert.deepEqual(runs.map(r=>[r.rep,r.engine]),[0,1,2].flatMap(i=>order(i).map(e=>[i+1,e])));
      for(const r of runs) {
        assert.equal(r.id,'pile');
        for(const state of [r.initial,r.final]) {
          assert.equal(state.sleeping,0);assert.equal(state.dynamicBodies,400);
          assert.ok(state.minY>-.005 && state.maxY>.20 && state.maxY<.7);
        }
        assert.equal(r.initial.substeps,protocol.warmup*hz/60);
        assert.equal(r.final.substeps-r.initial.substeps,protocol.frames*hz/60);
      }
      const [cannon,rapier]=['cannon','rapier'].map(engine=>median(runs.filter(r=>r.engine===engine).map(r=>{
        const metric=r.physicsCpu??r.threadCpu.physics;assert.equal(metric.n,protocol.frames);return metric.mean;
      })));
      awakePile.push({name,hz,cannon,rapier,ratio:cannon/rapier});
    }
  }
}
console.log(JSON.stringify({physics:rows,chromium:lines,performanceGate,awakePile},null,2));
