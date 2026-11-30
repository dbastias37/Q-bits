const test=require('node:test');
const assert=require('node:assert/strict');
const {measure}=require('./audit-mechanism-rates.cjs');
const {run}=require('./audit-fast-cube.cjs');
const defaultHz=require('../assets/js/preferences.js').defaults().physicsHz;
for(const hz of [60,120,240]){
  for(const kind of ['pivot','hinge'])test(kind+' reaches 35 degrees at '+hz+' Hz',()=>{
    const s=measure(hz,kind);assert(s.gap<.003);assert(Math.abs(s.angle-35)<1);
  });
  test('held cube stays in front of thin panel and releases calmly at '+hz+' Hz',()=>{
    const s=measure(hz,'grab');assert(s.nearest>.003);assert(s.releaseSpeed<.05);
  });
  test('arm completes physical transfer at '+hz+' Hz', {todo:hz!==defaultHz&&hz===60?'baseline arm stops during pickup':false},()=>{
    const s=measure(hz,'arm');assert.equal(s.cycles,1,s.status);assert(s.transfer>.65);assert.equal(s.remainingGrips,0);
  });
  for(const obstacle of ['cube','panel','floor']){
    const knownFailure=hz===60||hz===120&&obstacle!=='cube';
    test('free 6 m/s cube stays on approach side of '+obstacle+' at '+hz+' Hz',
      {todo:hz!==defaultHz&&knownFailure?'baseline discrete collision crosses the centre at some phases':false},()=>{
        const result=run(hz,obstacle);
        assert.deepEqual(result.results.filter(r=>!r.passed).map(r=>r.gap),[]);
      });
  }
}
