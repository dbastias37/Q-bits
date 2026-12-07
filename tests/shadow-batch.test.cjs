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

test('a sleeping polygon shadow follows teleports and rotations just like a moving piece',()=>{
 const {t}=createGame({graphics:false});t.clearNarrativeScene();t.story.scene='lab';
 const g=t.addQubit([-.2,.35,.15],1,'pyramid');g.body.sleep();t.getVisuals().shadows='sharp';
 t.drawQubits();const first=g.restingShadow;
 assert(first.vertices.length);
 t.drawQubits();assert.equal(g.restingShadow,first);
 g.body.position.x+=.4;g.body.quaternion.setFromEuler(.25,.5,-.4);
 t.drawQubits();const moved=g.restingShadow;
 assert.notDeepEqual(moved.vertices,first.vertices);
 const pose=t.poses(g)[0],q=t.Q();q.copy(g.body.quaternion);
 const twin=t.makeGroup([{id:t.allocateUnitId(),weight:1,shape:'pyramid',p:pose.p,q:pose.q}],q);
 twin.body.sleep();t.drawQubits();
 assert.deepEqual(moved.vertices,twin.restingShadow.vertices);
});

test('raising a cube widens the projected penumbra and dims its centre',()=>{
 const {t}=createGame({graphics:false});t.clearNarrativeScene();t.story.scene='lab';
 const g=t.addQubit([0,.045,0]);g.body.sleep();t.getVisuals().shadows='sharp';
 function sample(clearance){
  g.body.position.y=.045+clearance;
  t.drawQubits();
  const v=g.restingShadow.vertices;
  const outerRadius=Math.hypot(v[6]-v[0],v[8]-v[2]);
  return {penumbra:outerRadius*(1-v[4]),peak:v[5]};
 }
 const contact=sample(0),floating=sample(.3),raised=sample(.8);
 assert(contact.penumbra<.01);
 assert(floating.penumbra>contact.penumbra&&raised.penumbra>floating.penumbra);
 assert(contact.peak>floating.peak&&floating.peak>raised.peak);
});

test('a mineral outside the camera still casts its visible floor shadow',()=>{
 const {t}=createGame({graphics:false});t.clearNarrativeScene();t.story.scene='lab';
 t.setLook({camera:[0,1,0],yaw:0,pitch:-.55});t.resize();t.beginVisibilityFrame();
 const p=t.V(0,3,-2),size=.09;
 assert.equal(t.visibilityFrustum.intersectsSphere(p.x,p.y,p.z,size+.025),false);
 t.cargos.push({mineral:'copper',size,body:{position:p,quaternion:t.Q()}});
 Object.assign(t.renderCounts,{active:true,calls:0});
 t.getVisuals().shadows='off';t.drawCargos();assert.equal(t.renderCounts.calls,0);
 t.getVisuals().shadows='sharp';t.drawCargos();assert.equal(t.renderCounts.calls,1);
});
