// Real Chromium and native Q-bits/WebGL. No instrumentation is shipped with the game.
// QBITS_CHROMIUM=/path/to/chrome node tests/benchmark-assembler-browser.cjs --root=../reference --output=ref.json
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {chromium} = require(process.env.QBITS_PLAYWRIGHT || 'playwright');
const fixture = require('./assembler-stress-fixture.cjs');
const auditFixtures = require('./cpu-audit-fixtures.cjs');
const options = Object.fromEntries(process.argv.slice(2).map(s => s.slice(2).split('=')));
const root = path.resolve(options.root || path.join(__dirname, '..'));
const gameFile = path.join(root, 'assets/js/game.js');
const game = fs.readFileSync(gameFile, 'utf8');
const runtime = Object.fromEntries(['cannon.min.js','graphics.js'].map(name =>
  [path.join(root,'assets/js',name),fs.readFileSync(path.join(root,'assets/js',name))]));
const wasmFile=path.join(root,'assets/physics/contact-sweep.wasm');
const wasmAvailable=fs.existsSync(wasmFile);
const blockWasm=options.wasm==='blocked';
if(blockWasm && !wasmAvailable) throw Error('No contact module to block in this revision');
if(wasmAvailable) runtime[wasmFile]=fs.readFileSync(wasmFile);
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const harness = fs.readFileSync(path.join(__dirname, 'game-harness.cjs'), 'utf8');
const hook = harness.match(/const hook = `([\s\S]*?)`;\n  scripts/)[1];
const hooks = `
${hook}
window.stress = (${fixture.toString()})(__testGame, document, (type, fields) => {
  const EventType = type === 'mousemove' ? MouseEvent : KeyboardEvent;
  const event = new EventType(type, {bubbles:true, cancelable:true, ...fields});
  if(fields.timeStamp !== undefined) Object.defineProperty(event,'timeStamp',{value:fields.timeStamp});
  document.dispatchEvent(event);
});
window.prepareRestControl=()=>{
  const t=__testGame;
  t.clearNarrativeScene();
  Object.assign(t.story,{ready:true,started:true,scene:'lab',mode:'playing',phase:'idle'});
  (${auditFixtures.toString()})(t).scene('independent',2000);
  for(const g of t.groups)g.body.sleep();
  clearSelection();
  t.position.splice(0,3,0,1.7,4);t.setLook({camera:[0,1.7,4],yaw:0,pitch:-.32});
  return {pieces:t.scenePartCount(),selected:t.selectionGroups().length};
};
const originalPrepare = QBitsGame.prepare;
QBitsGame.prepare = async (...args) => {await originalPrepare(...args); running=false; window.stressReady=true;};
let sample = null;
const originalFrame = frame, originalRender = renderScene;
renderScene = function(...args) {
  if (!sample) return originalRender(...args);
  const start = performance.now();
  try { return originalRender(...args); }
  finally {sample.draws++; sample.renderMs += performance.now()-start;}
};
frame = function(timestamp) {
  if (!sample) return originalFrame(timestamp);
  const s=sample, begin=performance.now();
  s.draws=0; s.renderMs=0;
  const transaction=!!__testGame.getFamilyGroupingJob?.();
  if(s.pan)__testGame.setLook({yaw:Math.sin(window.panIndex++*.035)*.8});
  originalFrame(timestamp);
  const work=performance.now()-begin;
  s.work.push(work);
  s.timeline.push({index:s.work.length,transaction,work,drawMs:s.renderMs,interval:s.last===null?null:timestamp-s.last});
  s.render.push(s.renderMs);
  s.drawCount+=s.draws;
  if (s.last !== null) s.intervals.push(timestamp-s.last);
  s.last=timestamp;
  if (s.work.length===s.count) {
    running=false; sample=null;
    s.resolve({work:s.work, render:s.render, intervals:s.intervals, draws:s.drawCount,
      timeline:s.timeline,tick:__testGame.getTickState(), activity:stress.activity()});
  }
};
window.panIndex=0;
window.measureFrames = (count,pan) => {
  if(sample) throw Error('Overlapping samples');
  running=true;
  resetSimulationClock(null);
  return new Promise(resolve=>{
    sample={count,pan,resolve,work:[],timeline:[],render:[],intervals:[],drawCount:0,last:null};
    requestAnimationFrame(frame);
  });
};
`;
const extensions = {'.html':'text/html', '.js':'text/javascript', '.json':'application/json',
  '.css':'text/css', '.woff2':'font/woff2', '.wasm':'application/wasm', '.mp3':'audio/mpeg', '.png':'image/png', '.svg':'image/svg+xml'};
function quantiles(samples) {
  const sorted = samples.slice().sort((a,b)=>a-b);
  const at = p => sorted[Math.max(0,Math.ceil(p*sorted.length)-1)];
  return {count:samples.length, mean:samples.reduce((a,b)=>a+b,0)/samples.length,
    p50:at(.5),p95:at(.95),p99:at(.99),max:at(1)};
}
async function run() {
  const browser = await chromium.launch({executablePath:process.env.QBITS_CHROMIUM || '/usr/bin/chromium',
    args:process.env.QBITS_SOFTWARE_GL==='1'?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]});
  try {
    const width=Number(options.width || 960), height=Number(options.height || 540);
    const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
    const errors = [];
    let blockedWasmRequests=0;
    page.on('pageerror', e=>{errors.push(String(e)); console.error(e);});
    await page.route('http://qbits.test/**', async route=>{
      const name = decodeURIComponent(new URL(route.request().url()).pathname.slice(1)) || 'index.html';
      const file = path.resolve(root,name);
      if (!file.startsWith(root+path.sep) || !fs.existsSync(file)) return route.fulfill({status:404,body:''});
      if(blockWasm && file===wasmFile) {
        blockedWasmRequests++;
        return route.abort('failed');
      }
      if(file===gameFile) {
        const at=game.lastIndexOf('})();');
        return route.fulfill({contentType:'text/javascript',body:game.slice(0,at)+hooks+game.slice(at)});
      }
      if (runtime[file]) return route.fulfill({body:runtime[file],contentType:extensions[path.extname(file)]});
      return route.fulfill({path:file,contentType:extensions[path.extname(file)]||'application/octet-stream'});
    });
    await page.addInitScript(()=>{let seed=731; Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);});
    await page.goto('http://qbits.test/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.stressReady,null,{timeout:45000}).catch(e=>{throw Error(e.message+' '+errors.join('\n'));});
    if(wasmAvailable && !blockWasm) await page.waitForFunction(()=>Boolean(window.QBitsContactModule),null,{timeout:10000});
    // Complete the normal boot handoff. Hiding the opening canvas alone leaves
    // its second WebGL animation running throughout the CPU measurement.
    await page.keyboard.press('Backquote');
    await page.waitForFunction(()=>document.getElementById('boot-screen').hidden);
    await page.evaluate(()=>__testGame.setRunning(false));
    // Drain the boot RAF before starting an isolated production loop.
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const hz=Number(options.hz||240);
    const idleWarmup=Number(options['idle-warmup']||4);
    if(!Number.isInteger(idleWarmup)||idleWarmup<3) throw Error('Invalid idle warm-up');
    const mode=options.mode||'instant';
    if (!['instant','staged','rest','pan','pile','families','pieces','mechanism'].includes(mode)) throw Error('Invalid release mode');
    const dismantled=options.material==='dismantled';
    if(dismantled&&mode!=='pan')throw Error('Dismantled camera fixture requires --mode=pan');
    const charged=options.charged==='true',emotions=options.emotions!=='off';
    const data=await page.evaluate(({hz,mode,charged,emotions,dismantled})=>{
      const t=__testGame;
      document.body.dataset.booting='false';
      for(const id of ['boot-screen','main-screen','wake-screen','panel','story-dialogue']) document.getElementById(id).hidden=true;
      t.applyPreferences({cubeEmotions:emotions,physicsHz:hz,disassemblyMode:mode==='staged'?'staged':'instant',shadows:'soft',style:'clean',quality:'custom',resolution:100,sampling:1,fps:60,
        music:false,guideVoice:false,footsteps:false,joinSounds:false});
      const setup=(mode==='rest'||mode==='pan'&&!dismantled)?prepareRestControl():stress.setup();
      if(charged)for(const g of t.groups)for(const part of g.parts)part.mood.energy=1;
      const gl=t.canvas.getContext('webgl2')||t.canvas.getContext('webgl');
      const debug=gl.getExtension('WEBGL_debug_renderer_info');
      return {setup,emotions:t.getVisuals().cubeEmotions,contactWasmLoaded:Boolean(window.QBitsContactModule),renderer:gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
        drawingBuffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],webgl:gl.getParameter(gl.VERSION),physicsHz:1/t.getPhysicsStep(),shadows:t.getVisuals().shadows};
    },{hz,mode,charged,emotions,dismantled});
    if(blockWasm && (!blockedWasmRequests || data.contactWasmLoaded)) throw Error('Wasm download failure was not reproduced');
    await page.evaluate(async()=>{await __testGame.canvas.requestPointerLock();});
    await page.waitForFunction(()=>document.pointerLockElement===__testGame.canvas);
    if(dismantled)await page.evaluate(()=>{
     __testGame.setRunning(true);stress.release();__testGame.setRunning(false);stress.placeAtRest();
    });
    const monitors=options.monitors!=='off';
    if(monitors){await page.keyboard.press('F2'); await page.keyboard.press('F3');}
    await page.waitForFunction(open=>document.getElementById('matter-monitor').hidden!==open && document.getElementById('process-monitor').hidden!==open,monitors);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable',{timeDomain:'threadTicks'});
    const ticks = async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
    async function phase(name, count, pan=false) {
      const before=await ticks();
      const start=await page.evaluate(()=>__testGame.getTickState());
      const result=await page.evaluate(([n,pan])=>Promise.race([measureFrames(n,pan), new Promise((_,reject)=>setTimeout(()=>reject(Error('No complete RAF sample')),180000))]),[count,pan]);
      const after=await ticks();
      // The previous loop scheduled one final RAF, which must drain before a new one starts.
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));
      const mayRetainCanvas=name==='idle'||name==='idle-warmup';
      if((!mayRetainCanvas&&!result.draws) || result.tick.physics===start.physics || result.activity.pieces!==2000) throw Error('Incomplete '+name);
      const intervals=quantiles(result.intervals);
      const row={name,mainThreadMsPerFrame:(after.ThreadTime-before.ThreadTime)*1000/count,
        scriptCpuMsPerFrame:(after.ScriptDuration-before.ScriptDuration)*1000/count,
        mainThreadMsPerSecond:(after.ThreadTime-before.ThreadTime)*1000/(after.Timestamp-before.Timestamp),frameWorkMs:quantiles(result.work),
        renderSubmitMs:quantiles(result.render),rafIntervalMs:intervals, rafHz:1000/intervals.mean,
        draws:result.draws, physicsSteps:result.tick.physics-start.physics,
        droppedSimulationSeconds:result.tick.droppedSeconds-start.droppedSeconds,
        intervalsOver25Ms:result.intervals.filter(n=>n>25).length,workOverBudget:result.work.filter(ms=>ms>1000/60).length,
        activity:result.activity};
      if(name==='transfer'){
        const active=result.timeline.filter(f=>f.transaction);
        row.preparationWorkMs=quantiles(active.map(f=>f.work));
        row.slowestFrame=result.timeline.reduce((a,b)=>a.work>=b.work?a:b);
        row.slowestInterval=result.timeline.reduce((a,b)=>a.interval>=b.interval?a:b);
      }
      console.error(name, JSON.stringify(row)); return row;
    }
    const count=Number(options.frames||24);
    if (!Number.isInteger(count) || count<3 || !(hz===60||hz===120||hz===240) || data.physicsHz!==hz) throw Error('Invalid measurement configuration');
    const stages={};
    if(['families','pieces','mechanism'].includes(mode)){
      await phase('warmup',4);
      const before=await page.evaluate(()=>__testGame.scenePartCount());
      const admitted=await page.evaluate(mode=>{
        const t=__testGame,seeds=t.assemblerStations().map(s=>t.rotorPart(s.C.baseId).g);
        return t.startFamilyGrouping(seeds,{disassemble:mode!=='mechanism',byType:mode==='families',container:mode==='families'?undefined:mode});
      },mode);
      if(!admitted)throw Error('Transfer was refused');
      stages.transfer=await phase('transfer',count);
      const stored=await page.evaluate(()=>__testGame.familyInventoryCount());
      if(before!==2000||stored!==1524)throw Error('Incomplete inventory transfer');
      stages.transfer.stored=stored;
    }else if(mode==='rest'||mode==='pan'||mode==='pile'){
      const settleSeconds=Number(options.settle||(mode==='pile'?14:0));
      if(!Number.isInteger(settleSeconds)||settleSeconds<0)throw Error('Invalid settling duration');
      if(mode==='pile'){
        await phase('warmup',4);
        stages.action=await page.evaluate(()=>{__testGame.setRunning(true);const action=stress.release();__testGame.setRunning(false);return action;});
      }
      // Let Chromium pump messages between short preconditioning batches.
      for(let remaining=settleSeconds*60;remaining>0;remaining-=12){
        await page.evaluate(count=>{for(let i=0;i<count;i++)__testGame.advanceSimulation(1/60);},Math.min(12,remaining));
      }
      stages.precondition={simulatedSeconds:settleSeconds,charged};
      if(mode==='pan'){
       if(!dismantled)await page.evaluate(()=>{const g=__testGame.groups[1000];__testGame.setSelected({g,part:g.parts[0]});});
       await phase('pan-warmup',idleWarmup,true);
       stages.pan=await phase('pan',count,true);
       if(!stages.pan.draws||stages.pan.activity.sleeping!==2000)throw Error('Incomplete camera sweep');
      }else{
       await phase('idle-warmup',idleWarmup);
       stages.idle=await phase('idle',count);
      }
      if(mode==='rest'&&(stages.idle.activity.sleeping!==2000||data.setup.selected)) throw Error('Rest control setup changed');
      if(mode!=='pan'){
       await page.evaluate(()=>__testGame.setLook({yaw:.12}));
       stages.look=await phase('look',4);
      }
    }else {
      await phase('warmup',4);
      stages.armed=await phase('armed',count);
      stages.action=await page.evaluate(mode=>{__testGame.setRunning(true);return stress.release(mode);},mode);
      console.error('release', JSON.stringify(stages.action));
      if (mode==='staged') {
        const progress=()=>page.evaluate(()=>({pending:__testGame.pendingDisassemblyCount(),
          queues:__testGame.disassemblyJobs.length,inFlight:__testGame.disassemblyJobs.reduce((n,j)=>n+j.active.length,0),
          ...stress.activity()}));
        const initial=await progress(), delivered=await phase('staged',count), end=await progress();
        if(end.pending>=initial.pending) throw Error('No staged piece landed during this window');
        stages.staged={...delivered,initial,end,landed:initial.pending-end.pending};
      } else {
        stages.falling=await phase('falling',count);
        await page.evaluate(()=>stress.placeAtRest());
        await phase('idle-warmup',idleWarmup);
        stages.idle=await phase('idle',count);
      }
    }
    if(options.control==='true'){
      const samples=await page.evaluate(count=>new Promise(resolve=>{
        const intervals=[];let last=null;
        function tick(time){
          if(last!==null)intervals.push(time-last);
          last=time;
          if(intervals.length===count)resolve(intervals);else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }),count);
      const intervals=quantiles(samples);
      stages.compositorControl={rafHz:1000/intervals.mean,rafIntervalMs:intervals,gameRunning:false};
    }
    if(errors.length) throw Error(errors.join('\n'));
    const report={browser:browser.version(),gameSha256:hash(game),
      runtimeSha256:Object.fromEntries(Object.entries(runtime).map(([file,bytes])=>[path.basename(file),hash(bytes)])),
      viewport:[width,height],mode,dismantled,monitors,blockedWasmRequests,idleWarmup,phaseFrames:count,...data,...stages};
    const json=JSON.stringify(report,null,2)+'\n';
    if(options.output) fs.writeFileSync(options.output,json); else process.stdout.write(json);
  } finally {await browser.close();}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
