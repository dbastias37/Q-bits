// Record a real autonomous HUB delivery through production renderScene for GLES replay.
// DOM/input are simulated; Python executes the actual shaders and draw stream.
const fs=require('node:fs'),path=require('node:path');
const createGame=require(path.join(process.env.QBITS_REFERENCE_ROOT||path.resolve(__dirname,'..'),'tests/game-harness.cjs'));
const output=process.argv[2]||'/tmp/qbits-dodecahedron/commands.json',width=Number(process.argv[3])||1024,height=Number(process.argv[4])||768;
const assert=require('node:assert/strict'),hub=require('../assets/js/delivery-hub.js');
const constants={VERTEX_SHADER:0x8b31,FRAGMENT_SHADER:0x8b30,COMPILE_STATUS:0x8b81,LINK_STATUS:0x8b82,ARRAY_BUFFER:0x8892,STATIC_DRAW:0x88e4,DYNAMIC_DRAW:0x88e8,FLOAT:0x1406,TRIANGLES:4,TRIANGLE_STRIP:5,LINES:1,DEPTH_TEST:0xb71,BLEND:0xbe2,CULL_FACE:0xb44,COLOR_BUFFER_BIT:0x4000,DEPTH_BUFFER_BIT:0x100,SRC_ALPHA:0x302,ONE_MINUS_SRC_ALPHA:0x303,ONE:1,ZERO:0,LESS:0x201,LEQUAL:0x203,MAX_TEXTURE_SIZE:0xd33,FRAMEBUFFER:0x8d40,TEXTURE0:0x84c0,TEXTURE1:0x84c1,TEXTURE2:0x84c2,TEXTURE_2D:0xde1};
let next=0,commands=[],bound=null,current=null,depthWritable=true;
const locations=new Map(),attributeKeys=new Map(),buffers=new Map(),attributes=new Map(),enabled=new Set(),validation=[];
// WebGL copies uniform values when submitted. Snapshot ordinary arrays too:
// camera/model arrays are mutated between fixtures and must not rewrite a
// previously recorded frame when this command stream is serialized later.
const serialize=value=>ArrayBuffer.isView(value)?Array.from(value):Array.isArray(value)?value.map(serialize):value;
const record=(name,args)=>commands.push([name,...args.map(serialize)]);
const gl=new Proxy({...constants},{get(target,name){
 if(name in target)return target[name];
 if(name==='getShaderParameter'||name==='getProgramParameter')return()=>true;
 if(name==='getShaderInfoLog'||name==='getProgramInfoLog')return()=>'';
 if(name==='getError')return()=>0;
 if(name==='getParameter')return()=>8192;
 if(name==='getExtension')return()=>null;
 if(name==='getSupportedExtensions')return()=>[];
 if(name==='isContextLost')return()=>false;
 if(name==='createShader'||name==='createProgram'||name==='createBuffer')return(...args)=>{const id=++next;record(name,[id,...args]);return id;};
 if(name==='getUniformLocation'||name==='getAttribLocation')return(program,key)=>{const signature=program+':'+key;if(name==='getAttribLocation'&&attributeKeys.has(signature))return attributeKeys.get(signature);const id=++next;record(name,[id,program,key]);if(name==='getUniformLocation')locations.set(key,id);else attributeKeys.set(signature,id);return id;};
 if(name==='bindBuffer')return(...args)=>{bound=args[1];record(name,args);};
 if(name==='bufferData')return(...args)=>{buffers.set(bound,args[1].byteLength);record(name,args);};
 if(name==='bufferSubData')return(...args)=>{if(args[1]+args[2].byteLength>buffers.get(bound))validation.push('upload exceeds persistent buffer');record(name,args);};
 if(name==='useProgram')return(...args)=>{current=args[0];record(name,args);};
 if(name==='enableVertexAttribArray')return(location)=>{enabled.add(location);record(name,[location]);};
 if(name==='disableVertexAttribArray')return(location)=>{enabled.delete(location);record(name,[location]);};
 if(name==='vertexAttribPointer')return(location,count,type,normalized,stride,offset)=>{attributes.set(location,{buffer:bound,count,stride,offset});record(name,[location,count,type,normalized,stride,offset]);};
 if(name==='depthMask')return(value)=>{depthWritable=value;record(name,[value]);};
 if(name==='clear')return(mask)=>{if(mask&constants.DEPTH_BUFFER_BIT&&!depthWritable)validation.push('depth clear while writes disabled');record(name,[mask]);};
 if(name==='drawArrays')return(mode,first,count)=>{for(const location of enabled){const a=attributes.get(location);if(!a)throw Error('Missing attribute');const end=a.offset+(first+count-1)*(a.stride||a.count*4)+a.count*4;if(end>buffers.get(a.buffer))validation.push({program:current,location,required:end,buffer:buffers.get(a.buffer)});}record(name,[mode,first,count]);};
 if(name.startsWith('delete'))return()=>{};
 return(...args)=>record(name,args);
}});

const {t,sandbox}=createGame({gl,graphics:false});
t.clearNarrativeScene();Object.assign(t.story,{ready:true,started:true,mode:'playing',scene:'lab',phase:'idle'});
sandbox.document.body.dataset.booting='false';sandbox.document.pointerLockElement=t.canvas;
t.canvas.clientWidth=t.canvas.width=width;t.canvas.clientHeight=t.canvas.height=height;
t.heldFocus.focal=1.48256097;t.heldFocus.amount=0;
t.applyPreferences({physicsHz:60,style:'clean',shadows:'off',culling:false,resolution:100,sampling:1,music:false,guideVoice:false});
t.setSceneAuthoringActive(true);
const eye=[0,1.18,-11.0],target=[0,.88,-13.2],delta=target.map((v,i)=>v-eye[i]),distance=Math.hypot(...delta);
t.position.splice(0,3,...eye);t.posture.height=eye[1];t.setLook({camera:eye,yaw:Math.atan2(-delta[0],-delta[2]),pitch:Math.asin(delta[1]/distance)});
const tray=t.createHubTray({wall:'north',u:0,v:.7});assert(tray);
tray.rows=[{kind:'cube',count:5,repeat:2}];assert.equal(t.startHubOrder(),'');
const advance=seconds=>{for(let i=0;i<Math.round(seconds*60);i++)t.stepSimulation(1/60);};
advance(1);
const initialBodies=t.world.bodies.length,ids=[];
for(let i=0;i<5;i++){const p=hub.at(tray,t.room,(i-2)*.13,.27,1.04),g=t.addQubit([p.x,p.y,p.z]);ids.push(g.parts[0].id);}
for(let i=0;i<60*10&&!tray.done;i++)t.stepSimulation(1/60);
assert.equal(tray.done,1);assert.equal(tray.phase,'sending');
assert.equal(t.getWorkshopProfile().dodecahedra,5);
assert(ids.every(id=>!t.rotorPart(id)),'accepted originals retired once');
assert.equal(t.world.bodies.length,initialBodies,'visual essence adds no physical bodies');
assert(t.getDodecaFX().count>0);
const init=commands;commands=[];const snapshots=[];
let elapsed=0;
for(const seconds of [.1,.35,.75]){
 advance(seconds-elapsed);elapsed=seconds;
 gl.viewport(0,0,width,height);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clearColor(.93,.95,.94,1);
 gl.uniform1f(locations.get('uAspect'),width/height);
 const bodies=t.world.bodies.length;t.renderScene((seconds+5)*1000);assert.equal(t.world.bodies.length,bodies);
 assert.equal(t.world.bodies.length,initialBodies);
 snapshots.push({name:'dodecahedron-'+String(Math.round(seconds*100)).padStart(2,'0'),seconds,
  crystals:t.getDodecaFX().count,phase:tray.phase,sourceImages:tray.drawLoad?.length||0,bodies,credits:t.getWorkshopProfile().dodecahedra,
  particles:t.getDodecaFX().snapshot(),commands});commands=[];
}
assert.equal(snapshots.length,3);assert(snapshots.every(frame=>frame.crystals>0));
assert(!validation.length,JSON.stringify(validation));
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify({width,height,init,snapshots,validation}));
console.log(JSON.stringify({output,frames:snapshots.length,bodyCount:initialBodies,credits:5,validationErrors:validation.length}));
