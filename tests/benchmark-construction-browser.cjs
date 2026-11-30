// QBITS_CHROMIUM=/path/to/chromium node tests/benchmark-construction-browser.cjs ../baseline
// Fixed input times with a real WebGL context. Hash the last drawing buffer before presentation.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.QBITS_PLAYWRIGHT || 'playwright');
const constructionScene = require('./benchmark-construction.cjs');
const root = path.resolve(process.argv[2] || '.');
const harness = fs.readFileSync(path.join(root,'tests/game-harness.cjs'),'utf8');
const api = harness.match(/const hook = `([\s\S]*?)`;\n  scripts/)[1];
const hook = api + '\nwindow.constructionScene=' + constructionScene.toString() + `;
 const prepare=QBitsGame.prepare;
 QBitsGame.prepare=async(...args)=>{await prepare(...args);running=false;window.constructionReady=true;};
`;
async function run() {
  const browser = await chromium.launch({executablePath:process.env.QBITS_CHROMIUM || '/usr/bin/chromium',
    args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    const page = await browser.newPage({viewport:{width:640,height:360}});
    const errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>{let seed=123;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);});
    await page.route('http://localhost/**',route=>{
      const name=new URL(route.request().url()).pathname.slice(1)||'index.html',file=path.resolve(root,name);
      if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return route.fulfill({status:404});
      if(name!=='assets/js/game.js')return route.fulfill({path:file});
      const source=fs.readFileSync(file,'utf8'),at=source.lastIndexOf('})();');
      return route.fulfill({contentType:'text/javascript',body:source.slice(0,at)+hook+source.slice(at)});
    });
    await page.goto('http://localhost/');
    await page.waitForFunction(()=>window.constructionReady);
    await page.keyboard.press('Backquote');
    await page.waitForFunction(()=>document.getElementById('boot-screen').hidden);
    await page.evaluate(()=>__testGame.setRunning(false));
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    await page.evaluate(()=>__testGame.canvas.requestPointerLock());
    await page.waitForFunction(()=>document.pointerLockElement===__testGame.canvas);
    const result=await page.evaluate(async()=>{
      const t=__testGame,step=constructionScene(t,'guide');
      const gl=t.canvas.getContext('webgl2')||t.canvas.getContext('webgl');
      const times=[],warmup=12,samples=60;
      let before,after,pixels;
      for(let i=0;i<warmup+samples;i++){
        await new Promise(requestAnimationFrame);
        if(i===warmup)before=t.getTickState();
        t.setRunning(true);
        const start=performance.now();step(i);const elapsed=performance.now()-start;
        t.setRunning(false);
        if(i>=warmup)times.push(elapsed);
        if(i===warmup+samples-1){
          after=t.getTickState();
          pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
          gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        }
      }
      const sorted=times.slice().sort((a,b)=>a-b);
      const sha=new Uint8Array(await crypto.subtle.digest('SHA-256',pixels));
      return {warmup,samples,times,p95:sorted[Math.ceil(samples*.95)-1],max:sorted.at(-1),
        steps:after.physics-before.physics,dropped:after.droppedSeconds-before.droppedSeconds,
        pieces:t.scenePartCount(),pixelHash:Array.from(sha,n=>n.toString(16).padStart(2,'0')).join(''),
        colors:new Set(new Uint32Array(pixels.buffer)).size,glError:gl.getError()};
    });
    assert.deepEqual(errors,[]);assert.equal(result.steps,240);assert.equal(result.dropped,0);
    assert.equal(result.pieces,2000);assert.equal(result.glError,0);assert(result.colors>10);
    console.log(JSON.stringify({browser:browser.version(),...result}));
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
