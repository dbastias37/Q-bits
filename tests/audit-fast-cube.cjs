// Isolated empirical gate. --strict exits nonzero on any pass-through.
// --proposal tests a conservative initial velocity cap without modifying the game.
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const fs=require('node:fs');
const offsets=[.0001,.002,.005,.01,.02,.03,.04,.05,.06,.07,.08,.09,.0999];
function run(hz, obstacle, proposed=false) {
  const {t}=createGame({graphics:false});
  t.clearNarrativeScene();
  Object.assign(t.story,{ready:true,scene:'lab',mode:'playing',phase:'idle'});
  t.applyPreferences({physicsHz:hz});
  t.world.gravity.set(0,0,0);
  const vertical=obstacle==='floor', axis=vertical?'y':'z';
  // The free target is a sleeping, equal-mass 9 cm cube. Compare against its
  // moving centre; evaluating only its original position misclassifies pushes.
  const target=obstacle==='cube'?t.addQubit([0,1,0]):null;
  if(obstacle==='panel')t.storyWall(t.V(0,1,0),t.V(.5,.5,.001));
  const front = target ? .045 : obstacle === 'panel' ? .001 : 0;
  const cube=t.addQubit([0,1,1]), results=[];
  for(const gap of offsets) {
    if(target){target.body.position.set(0,1,0);target.body.quaternion.set(0,0,0,1);target.body.sleep();target.body.aabbNeedsUpdate=true;}
    const b=cube.body;
    const start=front+.045+gap;
    b.position.set(0,vertical?start:1,vertical?0:start);
    b.quaternion.set(0,0,0,1);b.velocity.set(0,0,0);b.angularVelocity.set(0,0,0);
    b.velocity[axis]=-(proposed?Math.min(6,.04*hz):6);b.aabbNeedsUpdate=true;b.wakeUp();
    let min=Infinity,contact=false;
    for(let step=0;step<Math.ceil(hz*.25);step++){
      t.stepPhysics(1/hz);
      const other=target?target.body.position[axis]:0;
      min=Math.min(min,b.position[axis]-other);
      contact ||= t.world.contacts.some(c=>(c.bi===b||c.bj===b)&&(!target||c.bi===target.body||c.bj===target.body));
    }
    // Thin solids can expel deeply overlapping cubes out the far side.
    // A plane has no back face: require the centre to remain on its front as well.
    results.push({gap,minCenterSeparation:min,contact,passed:min>=0&&contact});
  }
  return {hz,obstacle,initialSpeed:proposed?Math.min(6,.04*hz):6,results};
}
if(require.main===module){
  const proposed=process.argv.includes('--proposal');
  const rows=[60,120,240].flatMap(hz=>['cube','panel','floor'].map(kind=>run(hz,kind,proposed)));
  const report={proposed,phaseCount:offsets.length,rows};
  const output=process.argv.find(s=>s.startsWith('--output='))?.slice(9);
  if(output)fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');else console.log(JSON.stringify(report));
  if(process.argv.includes('--strict'))assert(rows.every(row=>row.results.every(r=>r.passed)),'free cube crossed a target or missed contact');
}
module.exports={run};
