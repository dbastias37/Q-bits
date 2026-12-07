const test=require('node:test');
const assert=require('node:assert/strict');
const createGame=require('./game-harness.cjs');
const press=require('../assets/js/tread-press.js');

function lab(){
 const {t,sandbox}=createGame({graphics:false});
 t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
 sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;t.setRunning(true);
 return {t,doc:sandbox.document};
}
const primary={button:0,preventDefault(){}};
function click(t){t.onCanvasMouseDown(primary);t.onCanvasMouseUp(primary);}
function lookAt(t,[x,y,z]){
 t.setLook({camera:[x,y+.66,z],yaw:0,pitch:-Math.PI/2});
}
function strip(t,ids,first,dx,dz){
 const parts=ids.map(id=>({id,weight:1,shape:'cube',mood:{energy:.6}}));
 const nodes=Array.from({length:ids.length*4+1},(_,i)=>[first[0]+i*dx,.0042,first[1]+i*dz]);
 const s=press.looseState(parts,nodes,[dz/.09,0,-dx/.09]);t.looseWinches.push(s);return s;
}
function shake(doc,time,count=5){
 for(let i=0;i<count;i++)doc.dispatchEvent({type:'mousemove',movementX:i%2?-55:55,movementY:0,timeStamp:time+i*65});
}

test('a primary click on another tip joins the two complete factory strips, even at a different grip distance',()=>{
 const {t}=lab(),a=strip(t,[11,12],[-.72,-.75],.09,0),b=strip(t,[13,14,15],[.46,-.75],.09,0);
 lookAt(t,a.nodes.at(-1));click(t);assert.equal(t.getHeldWinch(),a);
 lookAt(t,b.nodes[0]);click(t);assert.equal(t.looseWinches.length,2,'a distant tip has to travel');
 for(let i=0;i<85;i++)t.tickLooseWinches(1/60);
 assert.equal(t.looseWinches.length,1);
 const joined=t.getHeldWinch();assert.deepEqual(Array.from(joined.sections),[2,3]);
 assert.deepEqual(Array.from(joined.parts,q=>q.id),[11,12,13,14,15]);
});

test('the first Shift shake opens the loop, a separate gesture frees only its original factory strips',()=>{
 const {t,doc}=lab(),parts=[31,32,33,34,35].map(id=>({id,weight:1,shape:'cube',mood:{energy:.5}}));
 const nodes=press.ringNodes(parts.length,[0,.0042,-1],[0,1,0]);
 const band=press.looseState(parts,nodes,[0,1,0],[2,3],false);t.looseWinches.push(band);
 // An open strip may be clicked at either side of the closing seam.
 lookAt(t,nodes[0]);click(t);assert.equal(t.getHeldWinch(),band);
 click(t);assert(t.getHeldWinch().closed);assert.equal(t.looseWinches.length,1);
 shake(doc,1000);assert(t.getHeldWinch().closed,'ordinary camera movement does not open a strip');
 t.keys.add('ShiftLeft');shake(doc,2100,11);
 assert(!t.getHeldWinch().closed);assert.equal(t.looseWinches.length,1,'continued shaking is still the first gesture');
 shake(doc,3600);
 assert.equal(t.looseWinches.length,2);assert(t.getHeldWinch());
 assert.deepEqual(Array.from(t.looseWinches,s=>Array.from(s.parts,p=>p.id)),[[31,32],[33,34,35]]);
 shake(doc,4900);assert.equal(t.looseWinches.length,2,'a machine section is indivisible');
});

test('a held middle link drops normally alongside a second strip',()=>{
 const {t}=lab(),a=strip(t,[1,2],[-.36,-.75],.09,0);
 strip(t,[3],[0,-.64],0,.09);lookAt(t,a.nodes[4]);click(t);assert.equal(t.getHeldWinch(),a);
 click(t);assert.equal(t.getHeldWinch(),null);assert.equal(t.looseWinches.length,2);
});

test('an open strip can be closed by aiming the gripped tip at its distant free end',()=>{
 const {t}=lab(),a=strip(t,[1,2,3,4],[-.72,-.9],.09,0);
 lookAt(t,a.nodes[0]);click(t);assert.equal(t.getHeldWinch(),a);
 lookAt(t,a.nodes.at(-1));click(t);
 for(let i=0;i<110;i++)t.tickLooseWinches(1/60);
 assert(t.getHeldWinch()?.closed);assert.equal(t.looseWinches.length,1);
});

test('a removed target cancels an in-flight join and leaves other strips intact',()=>{
 const {t}=lab(),a=strip(t,[1,2],[-.72,-.75],.09,0),b=strip(t,[3],[.48,-.75],.09,0);
 const bystander=strip(t,[4],[1.8,.67],0,.09);
 lookAt(t,a.nodes.at(-1));click(t);lookAt(t,b.nodes[0]);click(t);assert(a.joinIntent);
 t.looseWinches.splice(t.looseWinches.indexOf(b),1);t.tickLooseWinches(1/60);
 assert(!a.joinIntent);assert.equal(t.getHeldWinch(),a);assert(t.looseWinches.includes(bystander));
});

test('an opened loop can be put down while both ends still touch',()=>{
 const {t,doc}=lab(),parts=[{id:1,weight:1,shape:'cube',mood:{energy:1}}];
 const nodes=press.ringNodes(1,[0,.0042,-1],[0,1,0]);
 const s=press.looseState(parts,nodes,[0,1,0],[1],true);t.looseWinches.push(s);
 lookAt(t,nodes[0]);click(t);t.keys.add('ShiftLeft');shake(doc,1500);t.handleKeyUp({code:'ShiftLeft'});
 lookAt(t,t.getHeldWinch().nodes[0]);click(t);
 assert.equal(t.getHeldWinch(),null);assert(!t.looseWinches[0].closed);
});
