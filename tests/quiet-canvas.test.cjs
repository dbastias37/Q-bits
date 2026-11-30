const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const createGame=require('./game-harness.cjs');

function fixture(){
 const source=fs.readFileSync(path.join(__dirname,'../assets/js/game.js'),'utf8'),at=source.lastIndexOf('})();');
 const probes=`window.stats={draw:0,marker:[],shadowBuild:0,shadowRecull:0};
 const renderBase=renderScene,markerBase=drawSelectionMarker,movingBase=fillMovingShadows,stationaryBase=fillStationaryShadows;
 renderScene=function(...args){window.stats.draw++;return renderBase(...args);};
 drawSelectionMarker=function(anchor,time){window.stats.marker.push(time);return markerBase(anchor,time);};
 fillMovingShadows=function(...args){window.stats.shadowBuild++;return movingBase(...args);};
 fillStationaryShadows=function(...args){window.stats.shadowRecull++;return stationaryBase(...args);};`;
 const {t,sandbox}=createGame({gameSource:source.slice(0,at)+probes+source.slice(at)});
 t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
 const doc=sandbox.document;doc.body.dataset.booting='false';doc.pointerLockElement=t.canvas;
 t.applyPreferences({physicsHz:60,quality:'custom',style:'clean',shadows:'soft',fps:60,markers:true,markerMotion:true});
 t.setRunning(true);
 for(let i=0;i<140;i++){
  const g=t.addQubit([-.6+(i%15)*.13,.07,-1-Math.floor(i/15)*.14]);g.body.sleep();
 }
 let index=0;
 const advance=(n=1)=>{for(let i=0;i<n;i++)t.frame(index++*(1000/60));};
 advance(30);
 return {t,doc,stats:sandbox.stats,advance};
}
test('a settled lab retains its canvas while physics runs; edits, viewpoint and mood repaint immediately',()=>{
 const {t,stats,advance}=fixture(),start=stats.draw,clock=t.getTickState();
 advance(10);assert.equal(stats.draw,start);assert.equal(t.getTickState().physics-clock.physics,10);
 const g=t.groups[73];g.body.position.x+=.18;advance();assert.equal(stats.draw,start+1);
 g.body.quaternion.setFromEuler(.1,.6,.03);advance();assert.equal(stats.draw,start+2);
 advance();assert.equal(stats.draw,start+2);
 t.setLook({yaw:.47});advance();assert.equal(stats.draw,start+3);
 Object.assign(g.parts[0].mood,{state:'excited',blend:[0,1,0]});advance(2);assert.equal(stats.draw,start+5);
 g.body.wakeUp();g.body.velocity.y=.6;advance(2);assert.equal(stats.draw,start+7);
 t.removeGroup(g);advance();assert.equal(stats.draw,start+8);
});
test('a selected resting cube keeps its animated marker, reuses static shadows and reculls them during a pan',()=>{
 const {t,stats,advance}=fixture(),g=t.groups[55];
 t.setSelected({g,part:g.parts[0]});t.setMultiSelection([g]);advance();
 const d=stats.draw,m=stats.marker.length,builds=stats.shadowBuild;
 advance(12);assert.equal(stats.draw-d,12);assert.equal(stats.marker.length-m,12);
 assert.equal(new Set(stats.marker.slice(-12)).size,12);assert.equal(stats.shadowBuild,builds);
 const recull=stats.shadowRecull;t.setLook({yaw:.8});advance();
 assert(stats.shadowRecull>recull);assert.equal(stats.shadowBuild,builds);
 t.setSelected(null);t.setMultiSelection([]);advance();const idle=stats.draw;advance(8);assert.equal(idle,stats.draw);
 t.cullingLab.stats=true;advance(2);assert.equal(stats.draw,idle+2);
});

test('trim retained from the prologue does not invalidate an empty lab, and visible desk trim edits repaint',()=>{
 const {t,stats,advance}=fixture(),detail={p:t.V(.4,.1,.8),size:t.V(.1,.1,.4),color:[.2,.4,.7]};
 t.storyWorld.details.push(detail);
 const before=stats.draw;advance(3);assert.equal(stats.draw,before);
 assert(t.setupWorkshop());advance();const withDesk=stats.draw;
 assert(withDesk>before);advance(3);assert.equal(stats.draw,withDesk);
 detail.color[0]=.9;advance();assert.equal(stats.draw,withDesk+1);
 detail.p.z+=.1;advance();assert.equal(stats.draw,withDesk+2);
});

test('stationary pointer-lock events from HUD layout preserve the canvas, while a mouse turn repaints',()=>{
 const {doc,stats,advance}=fixture(),before=stats.draw;
 for(let i=0;i<4;i++){
  doc.dispatchEvent({type:'mousemove',movementX:0,movementY:0});advance();
 }
 assert.equal(stats.draw,before);
 doc.dispatchEvent({type:'mousemove',movementX:4,movementY:0});advance();
 assert.equal(stats.draw,before+1);
});

test('a crowded charged lab keeps unattended sleepers still and resumes the selected gesture with markers disabled',()=>{
 const {t,stats,advance}=fixture();
 for(let i=0;i<128;i++)t.addQubit([2+(i%12)*.12,.045,2+Math.floor(i/12)*.12]).body.sleep();
 for(const g of t.groups){const m=g.parts[0].mood;m.energy=1;m.fullTime=7;m.state='excited';m.blend=[0,1,0];}
 t.applyPreferences({quality:'custom',physicsHz:60,markers:false,style:'clean',shadows:'soft',fps:60});
 advance(6);const draws=stats.draw,g=t.groups[44],idle=g.parts[0].mood.idle;
 advance(14);assert.equal(stats.draw,draws);
 assert.equal(g.parts[0].mood.state,'excited');assert(g.parts[0].mood.idle>idle+.2);
 t.setSelected({g,part:g.parts[0]});t.setMultiSelection([g]);advance(6);
 assert.equal(stats.draw,draws+6);assert.equal(g.body.sleepState,2);
 t.setSelected(null);t.setMultiSelection([]);advance(2);const quiet=stats.draw;
 advance(5);assert.equal(stats.draw,quiet);
});
