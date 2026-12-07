const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/js/preferences.js'),createGame=require('./game-harness.cjs');
function lab(){const game=createGame();game.t.clearNarrativeScene();Object.assign(game.t.story,{ready:true,mode:'playing',scene:'lab',phase:'idle'});return game;}
test('old physics rates are discarded and frame limits survive presets and storage',()=>{
 const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 for(const legacy of [0,120,240,null]){
  storage.setItem(P.KEY,JSON.stringify({physicsHz:legacy,fps:legacy}));
  const tx=P.transaction(storage);
  assert.equal(tx.draft.fps,60);assert.equal('physicsHz' in tx.draft,false);
  tx.draft.fps=30;P.setQuality(tx.draft,'high');tx.save();
  assert.equal(P.load(storage).fps,30);assert.equal('physicsHz' in JSON.parse(map.get(P.KEY)),false);
 }
});
test('changing, discarding and restoring FPS in settings keeps a fixed physics step',()=>{
 const {t,sandbox}=lab(),doc=sandbox.document,screen=doc.querySelector('#settings-screen'),tabs=['look','performance'].map(name=>{const b=doc.createElement('button');b.dataset.settingsTab=name;return b;});
 screen.querySelectorAll=q=>q==='[data-settings-tab]'?tabs:[];t.initSettingsScreen();const settings=t.getSettingsScreen(),click=id=>doc.querySelector('#'+id).dispatchEvent({type:'click'});
 settings.open('pause');tabs[1].dispatchEvent({type:'click'});
 const change=fps=>{const select=doc.querySelector('#pref-fps');select.value=String(fps);select.dispatchEvent({type:'change'});};
 change(30);assert.equal(settings.draft.fps,30);assert.equal(settings.draft.quality,'balanced');assert.equal(t.getPhysicsStep(),1/60);
 t.renderSettingsPreview(3000);settings.requestClose();click('settings-discard');assert.equal(t.getVisuals().fps,60);
 settings.open('pause');change(30);click('settings-save');assert.equal(t.getVisuals().fps,30);assert.equal(t.getPhysicsStep(),1/60);
 click('settings-reset');assert.equal(settings.draft.fps,60);click('settings-save');assert.equal(t.getVisuals().fps,60);
});
test('legacy rates leave existing and future hinges calibrated at 60 Hz without moving matter',()=>{
 const {t}=lab(),r=t.spawnRotor(t.V(0,.35,0));
 const snapshot=()=>JSON.stringify(t.groups.map(g=>[g.parts.map(p=>[p.id,p.mood.energy]),g.body.position,g.body.velocity,g.body.quaternion]));
 const before=snapshot(),constraint=r.constraint;
 const hz=60;
 for(const legacy of [120,60,240]){
  t.applyPreferences({...P.defaults(),physicsHz:legacy});assert.equal(t.getPhysicsStep(),1/hz);assert.equal(r.constraint,constraint);assert.equal(snapshot(),before);
  for(const eq of constraint.equations){const {stiffness:k,relaxation:d}=eq.qbitsSpook;assert(Math.abs(eq.a-4*hz/(1+4*d))<1e-10);assert(Math.abs(eq.eps-4*hz*hz/(k*(1+4*d)))<1e-10);}
  const added=t.spawnRotor(t.V(hz/30,1,2));assert(added);for(const eq of added.constraint.equations)assert(Math.abs(eq.a-4*hz/17)<1e-10);
  for(const group of t.rotorGroups(added))t.removeGroup(group);t.refreshRotors();
 }
});
test('a simple motor simulates one second at 60 steps without changing elapsed time',()=>{
 const hz=60,{t}=lab();const r=t.spawnRotor(t.V(0,.35,0));assert(t.configureRotor(r,{rpm:30,mount:'fixed',enabled:true}));
 const start=t.getSimTime();for(let i=0;i<hz;i++)t.stepPhysics(t.getPhysicsStep());assert(Math.abs(t.getSimTime()-start-1)<1e-10);
 const a=t.rotorPart(r.aId),b=t.rotorPart(r.bId);assert(t.couplerTip(a).point.distanceTo(t.couplerTip(b).point)<.003);
 for(const g of t.rotorGroups(r))assert([g.body.position.x,g.body.position.y,g.body.position.z,g.body.angularVelocity.norm()].every(Number.isFinite));
});
