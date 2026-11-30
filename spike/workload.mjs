import {createPhysics, initPhysics} from './adapters/rapier.mjs';

export const cases = ['sleep','rotors','pile','chassis'];
export const protocol = {warmup:240,frames:60,repetitions:3,renderHz:60};
export const order = r => r%2?['rapier','cannon']:['cannon','rapier'];
export const mean = a => a.reduce((x,y)=>x+y,0)/a.length;
export function percentile(a,p) {return [...a].sort((x,y)=>x-y)[Math.max(0,Math.ceil(a.length*p)-1)];}
export function stats(values) {
  return values.length?{mean:mean(values),p50:percentile(values,.5),p95:percentile(values,.95),n:values.length}:null;
}

export async function makeRun(data,id,hz,reference,keepAwake=false) {
  if (![60,240].includes(hz) || !cases.includes(id)) throw Error('Caso o frecuencia desconocidos');
  if (keepAwake && id!=='pile') throw Error('El control de sueño corresponde a la pila');
  const scene=data.scenes[id], steps=hz/protocol.renderHz, dt=1/hz;
  let api=reference;
  if (!api) {
    await initPhysics();
    api=createPhysics({...scene,hz});
    for (const [type,p,q] of scene.bodies) {
      const def=data.templates[type];
      api.addBody(keepAwake?{...def,canSleep:false}:def,p,q,id==='sleep' && def.kind==='dynamic');
    }
    for (const s of scene.joints) api.addHinge(s);
  }
  const dynamic=scene.bodies.flatMap(([t],i)=>data.templates[t].kind==='dynamic'?[i]:[]);
  const speed=scene.joints.map(()=>0), targets=scene.joints.map(j=>j.rpm*Math.PI/30);
  let substeps=0;
  return {
    api,scene,
    prepare(frame) {
      if (id==='pile' && frame%60===0) for (const i of dynamic) api.reset(i);
    },
    physics() {
      for (let sub=0;sub<steps;sub++) {
        for (let j=0;j<speed.length;j++) {
          speed[j]+=Math.max(-16*dt,Math.min(16*dt,targets[j]-speed[j]));
          api.drive(j,speed[j],scene.joints[j].torque);
        }
        api.step();substeps++;
      }
    },
    snapshot() {
      let sleeping=0,minY=Infinity,maxY=-Infinity;
      for (const i of dynamic) {
        const {p,q}=api.pose(i);
        if (![p.x,p.y,p.z,q.x,q.y,q.z,q.w].every(Number.isFinite)) throw Error('Pose no finita');
        if (api.sleeping(i)) sleeping++;
        minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);
      }
      const first=api.pose(dynamic[0]).p;
      const [x,,z]=scene.bodies[dynamic[0]][1];
      const driven=scene.joints.filter(s=>{
        const a=api.angular(s.a),b=api.angular(s.b);
        return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>.1;
      }).length;
      return {pieces:scene.pieces,dynamicBodies:dynamic.length,joints:scene.joints.length,driven,
        sleeping,minY,maxY,firstTravelXZ:Math.hypot(first.x-x,first.z-z),substeps};
    },
    dispose() {api.dispose();}
  };
}
