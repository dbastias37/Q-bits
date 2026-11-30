// Replays normal frame, edit, pause, explicit save and browser lifecycle events.
// Run the same driver with absolute checkout paths to compare released versions.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const makeGame=require(path.join(root,'tests/game-harness.cjs'));
const source=fs.readFileSync(path.join(root,'assets/js/game.js'),'utf8');
const hooks=['autosaveGame','saveCurrentGame','saveLab','hydrateLabSnapshot'];
const end=source.lastIndexOf('})();');
assert(end>=0);
const wrappers=hooks.map(name=>`{const original=${name};${name}=function(...args){
 const start=window.saveBench.now();try{return original.apply(this,args);}
 finally{window.saveBench.record('${name}',window.saveBench.now()-start);}
};}`).join('\n');
let phase=null,now=0;
const store=new Map(),stages={},counts=()=>Object.fromEntries(hooks.map(n=>[n,0]));
function start(name){phase=stages[name]={calls:counts(),writes:0,bytes:0,saveMs:[]};}
const game=makeGame({graphics:false,gameSource:source.slice(0,end)+wrappers+source.slice(end),storage:{
 getItem:k=>store.get(k)??null,
 setItem(k,v){store.set(k,v);if(phase&&k===saves.KEYS.lab){phase.writes++;phase.bytes+=Buffer.byteLength(v);}},
 removeItem:k=>store.delete(k)
}});
const saves=game.sandbox.QBitsSavedGames,{t,sandbox}=game;
sandbox.saveBench={now:()=>performance.now(),record:(name,ms)=>{if(phase){phase.calls[name]++;if(name==='saveCurrentGame')phase.saveMs.push(ms);}}};
sandbox.performance={now:()=>now};
const doc=sandbox.document;
doc.body.dataset.booting='false';
t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
doc.pointerLockElement=t.canvas;t.setRunning(true);
for(let i=0;i<1999;i++)t.addQubit([(i%50-25)*.19,.045,(Math.floor(i/50)-20)*.19]).body.sleep();
assert(t.saveCurrentGame().ok);
if(process.argv.includes('--pause')){
 const moved=t.addQubit([6,.045,6]),samples=[];
 t.canvas.requestPointerLock=()=>{doc.pointerLockElement=t.canvas;};
 for(let i=0;i<10;i++){
  t.resumeGame();
  moved.body.position.x+=.02;
  const previous=store.get(saves.KEYS.lab);
  start('pause');
  const before=performance.now(),cpu=process.cpuUsage();
  t.openPauseMenu();
  const elapsed=performance.now()-before,used=process.cpuUsage(cpu);
  assert.equal(t.story.mode,'pause');assert.equal(phase.writes,1);
  assert.notEqual(store.get(saves.KEYS.lab),previous);
  if(i>=2)samples.push({wallMs:elapsed,cpuMs:(used.user+used.system)/1000,bytes:phase.bytes});
 }
 console.log(JSON.stringify({pieces:t.scenePartCount(),node:process.version,root,samples}));
 process.exit(0);
}
function advance(ms){now+=ms;game.advanceTimers(ms);}
start('frames');
for(let i=0;i<120;i++){advance(1000/60);t.frame(now);}
start('activityAndIdle');
// At each former 15 s deadline deliver one real frame. This models all timed
// save opportunities over ten minutes, without timing 36,000 unrelated draws.
const id=t.addQubit([6,.045,6]).parts[0].id;
for(let i=0;i<40;i++){advance(15000);t.frame(now);}
assert(JSON.parse(store.get(saves.KEYS.lab)).data.snapshot.groups.some(g=>g.parts.some(p=>p.id===id)));
start('pause');t.openPauseMenu();
start('repeat');t.saveCurrentGame({manual:true});doc.hidden=true;doc.dispatchEvent({type:'visibilitychange'});sandbox.dispatchEvent({type:'pagehide'});
console.log(JSON.stringify({pieces:t.scenePartCount(),node:process.version,root,stages}));
