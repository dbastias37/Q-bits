// node tests/benchmark-disassembly-transaction.cjs [checkout] [families|pieces|mechanism]
// Run serially on both checkouts. The driver and the six stock stations are identical.
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const mode = process.argv[3] || 'families';
assert(['families','pieces','mechanism'].includes(mode));
const createGame = require(path.join(root, 'tests/game-harness.cjs'));
const fixture = require('./assembler-stress-fixture.cjs');

function inventory(t, energy) {
  const parts = t.groups.flatMap(g => g.parts).concat(t.families.flatMap(f =>
    f.items.flatMap(item => item.groups.flatMap(g => g.parts))));
  return crypto.createHash('sha256').update(JSON.stringify(parts.map(p =>
    [p.id,p.shape,p.weight,p.mood.name,energy ? p.mood.energy : null]).sort((a,b) => a[0]-b[0]))).digest('hex');
}

function sample(fullFrame) {
  const {t,sandbox} = createGame({graphics:false});
  const doc = sandbox.document;
  doc.pointerLockElement = t.canvas;
  doc.body.dataset.booting = 'false';
  fixture(t,doc,event => doc.dispatchEvent(event)).setup();
  t.applyPreferences({physicsHz:60,quality:'custom',shadows:'off',fps:60});
  t.setRunning(true);
  if (fullFrame) t.frame(0);
  const members = t.assemblerStations().map(s => t.rotorPart(s.C.baseId).g);
  const initial = inventory(t,!fullFrame);
  const opts = {disassemble:mode !== 'mechanism',byType:mode === 'families',container:mode === 'families' ? undefined : mode};
  const cpuStart = process.cpuUsage();
  const start = performance.now();
  assert(t.startFamilyGrouping(members,opts));
  const times = [performance.now()-start];
  while (t.getFamilyGroupingJob()) {
    assert(times.length < 2000);
    const at = performance.now();
    if (fullFrame) t.frame(times.length*1000/60);
    else t.advanceFamilyGrouping();
    times.push(performance.now()-at);
  }
  // Include the first three frames of the published result on both revisions.
  // The ownership commit may finish on a retained / simulation-frozen frame.
  if(fullFrame)for(let i=0;i<3;i++){
    const at=performance.now();t.frame(times.length*1000/60);times.push(performance.now()-at);
  }
  const cpu = process.cpuUsage(cpuStart);
  assert.equal(t.familyInventoryCount(),1524);
  assert.equal(t.scenePartCount(),2000);
  assert.equal(inventory(t,!fullFrame),initial);
  times.sort((a,b)=>a-b);
  return {cpuMs:(cpu.user+cpu.system)/1000,calls:times.length,p95Ms:times[Math.ceil(times.length*.95)-1],maxMs:times.at(-1),containers:t.families.length};
}
const result = {mode,node:process.version,cpu:os.cpus()[0].model,stations:6,pieces:2000,transferred:1524,work:[],frames:[]};
for (let i=0;i<3;i++) {
  result.work.push(sample(false));
  result.frames.push(sample(true));
}
console.log(JSON.stringify(result,null,2));
