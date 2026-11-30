const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const createGame=require('./game-harness.cjs');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/game.js'),'utf8'),at=source.lastIndexOf('})();');
function lab(){
 const game=createGame({graphics:false,gameSource:source.slice(0,at)+'window.__mechanicalMood={moodVisualPose,groupWilling,beginMoodEpisode,speech,gameScene,beginEncounter,finishEncounter};'+source.slice(at)}),{t,sandbox}=game;
 t.clearNarrativeScene();Object.assign(t.story,{ready:true,scene:'lab',mode:'playing',phase:'idle'});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;return game;
}
function state(t){return JSON.stringify(t.groups.map(g=>({p:g.body.position.toArray(),q:g.body.quaternion.toArray(),v:g.body.velocity.toArray(),w:g.body.angularVelocity.toArray(),parts:g.parts.map(p=>({id:p.id,mood:p.mood}))})));}
function excite(g,kind){for(const p of g.parts)Object.assign(p.mood,{state:kind,blend:kind==='excited'?[0,1,0]:[0,0,1],severity:2,energy:.9});}
for(const mood of ['excited','restless'])test(`${mood} gestures preserve the physical pose of both attached rotor tips`,()=>{
 const {t,sandbox}=lab(),rotor=t.spawnRotor(t.V(0,.3,0)),pair=t.rotorGroups(rotor);
 for(const g of pair)excite(g,mood);const before=state(t);
 for(const g of pair){const pose=t.poses(g)[0];assert.equal(sandbox.__mechanicalMood.moodVisualPose(g,pose),pose,'a joint endpoint must not bob or twist independently of its collider');}
 assert.equal(state(t),before,'rendering preserves moods, charge, identities and physical state');
});
test('a real gripper and its held single cube keep their contact pose while moods remain available',()=>{
 const {t,sandbox}=lab(),gripper=t.addQubit([0,.145,0]),payload=t.addQubit([0,.05,0]);
 assert(t.configureGripper(gripper.parts[0],{}));assert(t.gripperGrab(gripper.parts[0].id));
 excite(gripper,'excited');excite(payload,'restless');const before=state(t);
 for(const g of [gripper,payload]){const pose=t.poses(g)[0];assert.equal(sandbox.__mechanicalMood.moodVisualPose(g,pose),pose);}
 assert.equal(state(t),before);assert.equal(t.robotGrips.size,1);
});
for(const mood of ['excited','restless'])test(`a free ${mood} Q-bit retains its render-only gesture`,()=>{
 const {t,sandbox}=lab(),g=t.addQubit([0,.045,0]);excite(g,mood);const pose=t.poses(g)[0],before=state(t),visual=sandbox.__mechanicalMood.moodVisualPose(g,pose);
 assert.notEqual(visual,pose);assert(visual.p.distanceTo(pose.p)>0||Math.abs(visual.q.z-pose.q.z)>0,'the free unit still expresses its mood');
 assert.equal(state(t),before,'the gesture never changes the collider or emotional state');
});

test('disabling emotion suspends reactions and collision listeners; re-enabling restores the archived state',()=>{
 const {t,sandbox}=lab(),api=sandbox.__mechanicalMood,g=t.addQubit([0,.045,0]),part=g.parts[0],m=part.mood;
 excite(g,'restless');Object.assign(m,{restLeft:30,agitation:.8,reason:'bloqueado',energy:.4});
 assert.equal(api.groupWilling(g),false);
 const pose=t.poses(g)[0],id=part.id,actions=()=>g.body._listeners?.collide?.length||0;
 const before=actions();assert(before>0);
 t.applyPreferences({cubeEmotions:false});
 assert.equal(api.speech.people.size,0);assert.equal(actions(),before-1);assert(api.groupWilling(g));
 assert.equal(api.moodVisualPose(g,pose),pose);
 const archived=JSON.stringify([m.state,m.reason,m.restLeft,m.fullTime,m.idle,m.agitation,m.blend]);
 for(let i=0;i<240;i++)t.updateMoods(1/240);
 assert(m.energy>.4);assert.equal(part.id,id);
 assert.equal(JSON.stringify([m.state,m.reason,m.restLeft,m.fullTime,m.idle,m.agitation,m.blend]),archived);
 const other=t.addQubit([1,.045,0]);api.beginMoodEpisode(other.parts[0].mood,'bloqueado');
 assert.equal(other.parts[0].mood.state,'neutral');assert.equal(api.speech.people.size,0);
 m.energy=.01;assert.equal(api.groupWilling(g),false);m.energy=.5;
 t.updateMoodCallout({g,part});assert.equal(sandbox.document.getElementById('mood-state-description').textContent,'Sin emociones');
 t.applyPreferences({cubeEmotions:true});assert.equal(actions(),before);assert(api.speech.people.has(other.parts[0].id));assert.equal(api.groupWilling(g),false);
 assert.notEqual(api.moodVisualPose(g,pose),pose);
 t.updateMoods(1/60);assert(m.restLeft<30);
});
test('neutral mode preserves charge during rest and real route travel, and respects the guided care encounter',()=>{
 function exercise(enabled){
  const {t,sandbox}=lab(),g=t.addQubit([.3,.045,.3]),m=g.parts[0].mood;
  t.applyPreferences({cubeEmotions:enabled});
  m.energy=.65;t.updateMoods(1/60);const rest=m.energy;
  assert(t.startRoute(g,t.V(.8,.045,.3),true));
  for(let i=0;i<100&&t.navigationJobs.size;i++)t.runNavigationJobs();
  assert(g.route);
  g.body.position.x+=.04;t.updateMoods(1/60);assert(m.energy<rest);
  return [rest,m.energy];
 }
 assert.deepEqual(exercise(false),exercise(true));
 const {t,sandbox}=lab(),api=sandbox.__mechanicalMood;
 t.applyPreferences({cubeEmotions:false});api.gameScene('intro');assert.equal(sandbox.document.body.dataset.cubeEmotions,'on');
 t.beginCampaignLevel(9);assert(t.story.encounter);assert.equal(sandbox.document.body.dataset.cubeEmotions,'on');
 api.finishEncounter();assert.equal(sandbox.document.body.dataset.cubeEmotions,'off');
});

test('the charged sleeping batch observes a partial charge, a wake and a later battery debit',()=>{
 function run(batched){
  const {t}=lab();t.applyPreferences({cubeEmotions:false,physicsHz:240});
  const full=t.addQubit([1,.045,0]),partial=t.addQubit([-1,.045,0]);
  full.parts[0].mood.energy=1;partial.parts[0].mood.energy=.32;full.body.sleep();partial.body.sleep();
  const frame=()=>{if(batched)t.advanceSimulation(1/60);else for(let i=0;i<4;i++)t.stepSimulation(1/240);};
  for(let i=0;i<12;i++)frame();
  const recovery=partial.parts[0].mood.energy;assert(recovery>.32);assert.equal(full.parts[0].mood.energy,1);
  full.parts[0].mood.energy=.4;frame();assert(full.parts[0].mood.energy>.4);
  full.body.wakeUp();frame();
  return [full.parts[0].mood.energy,partial.parts[0].mood.energy];
 }
 assert.deepEqual(run(true),run(false));
});
