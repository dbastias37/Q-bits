// Optional argument: path to another checkout for a before/after comparison.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const source=fs.readFileSync(path.join(root,'assets/js/game.js'),'utf8');
const end=source.lastIndexOf('})();');
assert(end>=0);
const createGame=require(path.join(root,'tests/game-harness.cjs'));
const {t,sandbox}=createGame({gameSource:source.slice(0,end)+'window.wristBenchmarkTick=updateRobotArms;'+source.slice(end)});
t.clearNarrativeScene();
Object.assign(t.story,{ready:true,scene:'lab',mode:'playing',phase:'idle'});
t.applyPreferences({physicsHz:60});
assert(t.spawnSavedMechanism(t.robotArmBlueprintTemplate(),t.V()));
const arm=t.robotArms[0];
assert(t.startRobotArm(arm));
for(let i=0;i<100&&arm.state!=='wait';i++)t.stepPhysics(1/60);
assert.equal(arm.state,'wait');
for(let i=t.scenePartCount();i<2000;i++){
 const group=t.addQubit([3+(i%40)*.15,.045,1+Math.floor(i/40)*.15]);
 group.body.sleep();
}
// Select one real waiting sweep per sample. Exclude construction, physics
// stepping, drawing and the first topology/index construction from timings.
for(let i=0;i<12;i++)sandbox.wristBenchmarkTick(.101);
const times=[];
for(let i=0;i<120;i++){
 const start=performance.now();
 sandbox.wristBenchmarkTick(.101);
 times.push(performance.now()-start);
}
times.sort((a,b)=>a-b);
assert.equal(arm.state,'wait');
assert.equal(t.scenePartCount(),2000);
console.log(JSON.stringify({pieces:2000,samples:times.length,medianMs:times[59],p95Ms:times[113],maxMs:times.at(-1)}));
