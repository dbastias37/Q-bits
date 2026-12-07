// Active only inside the dedicated room. All sampling uses the game's existing RAF.
(function(root){
 'use strict';
 const phases=[['Máquinas en marcha',4000],['Lluvia de cubos',5000],['Desarme en el aire',6000],['Asentamiento',7000]];
 const limits={stations:[0,6,3],drones:[0,4,2],belts:[0,4,2],cubes:[1,2000,120],release:[0,6,3]};
 function create(doc,engine){
  const el=name=>doc.getElementById('bench-'+name);
  const screen=el('screen'),options=el('options'),fields=el('controls'),play=el('play');
  let active=false,build=null,run=null,queue=0,cursor=0,phaseDraws=0,phaseStart=0,last=null;
  let lastCompleted=null;
  const completedByEngine=new Map();
  const engineId=()=>root.QBitsPhysics?.active||'cannon';
  const engineLabel=id=>id==='jolt'?'Jolt Physics':'Cannon.js';
  let recentTime=0,recentFrames=0,recentDraws=0,readAt=0,result=null,lastActionMs=0;
  const now=()=>performance.now();
  const machines=n=>n===1?'1 acoplador desarmado':n+' acopladores desarmados';
  const cubes=n=>n===1?'1 cubo soltado':n+' cubos soltados';
  const text=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
  function configMode(){return ['families','pieces','mechanism'].includes(el('mode').value)?el('mode').value:'loose';}
  function config(){
   const out={};
   for(const [name,[min,max,fallback]] of Object.entries(limits)){
    const field=el(name),v=String(field.value).trim();
    out[name]=v&&Number.isFinite(Number(v))?Math.max(min,Math.min(max,Math.round(Number(v)))):fallback;
    field.value=String(out[name]);
   }
   out.mode=configMode();
   return out;
  }
  function status(value){text(el('status'),value);}
  function drawer(open){fields.hidden=!open;options.setAttribute('aria-expanded',String(open));}
  function buttons(){
   const busy=!!(build||run||engine.transferring());
   el('mode').disabled=busy;
   text(el('break'),configMode()==='loose'?'Desarmar en el aire':'Transferir acopladores');
   el('emotions').disabled=busy;
   for(const name of Object.keys(limits))el(name).disabled=busy;
   el('build').disabled=busy;el('drop').disabled=busy||!!queue;
   el('break').disabled=busy||!engine.stations();el('clear').disabled=false;
   play.disabled=!!build&&!build.measure;
   play.dataset.action=play.disabled?'busy':busy?'stop':'play';
   text(play,play.disabled?'Preparando…':busy?'Detener':'Reproducir');
  }
  function clearResult(){result=null;el('results').hidden=true;el('rows').replaceChildren();el('report').hidden=true;}
  function stop(message){
   engine.cancelTransfer();build=run=null;queue=0;last=null;phaseDraws=0;buttons();if(message)status(message);
  }
  function resetRoom(){
   stop();cursor=0;lastActionMs=0;recentTime=0;recentFrames=0;recentDraws=0;readAt=0;
   engine.reset();el('emotions').checked=engine.emotions();text(el('rate'),'— FPS');clearResult();
  }
  function prepare(measure){
   resetRoom();const c=config(),jobs=[];
   for(const key of ['stations','belts','drones'])for(let i=0;i<c[key];i++)jobs.push([key,i]);
   build={c,jobs,index:0,measure};status('Preparando escena…');buttons();
   if(measure)drawer(false);
  }
  function drop(count){
   const actual=Math.min(count,Math.max(0,engine.capacity()-queue));
   queue+=actual;return actual;
  }
  function finishBatch(){
   if(!queue)return;
   const start=now(),budget=Math.min(12,queue,engine.capacity());
   let n=0;
   while(n<budget){
    engine.drop(cursor++);n++;
    if(now()-start>=3)break;
   }
   queue-=n;
   if(run&&run.index===1)run.cubes+=n;
   if(!budget)queue=0;
   if(!queue)buttons();
  }
  function dismantle(n){
   const start=now(),mode=config().mode,count=engine.release(Math.min(engine.stations(),n),mode,(ms,done,actual)=>{
    lastActionMs+=ms;
    if(run)run.releaseMs=lastActionMs;
    if(done!==null){if(run)run.released=actual;else status((actual===1?'1 acoplador transferido':actual+' acopladores transferidos')+' en '+format(lastActionMs)+' ms');buttons();}
   });
   lastActionMs=count?now()-start:0;
   return count;
  }
  function beginPhase(index,time){
   const r=run;
   r.index=index;r.work=[];r.intervals=[];r.drawIntervals=[];r.lastDraw=null;phaseStart=time;phaseDraws=0;r.droppedAt=engine.dropped();
   if(index===1)drop(r.config.cubes);
   if(index===2){r.released=dismantle(r.config.release);r.releaseMs=lastActionMs;}
   if(index===3)engine.stopFeed();
   status(index===2&&r.config.mode!=='loose'?'Transferencia a '+modeLabel(r.config.mode):phases[index][0]);buttons();
  }
  function endPhase(time){
   const r=run,dt=time-phaseStart,sorted=r.intervals.slice().sort((a,b)=>a-b);
   const p95=sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:0;
   const p99=sorted.length?sorted[Math.ceil(sorted.length*.99)-1]:0;
   r.work.sort((a,b)=>a-b);
   const workP95=r.work.length?r.work[Math.ceil(r.work.length*.95)-1]:null;
   r.drawIntervals.sort((a,b)=>a-b);
   const drawP95=r.drawIntervals.length?r.drawIntervals[Math.ceil(r.drawIntervals.length*.95)-1]:null;
   r.rows.push({name:r.index===2&&r.config.mode!=='loose'?'Transferencia a '+modeLabel(r.config.mode):phases[r.index][0],peak:sorted.at(-1)||0,frames:sorted.length,ms:dt,hz:dt?sorted.length*1000/dt:0,fps:dt?phaseDraws*1000/dt:0,p95,p99,drawP95,workP95,
    minFps:r.drawIntervals.length?1000/r.drawIntervals.at(-1):null,
    draws:phaseDraws,droppedSeconds:Math.max(0,engine.dropped()-r.droppedAt)});
  }
  const format=(v,n=1)=>v.toLocaleString('es-CL',{minimumFractionDigits:n,maximumFractionDigits:n});
  const modeLabel=mode=>({loose:'piezas sueltas',families:'familias',pieces:'contenedor mixto',mechanism:'contenedor de mecanismo'}[mode]);
  const emotionLabel=enabled=>enabled?'con emociones':'sin emociones';
  function showResult(){
   result=run;run=null;
   result.pieces=engine.census().pieces;
   const sameLoad=previous=>previous&&!previous.moved&&!result.moved&&previous.config.mode===result.config.mode&&previous.device===result.device&&previous.conditions===result.conditions&&previous.cubes===result.cubes&&previous.released===result.released&&Object.keys(limits).every(key=>previous.config[key]===result.config[key]);
   const otherEngine=completedByEngine.get(result.engine==='jolt'?'cannon':'jolt');
   const compareEngine=sameLoad(otherEngine)&&otherEngine.emotions===result.emotions;
   const previous=compareEngine?otherEngine:lastCompleted;
   const compare=compareEngine||(sameLoad(previous)&&previous.engine===result.engine&&previous.emotions!==result.emotions);
   const header=el('previous');header.hidden=!compare;
   if(compare){
    result.comparison=compareEngine?engineLabel(previous.engine):emotionLabel(previous.emotions);
    result.otherFPS=previous.rows.map(row=>row.fps);text(header,'FPS '+result.comparison);
   }
   if(!result.moved)completedByEngine.set(result.engine,result);
   lastCompleted=result;
   for(const [index,r] of result.rows.entries()){
    const tr=doc.createElement('tr');
    for(const value of [r.name,format(r.fps),format(r.hz),format(r.p95),r.workP95===null?'—':format(r.workP95)]){
     const cell=doc.createElement('td');cell.textContent=value;tr.appendChild(cell);
    }
    if(compare){const cell=doc.createElement('td');cell.textContent=format(result.otherFPS[index]);tr.appendChild(cell);}
    el('rows').appendChild(tr);
   }
   const lost=result.rows.reduce((sum,r)=>sum+r.droppedSeconds,0);
   result.note=engineLabel(result.engine)+' · Pasada '+emotionLabel(result.emotions)+'. FPS de dibujo · Hz del navegador · RAF mide el intervalo entre cuadros. Trabajo mide la duración del bucle del juego en el hilo principal. Meta de trabajo p95: 2 ms. '+cubes(result.cubes)+' · '+(result.config.mode==='loose'?machines(result.released):result.released+' acopladores procesados')+' en '+format(result.releaseMs)+' ms. '+result.pieces+' piezas al final · '+modeLabel(result.config.mode)+' · pico RAF durante el desarme '+format(result.rows[2].peak)+' ms'+(compare?' (pasada anterior: '+previous.pieces+')':'')+'. '+result.device+' · simulación descartada: '+format(lost,2)+' s · cámara '+(result.moved?'recorrida':'fija')+'.';
   text(el('notes'),result.note);el('results').hidden=false;status(compare?'Pasada completa · comparación con la anterior':'Pasada completa. Cambia las emociones y repite con la cámara fija para comparar.');buttons();
  }
  function read(time){
   if(time<readAt)return;
   readAt=time+450;
   if(recentFrames&&recentTime)text(el('rate'),format(1000*recentDraws/recentTime)+' FPS');
   recentTime=0;recentFrames=0;recentDraws=0;
   const remaining=run&&run.index>=0?Math.max(0,Math.ceil((phases[run.index][1]-(time-phaseStart))/1000)):0;
   const s=engine.census();
   text(el('summary'),s.pieces+' / '+s.limit+' piezas · '+s.stations+' acopl. · '+s.drones+' en vuelo · '+s.belts+' cintas activas'+(queue?' · '+queue+' cubos en cola':'')+(remaining?' · '+remaining+' s':''));
  }
  function tick(time){
   if(!active||doc.hidden)return;
   if(run&&run.engine!==engineId()){
    stop('Cambió el motor de físicas. Repite la pasada para medir un solo motor.');return;
   }
   if(build){
    try{
     if(build.index<build.jobs.length){const [key,i]=build.jobs[build.index++];engine.spawn(key,i);return;}
     const b=build;build=null;engine.ready();
     if(b.measure)run={engine:engineId(),conditions:engine.conditions?.(),config:b.c,emotions:engine.emotions(),device:engine.device(),index:-1,rows:[],moved:false,cubes:0,released:0,releaseMs:0};
     status(b.measure?'Midiendo…':'Escena lista para recorrer');last=null;buttons();
     if(!b.measure&&doc.activeElement===el('title'))play.focus({preventScroll:true});
     readAt=0;read(time);return;
    }catch(error){console.error('Q-bits · benchmark',error);resetRoom();status('Preparación interrumpida. '+error.message);buttons();return;}
   }
   const dt=last===null?0:time-last;last=time;
   if(dt>0){recentTime+=dt;recentFrames++;}
   if(run){
    if(run.index===-1)beginPhase(0,time);
    else if(dt>0){
     run.intervals.push(dt);
     if(time-phaseStart>=phases[run.index][1]&&!queue&&!engine.transferring()){
      endPhase(time);
      if(run.index===phases.length-1)showResult();else beginPhase(run.index+1,time);
     }
    }
   }
   finishBatch();read(time);
  }
  function leave(){
   if(!active)return;
   stop();lastCompleted=null;clearResult();drawer(false);screen.hidden=true;engine.leave();active=false;
   doc.body.dataset.benchmark='false';
  }
  function open(){
   if(active)return true;
   if(!engine.enter())return false;
   active=true;doc.body.dataset.benchmark='true';screen.hidden=false;drawer(false);prepare(false);
   el('help').textContent=engine.touch()?'Mueve la palanca para caminar y arrastra la escena para mirar. Reproducir reconstruye la escena con estas cantidades.':'WASD para moverte. Arrastra la escena para mirar. Reproducir reconstruye la escena con estas cantidades.';
   el('title').focus({preventScroll:true});return true;
  }
  play.addEventListener('click',()=>{if(build||run){stop('Pasada detenida');return;}prepare(true);});
  el('mode').addEventListener('change',buttons);
  el('emotions').addEventListener('change',()=>{
   if(build||run){el('emotions').checked=engine.emotions();return;}
   const saved=engine.setEmotions(el('emotions').checked);
   status('Escena '+emotionLabel(engine.emotions())+'. '+(saved?'Reproduce otra pasada para comparar.':'Ajuste válido durante esta sesión.'));
  });
  options.addEventListener('click',()=>drawer(fields.hidden));
  el('build').addEventListener('click',()=>{if(!build&&!run)prepare(false);});
  el('drop').addEventListener('click',()=>{if(build||run||queue)return;const n=drop(config().cubes);status(n?'Caída de '+n+' cubos':'Sala llena');buttons();});
  el('break').addEventListener('click',()=>{if(build||run)return;const n=dismantle(config().release);status(engine.transferring()?'Preparando transferencia…':machines(n)+' en '+format(lastActionMs)+' ms');buttons();});
  el('clear').addEventListener('click',()=>{resetRoom();buttons();status('Sala vacía');});
  el('copy').addEventListener('click',async()=>{
   if(!result)return;
   const copied=result,c=copied.config;
   const report=['Benchmark de Q-bits · '+c.stations+' acopladores, '+c.drones+' drones, '+c.belts+' cintas',
    ...result.rows.map((r,i)=>r.name+' · '+format(r.fps)+' FPS · '+format(r.hz)+' Hz · p95 RAF '+format(r.p95)+' ms · p99 RAF '+format(r.p99)+' ms · mínimo entre dibujos '+(r.minFps===null?'n/d':format(r.minFps)+' FPS')+' · p95 trabajo '+(r.workP95===null?'—':format(r.workP95)+' ms')+' · máximo RAF '+format(r.peak)+' ms · p95 dibujo '+(r.drawP95===null?'—':format(r.drawP95)+' ms')+' · '+r.draws+' dibujos'+(result.otherFPS?' · '+result.comparison+' '+format(result.otherFPS[i])+' FPS':'')),result.note].join('\n');
   try{await root.navigator.clipboard.writeText(report);if(active&&result===copied)status('Resultado copiado');}
   catch{if(active&&result===copied){const field=el('report');field.hidden=false;field.value=report;field.focus();field.select();status('Selecciona y copia el resultado.');}}
  });
  el('exit').addEventListener('click',leave);
  function interrupt(){
   if(!active)return;
   if(run||build?.measure||engine.transferring())stop('Pasada interrumpida. Pulsa Reproducir para repetirla.');
   recentTime=0;recentFrames=0;recentDraws=0;last=null;readAt=0;engine.resetClock();
  }
  function drawn(){
   recentDraws++;
   if(!run||run.index<0||last===null)return;
   if(run.lastDraw!==null&&last>run.lastDraw)run.drawIntervals.push(last-run.lastDraw);
   run.lastDraw=last;phaseDraws++;
  }
  return {open,leave,tick,interrupt,drawn,
   get measuring(){return !!run;},recordWork(ms){if(run?.index>=0)run.work.push(ms);},
   moved(){if(run)run.moved=true;},
   get active(){return active;},get building(){return !!build;}};
 }
 root.QBitsPlayBenchmark={create};
})(window);
