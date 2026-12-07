// Run with Node 22.12+ or 24. This measures game/solver CPU; browser FPS requires RAF.
// node tests/physics/benchmark.mjs --scenes=independent,drop --output=results.json
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import fixtures from '../cpu-audit-fixtures.cjs';
import { openLab, useEngine } from './engine-fixture.mjs';

const args = Object.fromEntries(process.argv.slice(2).map(arg => arg.replace(/^--/, '').split('=')));
const warmup = Number(args.warmup || 240), samples = Number(args.samples || 60);
const hz = 60, dt = 1 / hz;
const summary = values => {
  const sorted = [...values].sort((a, b) => a-b);
  const pct = q => sorted[Math.ceil(q * sorted.length) - 1];
  return { mean: values.reduce((a,b) => a+b, 0) / values.length, p50: pct(.5), p95: pct(.95), p99: pct(.99), max: sorted.at(-1) };
};
function releasePieces(t, kind) {
  for (const [i, g] of t.groups.entries()) {
    const b = g.body;
    if (kind === 'stack') {
      b.position.set(-3+(i%20)*.145, .045+Math.floor(i/100)*.09, -2+(Math.floor(i/20)%5)*.145);
    } else if (kind === 'drop') {
      b.position.set(-3+(i%40)*.145, .45+Math.floor(i/400)*.16, -2+(Math.floor(i/40)%10)*.145);
    }
    b.quaternion.set(0,0,0,1);
    b.velocity.set(kind === 'move' ? .8 : 0,0,0); b.angularVelocity.set(0,0,0);
    b.wakeUp(); b.aabbNeedsUpdate = true;
  }
  t.world.broadphase.dirty = true;
}
function buildScene(t, f, kind, pieces) {
  if (kind === 'drone') {
    const g = t.spawnSavedMechanism(t.propellerBlueprintTemplate(true), t.V());
    assert(g);
    for (const cell of g.parts.filter(t.isExternalBattery)) {
      cell.mood.energy = 1;
      cell.mood.externalBattery.enabled = true;
    }
    const drone = t.flightForGroup(g);
    t.configureFlight(drone, { height: .35 });
    assert(t.startFlight(drone), drone.status);
    f.distant(pieces - f.count());
  } else if (kind === 'robot') {
    assert(t.spawnSavedMechanism(t.robotArmBlueprintTemplate(), t.V()));
    const arm = t.robotArms[0], tip = t.rotorPart(arm.gripperId);
    t.addQubit([tip.p.x + .09, .046, tip.p.z + .09]);
    t.configureRobotArm(arm, { repeat: true });
    assert(t.startRobotArm(arm));
    f.distant(pieces - f.count());
  } else {
    const free = ['drop','stack','move','churn'].includes(kind);
    f.scene(free ? 'independent' : kind, pieces, kind === 'many-mechanisms' || kind === 'factory');
  }
  assert.equal(f.count(), pieces);
}
function replaceBatch(t, pieces) {
  const count = Math.min(32, pieces);
  const replace = t.groups.slice(0, count).map(g => [g, g.body.position.toArray()]);
  for (const [g,p] of replace) { t.removeGroup(g); t.addQubit(p); }
}
async function trial(kind, pieces, engine) {
  const game = openLab(), { t } = game;
  const f = fixtures(t), initial = performance.now();
  buildScene(t, f, kind, pieces);
  const spawnMs = performance.now() - initial;
  const init = performance.now(), backend = await useEngine(game, engine);
  const initMs = performance.now() - init;
  const worldStep = t.world.step;
  let worldMs = 0;
  t.world.step = function(...args) { const start = performance.now(); try { return worldStep.apply(this, args); } finally { worldMs += performance.now() - start; } };
  try {
    const reset = ['drop','move','stack'].includes(kind);
    const tick = () => { if (kind === 'churn') replaceBatch(t, pieces); t.stepSimulation(dt); };
    if (reset) releasePieces(t, kind);
    for (let i = 0; i < warmup; i++) tick();
    if (reset) releasePieces(t, kind);
    const before = f.inventory(), cpu = process.cpuUsage(), start = performance.now();
    const total = [], integrated = [], sync = [], native = [];
    for (let i = 0; i < samples; i++) {
      const now = performance.now(); worldMs = 0; tick();
      total.push(performance.now()-now); integrated.push(worldMs);
      if (engine === 'jolt') { const m = backend.metrics(); native.push(m.stepMs); sync.push(m.syncMs); }
    }
    const elapsed = performance.now()-start, used = process.cpuUsage(cpu), after = f.inventory(), mem = process.memoryUsage(), metrics = backend.metrics();
    assert.equal(before.pieces,pieces); assert.equal(after.pieces,pieces);
    return { kind, pieces, engine, initMs, spawnMs, elapsedMs: elapsed, before, after, bodyImportMs: metrics.bodyCreationMs ?? null,
      cpuMsPerTick: (used.user + used.system) / (1000 * samples), totalMs: summary(total), worldMs: summary(integrated),
      nativeJoltMs: native.length ? summary(native) : null, syncJoltMs: sync.length ? summary(sync) : null,
      heapUsed: mem.heapUsed, rss: mem.rss, wasmBytes: metrics.wasmBytes ?? null, totalSamplesMs: total, worldSamplesMs: integrated };
  } finally { backend.dispose(); }
}
if (args.case) {
  const [kind, count, engine] = args.case.split(':');
  process.stdout.write(JSON.stringify(await trial(kind, Number(count), engine)));
} else {
  const sizes = (args.sizes || '100,250,500,1000,2000').split(',').map(Number);
  const scenes = (args.scenes || 'independent,drop').split(','), engines = (args.engines || 'cannon,jolt').split(',');
  const repetitions = Number(args.repetitions || 3);
  assert(sizes.every(n => Number.isInteger(n) && n > 0 && n <= 2000));
  assert(engines.every(s => ['cannon','jolt'].includes(s)));
  assert([warmup,samples,repetitions].every(n => Number.isInteger(n) && n > 0));
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const hashes = {};
  for (const file of ['assets/js/game.js','assets/js/cannon.min.js','assets/js/physics/jolt-adapter.mjs','assets/js/physics/jolt-shapes.mjs','assets/js/physics/jolt-constraints.mjs','assets/js/physics/jolt-contacts.mjs','tests/physics/engine-fixture.mjs','tests/physics/benchmark.mjs']) {
    hashes[file] = createHash('sha256').update(readFileSync(root + file)).digest('hex');
  }
  const report = { date: new Date().toISOString(), cpu: os.cpus()[0].model, node: process.version, commit: execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), hashes,
    description: '60 Hz real game fixed ticks, deterministic harness seed 731, no renderer. Fresh process per engine and repetition. Alternating engine order; RSS includes the whole process.', hz, warmup, samples, repetitions, runs: [] };
  for (let iteration = 0; iteration < repetitions; iteration++) for (const kind of scenes) for (const n of sizes) {
    for (const engine of (iteration % 2 ? [...engines].reverse() : engines)) {
      const key = `${kind}:${n}:${engine}`;
      const result = execFileSync(process.execPath, [fileURLToPath(import.meta.url), `--case=${key}`, `--warmup=${warmup}`, `--samples=${samples}`], { encoding: 'utf8' });
      report.runs.push({ repetition: iteration+1, ...JSON.parse(result) });
      if (args.output) writeFileSync(args.output, JSON.stringify(report, null, 2)+'\n');
      console.error(iteration+1, key);
    }
  }
  if (!args.output) console.log(JSON.stringify(report));
}
