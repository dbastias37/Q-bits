// QBITS_CHROMIUM=/path/to/chromium node tests/compare-rest-render-browser.cjs --base=../reference --output=/tmp/pixels.json
// Capture the browser-composited canvas after RAF. readPixels on the default
// drawing buffer after presentation is undefined when preserveDrawingBuffer=false.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium}=require(process.env.QBITS_PLAYWRIGHT||'playwright');
const args=Object.fromEntries(process.argv.slice(2).map(x=>x.slice(2).split('=')));
const roots={base:path.resolve(args.base),candidate:path.resolve(args.root||path.join(__dirname,'..'))};
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
const hook=`
 const originalPrepare=QBitsGame.prepare;
 QBitsGame.prepare=async(...args)=>{await originalPrepare(...args);running=false;window.probeReady=true;};
 let draws=0,index=0;const draw=renderScene;
 renderScene=function(...args){draws++;return draw(...args);};
 window.sceneForProbe=style=>{
  clearNarrativeScene();Object.assign(story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
  applyPreferences({physicsHz:60,quality:'custom',style:'clean',shadows:style,fps:60,markers:true,markerMotion:true,music:false,guideVoice:false,footsteps:false,joinSounds:false});
  position.splice(0,3,0,1.68,2);camera.splice(0,3,...position);yaw=0;pitch=-.58;resize();
  for(let i=0;i<144;i++){
   const q=Q();q.setFromEuler(i*.006,i*.01,i*.015);const g=makeGroup([{id:i+1,weight:1,shape:i>=64&&i<128?'cube':i%9===1?'coupler':i%9===2?'pyramid':'cube',
    q,p:V((i%12-6)*.123,.06+Math.floor(i/96)*.18,-.42-Math.floor(i/12)*.123)}],q);g.body.sleep();
  }
  resetSimulationClock(null,true);redraw=true;index=0;draws=0;
  const ext=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
 };
 window.stepProbe=async(stage)=>{
  const g=groups[56];
  if(stage==='selection'){selected={g,part:g.parts[0]};multiSelection=[g];}
  if(stage==='pan')yaw=.29;
  if(stage==='edge')yaw=.83;
  if(stage==='away')yaw=2;
  if(stage==='return-edge')yaw=-.65;
  if(stage==='back'){yaw=0;selected=null;multiSelection=[];}
  if(stage==='teleport'){g.body.position.x+=.47;g.body.position.y+=.25;g.body.quaternion.setFromEuler(.4,.15,.75);}
  if(stage==='mood')Object.assign(g.parts[0].mood,{state:'excited',blend:[0,1,0]});
  if(stage==='wake'){g.body.wakeUp();g.body.velocity.y=.6;}
  if(stage==='remove')removeGroup(g);
  const before=draws,n=stage==='settle'?38:stage==='pulse'?9:stage==='idle'?4:1;
  // The game schedules RAF internally. Stop at the end of this sampling task;
  // any already-queued callbacks become no-ops before the screenshot.
  running=true;for(let i=0;i<n;i++)frame(index++*1000/60);running=false;
  if(stage==='idle')return {draws:draws-before,error:gl.getError()};
  const pixels=new Uint8Array(canvas.width*canvas.height*4);
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  const error=gl.getError(),digest=await crypto.subtle.digest('SHA-256',pixels);
  return {draws:draws-before,error,raw:Array.from(new Uint8Array(digest)).map(n=>n.toString(16).padStart(2,'0')).join('')};
 };
`;
async function capture(browser,root,style){
 const game=fs.readFileSync(path.join(root,'assets/js/game.js'),'utf8'),end=game.lastIndexOf('})();');
 const context=await browser.newContext({viewport:{width:512,height:320},deviceScaleFactor:1});
 try{
  const page=await context.newPage();
  await page.addInitScript(()=>{let seed=17;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
  await page.route('http://localhost/**',route=>{
   const name=new URL(route.request().url()).pathname.slice(1)||'index.html',file=path.resolve(root,name);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404});
   return name==='assets/js/game.js'?route.fulfill({contentType:'text/javascript',body:game.slice(0,end)+hook+game.slice(end)}):route.fulfill({path:file});
  });
  await page.goto('http://localhost/');await page.waitForFunction(()=>window.probeReady);
  await page.addStyleTag({content:'body * {visibility:hidden!important;} #room {visibility:visible!important;z-index:2147483647!important;} body::before, body::after {display:none!important;}'});
  const renderer=await page.evaluate(s=>window.sceneForProbe(s),style),rows=[];
  const cdp=await context.newCDPSession(page);
  for(const stage of ['settle','idle','selection','pulse','pan','edge','away','return-edge','back','teleport','mood','wake','remove']){
   const result=await page.evaluate(s=>window.stepProbe(s),stage);
   assert.equal(result.error,0,stage);
   if(stage==='idle'){
    // The default WebGL buffer may already be discarded here. The compositor
    // still owns the image actually presented, so sample that surface.
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const shot=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true,captureBeyondViewport:false});
    rows.push({stage,draws:result.draws,error:result.error,sha256:sha(Buffer.from(shot.data,'base64')),format:'presented PNG'});
   }else rows.push({stage,draws:result.draws,error:result.error,sha256:result.raw,format:'RGBA8'});
   if(process.env.QBITS_TRACE_PIXELS==='1')console.error(root,style,stage,result);
  }
  return {gameSha256:sha(game),renderer,rows};
 }finally{await context.close();}
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.QBITS_CHROMIUM||'/usr/bin/chromium',
   args:process.env.QBITS_SOFTWARE_GL==='1'?['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']:[]});
 try{
  const report={browser:browser.version(),viewport:[512,320],method:'Estado idle: captura PNG de la superficie presentada por Chromium dos RAF después de avanzar la simulación. Para las demás vistas se contrasta SHA-256 del buffer RGBA8 al cerrar el fotograma. Dos estilos de sombra.',cases:{}};
  for(const style of ['soft','sharp']){
   const base=await capture(browser,roots.base,style),candidate=await capture(browser,roots.candidate,style);
   for(let i=0;i<base.rows.length;i++)assert.equal(candidate.rows[i].sha256,base.rows[i].sha256,style+' '+base.rows[i].stage);
   assert.equal(candidate.rows[1].draws,0);
   assert.notEqual(candidate.rows[2].sha256,candidate.rows[3].sha256,'the visible marker actually moves');
   report.cases[style]={base,candidate};
  }
  const text=JSON.stringify(report,null,2)+'\n';if(args.output)fs.writeFileSync(args.output,text);else process.stdout.write(text);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
