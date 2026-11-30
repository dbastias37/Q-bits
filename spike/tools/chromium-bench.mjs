import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import legacy from './legacy.cjs';
import {protocol,cases,order,stats} from '../workload.mjs';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.QBITS_PLAYWRIGHT||'playwright-core');
const root=fileURLToPath(new URL('../../',import.meta.url));
const smoke=process.argv.includes('--smoke');
const keepAwake=process.argv.includes('--awake-pile');
const settings=smoke?{warmup:2,frames:3,repetitions:1,renderHz:60}:protocol;
const output=process.argv.slice(2).find(s=>!s.startsWith('--'));
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
  const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
  if (!p.startsWith(root)) {res.writeHead(403).end();return;}
  try {
    let source=fs.readFileSync(p);
    if (p===path.join(root,'assets/js/game.js')) {
      const js=source.toString(),end=js.lastIndexOf('})();');
      if (end<0) throw Error('Cierre del juego ausente');
      source=js.slice(0,end)+legacy.browserHook()+js.slice(end);
    }
    if (p===path.join(root,'assets/js/boot.js')) {
      // Use the product's dependency order without starting its music, menu
      // or animation loop in parallel with the measured page.
      const code=source.toString(),first=code.indexOf("await loadScript('assets/js/cannon.min.js')"),
        last=code.indexOf("await loadScript('assets/js/game.js');")+ "await loadScript('assets/js/game.js');".length;
      if (first<0 || last<=first) throw Error('Secuencia de arranque desconocida');
      const loads=code.slice(first,last).split('\n').filter(line=>!line.includes('?.preload()')).join('\n');
      source="const update=()=>{};const loadScript=src=>new Promise((ok,fail)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=fail;document.head.append(s)});(async()=>{"+loads+"})()";
    }
    res.writeHead(200,{'Content-Type':mime[path.extname(p)]||'application/octet-stream','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp'}).end(source);
  } catch {res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const args=process.env.QBITS_SWIFTSHADER==='1'?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[];
let browser;
try {
  browser=await chromium.launch({executablePath:process.env.QBITS_CHROMIUM||undefined,headless:true,args});
  const report={environment:{chromium:browser.version(),platform:process.platform,cpu:os.cpus()[0].model,args},protocol:settings,keepAwake,runs:[]};
  for (const id of (keepAwake?['pile']:smoke?['chassis']:cases)) for (const hz of (smoke?[60]:[60,240])) {
    for (let rep=0;rep<settings.repetitions;rep++) for (const engine of order(rep)) {
      const context=await browser.newContext({viewport:{width:1000,height:720},deviceScaleFactor:1});
      try {
        const page=await context.newPage(), errors=[];
        page.on('pageerror',err=>errors.push(err.message));
        // Serve the existing world and patched solver only to the reference.
        await page.goto(base+(engine==='cannon'?'/index.html':'/spike/index.html?runner'),{waitUntil:'load'});
        if(engine==='cannon') await page.waitForFunction(()=>typeof window.__originalSpike==='function');
        const cdp=await context.newCDPSession(page), marks=[];
        cdp.on('Tracing.dataCollected',({value})=>{for(const e of value) if(e.name.startsWith('qbits.')) marks.push(e);});
        await cdp.send('Tracing.start',{categories:'-*,blink.user_timing',transferMode:'ReportEvents'});
        const result=await page.evaluate(async({id,hz,engine,settings,keepAwake})=>{
          const [{makeRun},{cannonReference},{makeView},{measureBrowser}]=await Promise.all([
            import('/spike/workload.mjs'),import('/spike/adapters/cannon-reference.mjs'),
            import('/spike/view.mjs'),import('/spike/browser-run.mjs')]);
          const data=await (await fetch('/spike/scenes.json')).json();
          const reference=engine==='cannon'?cannonReference(window.__originalSpike(id,hz),data.scenes[id],hz,keepAwake):null;
          document.body.replaceChildren();
          for (const sheet of document.querySelectorAll('style,link[rel="stylesheet"]')) sheet.remove();
          document.body.removeAttribute('data-booting');document.body.style.cssText='margin:0;background:white';
          const canvas=document.createElement('canvas');document.body.append(canvas);
          canvas.style.cssText='display:block;width:960px;height:540px';
          const run=await makeRun(data,id,hz,reference,keepAwake),view=makeView(canvas,data,run,id);
          try {return await measureBrowser(run,view,settings,true);}
          finally {view.dispose();run.dispose();}
        },{id,hz,engine,settings,keepAwake});
        const drained=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
        await cdp.send('Tracing.end');await drained;
        result.threadCpu={};
        for (const phase of ['physics','render']) {
          const relevant=marks.filter(e=>e.name.startsWith('qbits.'+phase+'.')).sort((a,b)=>a.ts-b.ts);
          const samples=[];
          for(let i=0;i+1<relevant.length;i+=2) {
            const [a,b]=relevant.slice(i,i+2);
            if (a.name.endsWith('.begin') && b.name.endsWith('.end') && a.tid===b.tid && Number.isFinite(a.tts) && Number.isFinite(b.tts))
              samples.push((b.tts-a.tts)/1000);
          }
          result.threadCpu[phase]=samples.length===settings.frames?stats(samples):null;
          result.samples[phase+'Thread']=samples;
        }
        if (errors.length) throw Error(errors.join('\n'));
        if (result.final.substeps-result.initial.substeps!==settings.frames*hz/60) throw Error('Faltan pasos de física');
        report.runs.push({id,hz,rep:rep+1,engine,...result});
        console.error(id,hz,rep+1,engine,result.physics.mean.toFixed(3),result.raf.mean.toFixed(2),'ms');
      } finally {await context.close();}
    }
  }
  const json=JSON.stringify(report)+'\n';
  if(output) fs.writeFileSync(output,json);else process.stdout.write(json);
} finally {await browser?.close();await new Promise(resolve=>server.close(resolve));}
