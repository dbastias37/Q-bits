const test=require('node:test'),assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
test('one shadow submission draws all 1,000 original footprints for each enabled style',()=>{
  const {t}=createGame({graphics:false});
  t.clearNarrativeScene();t.story.scene='lab';
  t.makeGroup(Array.from({length:1000},(_,i)=>({id:t.allocateUnitId(),weight:1,shape:'cube',
    p:t.V(i%10*.09,.045+Math.floor(i/100)*.09,Math.floor(i/10)%10*.09),q:t.Q()})));
  const counts={};
  for(const shadows of ['off','soft','sharp']){
    t.getVisuals().shadows=shadows;
    Object.assign(t.renderCounts,{active:true,calls:0,triangles:0,lines:0});
    t.drawQubits();counts[shadows]={calls:t.renderCounts.calls,triangles:t.renderCounts.triangles};
  }
  for(const mode of ['soft','sharp'])assert.equal(counts[mode].calls-counts.off.calls,1,mode);
  assert.equal(counts.soft.triangles-counts.off.triangles,2000);
  assert(counts.sharp.triangles-counts.off.triangles>=2000);
});
