import {makeRun} from './workload.mjs';
import {makeView} from './view.mjs';
import {measureBrowser} from './browser-run.mjs';
const scene=document.querySelector('#scene'), hz=document.querySelector('#hz'), status=document.querySelector('#status');
const controls=[...document.querySelectorAll('button,select')], canvas=document.querySelector('canvas');
let run,view,animation,last=0,debt=0;
const data=fetch('./scenes.json').then(r=>{if(!r.ok) throw Error('No se pudo cargar la escena');return r.json();});
function draw(stamp) {
  if (last) debt+=Math.min((stamp-last)/1000,.1);
  last=stamp;
  while (debt>=1/60) {run.physics();debt-=1/60;}
  view.draw();animation=requestAnimationFrame(draw);
}
async function start(measure=false) {
  controls.forEach(c=>c.disabled=true);cancelAnimationFrame(animation);
  try {
    view?.dispose();view=null;run?.dispose();run=null;
    const scenes=await data, rate=Number(hz.value);
    run=await makeRun(scenes,scene.value,rate);
    view=makeView(canvas,scenes,run,scene.value);last=0;debt=0;
    status.textContent=run.scene.pieces+' piezas · '+run.scene.joints.length+' bisagras · '+rate+' Hz';
    if (measure) {
      status.textContent='Calentando 240 cuadros y midiendo 60…';
      const r=await measureBrowser(run,view), ms=n=>n.toLocaleString('es-CL',{maximumFractionDigits:2});
      status.textContent='Promedio en ms · Física (tiempo transcurrido) '+ms(r.physics.mean)+' · Envío de render '+ms(r.render.mean)+
        ' · Intervalo de cuadro '+ms(r.raf.mean)+' · GPU '+(r.gpu.ms?ms(r.gpu.ms.mean):'sin muestra válida');
    }
    animation=requestAnimationFrame(draw);
  } catch (e) {status.textContent='No se pudo ejecutar la escena. '+e.message;}
  finally {controls.forEach(c=>c.disabled=false);}
}
document.querySelector('#restart').onclick=()=>start();
document.querySelector('#measure').onclick=()=>start(true);
scene.onchange=hz.onchange=()=>start();
if (!new URL(location.href).searchParams.has('runner')) start();
