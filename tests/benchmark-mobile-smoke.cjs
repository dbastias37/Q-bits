// QBITS_CHROMIUM=/path/to/chromium node tests/benchmark-mobile-smoke.cjs
// An optional QBITS_GAME_URL exercises the published files. All inputs are real browser events.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.QBITS_PLAYWRIGHT||'playwright');
const root=path.join(__dirname,'..'),url=process.env.QBITS_GAME_URL||'http://qbits.test/';
const mime={html:'text/html',js:'text/javascript',css:'text/css',wasm:'application/wasm',json:'application/json',woff2:'font/woff2',mp3:'audio/mpeg',png:'image/png',svg:'image/svg+xml'};

async function camera(page){
 return page.evaluate(()=>{
  const canvas=document.getElementById('room'),gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
  const p=gl.getParameter(gl.CURRENT_PROGRAM);
  const get=name=>Array.from(gl.getUniform(p,gl.getUniformLocation(p,name)));
  return {at:get('uCamera'),look:get('uLook')};
 });
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.QBITS_CHROMIUM,
  proxy:process.env.QBITS_GAME_URL&&process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},deviceScaleFactor:1,isMobile:true,hasTouch:true,ignoreHTTPSErrors:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(60000);
  if(!process.env.QBITS_GAME_URL)await page.route('http://qbits.test/**',route=>{
   const name=decodeURIComponent(new URL(route.request().url()).pathname.slice(1))||'index.html',file=path.resolve(root,name);
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
   return route.fulfill({path:file,contentType:mime[path.extname(file).slice(1)]||'application/octet-stream'});
  });
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const bench=page.locator('#boot-benchmark');await bench.waitFor({state:'visible',timeout:140000});
  for(const viewport of [{width:900,height:520},{width:852,height:393},{width:393,height:852}]){
   await page.setViewportSize(viewport);
   await page.waitForFunction(()=>{
    const buttons=['boot-play','boot-benchmark'].map(id=>document.getElementById(id));
    const [playRect,benchmarkRect]=buttons.map(button=>button.getBoundingClientRect());
    return benchmarkRect.top>=playRect.bottom-1 && buttons.every(button=>{
     const rect=button.getBoundingClientRect();
     return button.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
    });
   });
  }
  const slots=()=>page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>/^qbits\.save/.test(k)).sort().map(k=>[k,localStorage.getItem(k)])));
  const before=await slots();
  await bench.tap();const status=page.locator('#bench-status');
  await page.waitForFunction(()=>/lista|interrumpida/.test(document.getElementById('bench-status').textContent));
  assert.match(await status.innerText(),/lista/);assert.match(await page.locator('#bench-summary').innerText(),/3 acopl.*2 en vuelo.*2 cintas activas/);
  await page.tap('#bench-options');await page.fill('#bench-release','1');await page.tap('#bench-break');assert.match(await status.innerText(),/1 acoplador desarmado/);
  for(const mode of ['pieces','mechanism']){
   await page.selectOption('#bench-mode',mode);await page.tap('#bench-break');
   await page.waitForFunction(()=>document.getElementById('bench-status').textContent.includes('transferido'));
   assert.match(await status.innerText(),/^1 acoplador/);
  }
  await page.selectOption('#bench-mode','loose');
  await page.tap('#bench-clear');await page.waitForFunction(()=>document.getElementById('bench-summary').textContent.startsWith('0 /'));
  await page.fill('#bench-cubes','4');await page.tap('#bench-drop');
  await page.waitForFunction(()=>document.getElementById('bench-summary').textContent.startsWith('4 /'));
  await page.tap('#bench-clear');await page.tap('#bench-options');
  await page.tap('#touch-config');await page.selectOption('#touch-hand','right');await page.selectOption('#touch-size','80');await page.tap('#touch-close');
  await page.tap('#touch-sprint');assert.equal(await page.locator('#touch-sprint').getAttribute('aria-pressed'),'true');
  const cd=await page.context().newCDPSession(page),stick=await page.locator('#touch-stick').boundingBox();
  assert.equal(stick.width,80);assert(stick.x>200);
  const thumb={id:1,x:stick.x+stick.width/2,y:stick.y+stick.height/2},finger={id:2,x:118,y:430};
  const gesture=(type,touchPoints)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints});
  const a=await camera(page);
  await gesture('touchStart',[thumb,finger]);
  await gesture('touchMove',[{...thumb,y:thumb.y-28},{...finger,x:175,y:448}]);
  await page.waitForTimeout(520);
  await gesture('touchEnd',[]);const b=await camera(page);
  assert(Math.hypot(b.at[0]-a.at[0],b.at[2]-a.at[2])>.03,JSON.stringify([a,b]));
  assert(Math.abs(b.look[0]-a.look[0])>.04&&Math.abs(b.look[1]-a.look[1])>.01,JSON.stringify([a,b]));
  await page.waitForTimeout(200);const stopped=await camera(page);await page.waitForTimeout(200);
  const still=await camera(page);assert(Math.hypot(still.at[0]-stopped.at[0],still.at[2]-stopped.at[2])<.015);
  // Use landscape too, leaving an exposed walking/looking area under the panel.
  await page.setViewportSize({width:852,height:393});await page.tap('#bench-options');
  for(const [id,n]of Object.entries({stations:1,drones:1,belts:1,cubes:12,release:1}))await page.fill('#bench-'+id,String(n));
  await page.tap('#bench-play');await page.locator('#bench-results').waitFor({state:'visible',timeout:180000});
  assert.equal(await page.locator('#bench-rows tr').count(),4);assert.match(await page.locator('#bench-notes').innerText(),/12 cubos soltados.*1 acoplador desarmado/);
  assert.match(await page.locator('#bench-notes').innerText(),/Pasada con emociones/);
  await page.tap('#bench-options');await page.uncheck('#bench-emotions');await page.tap('#bench-play');
  assert(await page.locator('#bench-emotions').isDisabled());
  await page.locator('#bench-results').waitFor({state:'visible',timeout:180000});
  assert.match(await page.locator('#bench-notes').innerText(),/Pasada sin emociones/);
  assert.equal(await page.locator('#bench-previous').innerText(),'FPS con emociones');
  assert.equal(await page.locator('#bench-rows tr td:last-child').count(),4);
  const result=await page.locator('#bench-results').innerText();
  await page.tap('#bench-exit');assert(await page.locator('#main-screen').isVisible());assert.deepEqual(await slots(),before);
  // The same touch navigation must also work through the ordinary bank entry.
  await page.tap('#main-lab');await page.tap('#saves-lab-new');
  await page.waitForFunction(()=>document.body.dataset.gameMode==='playing'&&document.body.dataset.gameScene==='lab'&&document.body.dataset.transitioning!=='true'&&!document.getElementById('touch-navigation').hidden);
  await page.waitForTimeout(250);
  assert.equal(await page.locator('body').getAttribute('data-cube-emotions'),'off');
  const bankStart=await camera(page),pad=await page.locator('#touch-stick').boundingBox();
  const single={id:3,x:pad.x+pad.width/2,y:pad.y+pad.height/2};
  await gesture('touchStart',[single]);await gesture('touchMove',[{...single,y:single.y-26}]);await page.waitForTimeout(480);await gesture('touchEnd',[]);
  const bankEnd=await camera(page),bankWalk=Math.hypot(bankEnd.at[0]-bankStart.at[0],bankEnd.at[2]-bankStart.at[2]);
  assert(bankWalk>.04,'walking in the ordinary bank');
  await page.reload({waitUntil:'domcontentloaded'});await bench.waitFor({state:'visible',timeout:140000});await bench.tap();
  await page.waitForFunction(()=>document.getElementById('bench-status').textContent.includes('lista'));
  await page.tap('#bench-options');assert.equal(await page.locator('#bench-emotions').isChecked(),false);
  assert.equal(await page.locator('body').getAttribute('data-cube-emotions'),'off');
  await page.tap('#bench-exit');await page.tap('#main-settings');await page.tap('[data-settings-tab="performance"]');
  assert.equal(await page.locator('#pref-cubeEmotions').isChecked(),false);
  await page.check('#pref-cubeEmotions');await page.tap('#settings-save');await page.tap('#settings-back');
  await page.tap('#main-benchmark');await page.waitForFunction(()=>document.getElementById('bench-status').textContent.includes('lista'));
  await page.tap('#bench-options');assert(await page.locator('#bench-emotions').isChecked());
  assert.deepEqual(errors,[]);console.log(JSON.stringify({bankWalk,viewport:[393,852],walkMeters:Math.hypot(b.at[0]-a.at[0],b.at[2]-a.at[2]),yawChange:b.look[0]-a.look[0],pitchChange:b.look[1]-a.look[1],result,errors},null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
