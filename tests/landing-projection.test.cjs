const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');

function setup(){const game=createGame();game.t.clearNarrativeScene();Object.assign(game.t.story,{ready:true,scene:'lab',mode:'playing',phase:'idle'});return game;}

test('landing ghost rests on the actual worktop and does not sink when already touching it',()=>{
 const {t}=setup(),bench=t.setupWorkshop(),g=t.addQubit([bench.p.x,1,bench.p.z]);
 const falling=t.landingProjection(g);assert(Math.abs(t.bounds(g).min.y+falling.delta-bench.p.y)<1e-8);
 g.body.position.y=bench.p.y+.045;const resting=t.landingProjection(g);assert(Math.abs(resting.delta)<1e-8,'near-zero support distance is a valid resting surface');
});

test('landing ghost uses oriented shelf segments and leaves empty bounding-box corners open',()=>{
 const {t}=setup(),q=t.Q();q.setFromAxisAngle(t.V(0,1,0),Math.PI/4);t.storyWall(t.V(0,.5,0),t.V(.3,.01,.02),{q});
 const supported=t.addQubit([0,1,0]),overRail=t.landingProjection(supported);assert(Math.abs(t.bounds(supported).min.y+overRail.delta-.51)<1e-8);
 t.removeGroup(supported);const empty=t.addQubit([.15,1,.15]),overGap=t.landingProjection(empty);assert(Math.abs(t.bounds(empty).min.y+overGap.delta)<1e-8,'a real gap projects onto the floor, not the segment AABB');
});

test('large landing footprints agree with every original ray, including holes, edits and mixed solids',()=>{
 const {t}=setup(), shapes=['cube','tetra','coupler','pyramid'];
 const plank=t.makeGroup(Array.from({length:32},(_,i)=>({
  id:t.allocateUnitId(),weight:1,shape:shapes[i%4],q:t.Q(),
  p:t.V((i%8-3.5)*.09,1,Math.floor(i/8)*.09)
 })));
 const supports=[];
 for(let i=0;i<40;i++)if(i%7!==2){
  const g=t.addQubit([(i%8-3.5)*.09,i%5===0?.17:.06,Math.floor(i/8)*.09]);
  if(i%3===0)g.body.quaternion.w=-1;
  supports.push(g);
 }
 const down=t.V(0,-1,0);
 function verify(){
  let delta=-t.bounds(plank).min.y;
  const obstacles=supports.flatMap(g=>Array.from(t.poses(g)));
  for(const pose of t.poses(plank))for(const p of [...t.corners(pose),pose.p]){
   const origin=t.V(p.x,p.y+.0005,p.z);
   for(const obstacle of obstacles){
    const hit=t.rayPart(origin,down,obstacle,30);
    if(hit)delta=Math.max(delta,Math.min(0,.0005-hit.distance));
   }
  }
  assert.equal(t.landingProjection(plank).delta,delta);
 }
 verify();
 plank.body.quaternion.setFromEuler(.07,-.23,.11);verify();
 supports[0].body.position.y=.48;verify();
 const moved=supports.pop();t.removeGroup(moved);verify();
 supports[3].body.quaternion.setFromEuler(.27,.13,.09);verify();
 supports.push(t.addQubit([.1,.51,.08],1,'pyramid'));verify();
 plank.body.position.y=.19;verify();
 plank.body.position.x+=6;verify();
});
