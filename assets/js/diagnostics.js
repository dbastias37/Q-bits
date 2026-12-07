// Read-only views of the live scene. Sampling is driven by the existing frame loop.
(function(root){
  'use strict';
  const interval = 500, historyLimit = 12;
  const joltContactPage = ['Contactos de Jolt', ['JoltInterface.Step','constraints.sync','contacts.afterStep','prepareMechanicalRest','settleSupportedGroups','settleFeederFloorPenetration']];
  const cannonContactPage = ['Contactos de Cannon', ['broadphase.collisionPairs','narrowphase.getContacts','solver.solve','prepareMechanicalRest','settleSupportedGroups','settleFeederFloorPenetration']];
  const pages = [
    ['Ciclo del juego', ['frame','pollGamepadInput','dispatchControlAction','advanceSimulation','world.step','stepLogic','renderScene','autosaveGame']],
    ['Entrada y cámara', ['onPhysicalKeyDown','onPhysicalMouseDown','handleWheel','movePlayer','updatePosture','updateHeldFocus','updateGrab','updateTarget','updateSelectionHud']],
    ['Física', ['stepSimulation','stepPhysics','refreshRotors','updateCampaignPressure','updateButtonPhysics','prepareRotorPower','wakeMechanicalRest','world.step','stabilizeRotors','finishMechanicalRest']],
    cannonContactPage,
    ['Mecanismos', ['updatePowerNetwork','updateRotorMotors','driveRobotArms','driveConveyors','driveServos','updateFlights','updateRotorPower','validateServoMarches','tickContactSensors','tickFlightSensors']],
    ['Transporte y producción', ['updateConveyors','updateRobotGrips','updateRobotArms','tickAssemblers','tickCutters','productionForces','tickProduction','tickAutomation','tickCeilingFeeders','tickReconfiguration']],
    ['Materia y construcción', ['makeGroup','removeGroup','weld','updateCooling','updateMoods','updateBlueprints','advanceFamilyGrouping','updateFamilies','updateDisassembly','updateBatteryLiquids']],
    ['Escena y navegación', ['tickStory','updatePuzzle','trajectorySystem.update','runNavigationJobs','updateRoutes','updateHauling','updateCreationPlacement','updateShelfPlacement','updateFamilyPlacement','saveCurrentGame']],
    ['Dibujo, sonido e interfaz', ['beginVisibilityFrame','drawStoryWorld','drawQubits','drawStoryGlass','QBitsFootsteps.update','QBitsJoinAudio.update','updateSpeechLogic','updateSpeechLayout','liveMechanismPanel','renderSettingsPreview']],
    ['Operaciones', ['beginCreationPlacement','confirmCreationPlacement','configureRoom','configureFeeder','emitFeederPart','beginStagedDisassembly','startConveyor','stopConveyor','startFlight','stopFlight']],
    ['Orden de llamadas', [], 'order'],
    ['Registro de eventos', [], 'events']
  ];
  const names = [...new Set([...pages,joltContactPage].flatMap(page=>page[1]))];
  const rows = [['total','Total en sala'],['deployed','Desplegadas'],['contact','Con contacto¹'],['awake','Activas'],['sleepy','Por dormir'],['sleep','En reposo'],['fixed','Fijas o guiadas'],['stored','En familias'],['pending','En desarme'],['shelf','En repisas'],['cable','En cables']];
  const axes = ['x','y','z'];
  function isShape(wanted,reported){return wanted===reported || wanted?.convexPolyhedronRepresentation===reported;}
  function cellCoordinate(value,half,count){return Math.min(count-1,Math.max(0,Math.floor((value+half)*count/(2*half))));}
  function gridIndex(x,y,z,dims){return (z*dims.y+y)*dims.x+x;}

  // The narrowphase can report a Box's convex representation. A merged box can
  // own many cubes. Index their original material IDs in that box's local grid.
  function contactLayout(group,unit){
    const byShape = new Map(), body = group.body;
    for(const part of group.parts){
      const shape = group.partShapes.get(part.id);
      if(!byShape.has(shape))byShape.set(shape,{parts:[]});
      byShape.get(shape).parts.push(part);
    }
    for(let i=0;i<body.shapes.length;i++){
      const shape=body.shapes[i], entry=byShape.get(shape);
      if(!entry)continue;
      if(shape.convexPolyhedronRepresentation)byShape.set(shape.convexPolyhedronRepresentation,entry);
      if(entry.parts.length===1)continue;
      entry.inverse=body.shapeOrientations[i].conjugate();entry.origin=body.shapeOffsets[i];entry.half=shape.halfExtents;
      const dims=entry.dims={}, cells=entry.cells=new Map();
      for(const axis of axes)dims[axis]=Math.round(2*entry.half[axis]/unit);
      for(const part of entry.parts){
        const p=entry.inverse.vmult(part.offset.vsub(entry.origin));
        cells.set(gridIndex(cellCoordinate(p.x,entry.half.x,dims.x),cellCoordinate(p.y,entry.half.y,dims.y),cellCoordinate(p.z,entry.half.z,dims.z),dims),part);
      }
    }
    return byShape;
  }
  function readMatter({groups,families,jobs,shelves,cables,cargos,world,bodyTypes,unit,limit},{layouts,inventory}){
    const counts=Object.fromEntries(rows.map(([key])=>[key,[0,0]]));
    const shapes={cube:0,pyramid:0,tetra:0,coupler:0}, touched=new Set(), pairs=new Set(), inverses=new Map();
    let weight=0, points=0;
    function count(key,part){counts[key][0]++;if(!part.shape||part.shape==='cube')counts[key][1]++;}
    function touch(part){if(!touched.has(part.id)){touched.add(part.id);count('contact',part);}}
    function contactSide(body,shape,relative){
      const g=body.qubitGroup;if(!g||!shape)return;
      if(g.parts.length===1){const part=g.parts[0];if(isShape(g.partShapes.get(part.id),shape))touch(part);return;}
      let layout=layouts.get(g);
      if(!layout){layout=contactLayout(g,unit);layouts.set(g,layout);}
      const entry=layout.get(shape);if(!entry)return; // Conveyor skins and family shells do not identify a material cell.
      if(entry.parts.length===1){touch(entry.parts[0]);return;}
      let inverse=inverses.get(body);
      if(!inverse){inverse=body.quaternion.conjugate();inverses.set(body,inverse);}
      const p=entry.inverse.vmult(inverse.vmult(relative).vsub(entry.origin)),h=entry.half,d=entry.dims;
      // On a cell seam both adjacent cubes own this point. Clamping also absorbs solver penetration at the outer face.
      const tolerance=.001;
      const x0=cellCoordinate(p.x-tolerance,h.x,d.x),x1=cellCoordinate(p.x+tolerance,h.x,d.x);
      const y0=cellCoordinate(p.y-tolerance,h.y,d.y),y1=cellCoordinate(p.y+tolerance,h.y,d.y);
      const z0=cellCoordinate(p.z-tolerance,h.z,d.z),z1=cellCoordinate(p.z+tolerance,h.z,d.z);
      for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const part=entry.cells.get(gridIndex(x,y,z,d));if(part)touch(part);
      }
    }
    for(const group of groups){
      const body=group.virtualConveyor?.baseGroup.body||group.body;
      const state=body.type!==bodyTypes.DYNAMIC?'fixed':body.sleepState===bodyTypes.SLEEPING?'sleep':body.sleepState===bodyTypes.SLEEPY?'sleepy':'awake';
      for(const part of group.parts){count('deployed',part);count(state,part);shapes[part.shape]++;weight+=part.weight;}
    }
    // Stored items have immutable geometry. A withdrawal or a new deposit changes the item reference.
    function addStored(key,item){
      let tally=inventory.get(item);
      if(!tally){
        tally=[0,0];for(const g of item.groups)for(const p of g.parts){tally[0]++;if(!p.shape||p.shape==='cube')tally[1]++;}
        inventory.set(item,tally);
      }
      counts[key][0]+=tally[0];counts[key][1]+=tally[1];
    }
    for(const family of families)for(const item of family.items)addStored('stored',item);
    for(const shelf of shelves)for(const cell of shelf.cells)for(const item of cell.items)addStored('shelf',item);
    for(const cable of cables)for(const material of cable.materials)count('cable',material);
    for(const job of jobs)for(let i=job.cursor;i<job.parts.length;i++)count('pending',job.parts[i]);
    for(const key of ['deployed','stored','pending','shelf','cable'])for(let i=0;i<2;i++)counts.total[i]+=counts[key][i];
    const bodies=world.bodies;
    for(const c of world.contacts){
      const a=c.bi,b=c.bj;
      if(!c.enabled||bodies[a.index]!==a||bodies[b.index]!==b)continue;
      points++;pairs.add(Math.min(a.index,b.index)*bodies.length+Math.max(a.index,b.index));
      contactSide(a,c.si,c.ri);contactSide(b,c.sj,c.rj);
    }
    return {counts,shapes,weight,cargos:cargos.length,bodies:bodies.length,pairs:pairs.size,points,limit,used:counts.deployed[0]+counts.stored[0]+counts.pending[0]};
  }
  function clock(ms){const s=Math.floor(ms/1000);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
  function setText(node,text){if(node.textContent!==text)node.textContent=text;}
  const engineName=metrics=>(metrics.engine==='jolt'?'Jolt Physics':'Cannon.js')+' '+metrics.version+' · '+metrics.threads+' hilo'+(metrics.threads===1?'':'s');
  const metric=(n,unit)=>Number.isFinite(n)?n.toFixed(2)+' '+unit:'n/d';
  const mib=n=>Number.isFinite(n)?metric(n/1048576,'MiB'):'n/d';
  function create(doc,{matter,status}){
    const $=id=>doc.getElementById(id), matterPanel=$('matter-monitor'), tracePanel=$('process-monitor');
    const cells=new Map(), events=[], order=[];
    let latestOrder=[];
    let matterCache=null,calls=null,latest=null,page=0,traceStart=0,lastStatus='',sampleStart=0,nextMatter=0,nextTrace=0,span=0;
    function event(time,text){
      if(!calls)return;
      const line=clock(Math.max(0,time-traceStart))+'  '+String(text).replace(/\s+/g,' ').slice(0,100);
      if(events.length===historyLimit)events.shift();events.push(line);
    }
    function showMatter(){
      if(!cells.size){
        for(const [key,label] of rows){
          const tr=doc.createElement('tr'),th=doc.createElement('th'),a=doc.createElement('td'),b=doc.createElement('td');
          tr.dataset.metric=key;th.scope='row';th.textContent=label;tr.append(th,a,b);$('matter-readings').append(tr);cells.set(key,[a,b]);
        }
      }
      const m=matter(matterCache);
      for(const [key,pair] of cells)for(let i=0;i<2;i++)setText(pair[i],String(m.counts[key][i]));
      setText($('matter-forms'),'Pirámides '+m.shapes.pyramid+' · T-bits '+m.shapes.tetra+' · Enganches '+m.shapes.coupler);
      setText($('matter-load'),'Masa desplegada '+Number(m.weight.toFixed(2)).toLocaleString('es-CL')+' u · Cargas '+m.cargos);
      const quota=$('matter-quota');quota.hidden=!m.limit;
      if(m.limit)setText(quota,'Cupo del banco '+m.used+' / '+m.limit+' piezas');
      const physics=root.QBitsPhysics?.metrics?.();
      if(physics)setText($('matter-engine'),engineName(physics)+' · '+physics.bodies+' cuerpos · '+physics.activeBodies+' activos · '+physics.sleepingBodies+' en reposo · '+physics.constraints+' restricciones · '+physics.contacts+' contactos');
      setText($('matter-contacts'),m.bodies+' cuerpos físicos · '+m.pairs+' pares · '+m.points+' puntos de contacto');
    }
    function showTrace(){
      const current=pages[page];
      const [title,group,mode]=current===cannonContactPage && root.QBitsPhysics?.active==='jolt' ? joltContactPage : current;
      const list=mode==='order'?latestOrder.slice(-10):group;
      tracePanel.dataset.history=String(mode==='events');
      setText($('process-page'),(page+1)+'/'+pages.length+' · '+title);
      setText($('process-state'),lastStatus);
      const duration=(span/1000).toFixed(2).replace('.',',')+' s';
      setText($('process-period'),span?(mode==='order'?'Últimas 10 funciones distintas · ':'Llamadas en ')+duration:'Recogiendo llamadas…');
      const lines=list.map(name=>name.padEnd(22)+' '+(latest?String(latest[name]).padStart(4):'   ·'));
      setText($('process-calls'),lines.join('\n'));
      $('process-calls').hidden=mode==='events';$('process-period').hidden=mode==='events';
      setText($('process-events'),events.slice(mode==='events'?-historyLimit:-3).join('\n'));
    }
    // RAF intervals include time spent waiting to present. Keep them separate
    // from physics ticks, render submissions and CPU time.
    let frameIntervals=null,frameIndex=0,frameCount=0,lastFrame=null;
    let draws=0,lastDraw=null,longestDraw=0,lastRenderMs=null;
    function drawn(time,ms){
      if(!calls)return;
      draws++;lastRenderMs=ms;
      if(lastDraw!==null&&time>lastDraw)longestDraw=Math.max(longestDraw,time-lastDraw);
      lastDraw=time;
    }
    function resetCadence(){frameIndex=0;frameCount=0;lastFrame=null;draws=0;lastDraw=null;longestDraw=0;lastRenderMs=null;}
    doc.addEventListener('visibilitychange',resetCadence);
    function refresh(time){
      if(frameIntervals){
        if(lastFrame!==null&&time>lastFrame){
          frameIntervals[frameIndex]=time-lastFrame;
          frameIndex=(frameIndex+1)%frameIntervals.length;
          frameCount=Math.min(frameCount+1,frameIntervals.length);
        }
        lastFrame=time;
      }
      if(matterCache&&time>=nextMatter){nextMatter=time+interval;showMatter();}
      if(!calls||time<nextTrace)return;
      if(frameCount){
        const ordered=frameIntervals.slice(0,frameCount).sort();
        const mean=ordered.reduce((sum,ms)=>sum+ms,0)/frameCount,p95=ordered[Math.ceil(.95*frameCount)-1];
        const p99=ordered[Math.ceil(.99*frameCount)-1];
        const drawRate=time>sampleStart?1000*draws/(time-sampleStart):0;
        setText($('process-cadence'),'Bucle RAF '+(1000/mean).toFixed(1)+' Hz · p95 '+p95.toFixed(1)+' ms · p99 '+p99.toFixed(1)+' ms · media '+metric(mean,'ms')+' · dibujo '+drawRate.toFixed(1)+' FPS · mínimo entre dibujos '+(longestDraw?(1000/longestDraw).toFixed(1)+' FPS':'n/d'));
        draws=0;longestDraw=0;
      }
      const physics=root.QBitsPhysics?.metrics?.();
      if(physics){
        setText($('process-engine'),engineName(physics)+' · inicio '+metric(physics.initMs,'ms')+' · creación de cuerpos '+metric(physics.bodyCreationMs,'ms'));
        setText($('process-physics'),'Paso '+metric(physics.stepMs,'ms')+' · sincronización '+metric(physics.syncMs,'ms')+' · último dibujo CPU '+metric(lastRenderMs,'ms')+' · montón JS '+mib(physics.heapBytes)+' · WASM '+mib(physics.wasmBytes));
      }
      const elapsed=time-sampleStart;sampleStart=time;nextTrace=time+interval;
      latest??=Object.create(null);
      for(const name of names){latest[name]=calls[name];calls[name]=0;}
      latestOrder=order.splice(0);span=elapsed;const state=status();if(lastStatus!==state){lastStatus=state;event(time,state);}
      const activity=['makeGroup','removeGroup','weld','emitFeederPart','startConveyor','stopConveyor','saveCurrentGame'].filter(name=>latest[name]);
      if(activity.length)event(time,activity.map(name=>name+' ×'+latest[name]).join(' · '));
      showTrace();
    }
    function toggleMatter(time){
      matterCache=matterCache?null:{layouts:new WeakMap(),inventory:new WeakMap()};matterPanel.hidden=!matterCache;
      if(matterCache){showMatter();nextMatter=time+interval;}
    }
    function hit(name){if(calls[name]++===0)order.push(name);}
    function toggleTrace(time){
      resetCadence();
      if(calls){frameIntervals=null;calls=null;latest=null;events.length=0;order.length=0;latestOrder=[];tracePanel.hidden=true;return null;}
      frameIntervals=new Float32Array(120);setText($('process-cadence'),'Midiendo cadencia…');
      calls=Object.fromEntries(names.map(name=>[name,0]));page=0;span=0;traceStart=sampleStart=time;nextTrace=time+interval;
      lastStatus=status();tracePanel.hidden=false;event(time,lastStatus);showTrace();return hit;
    }
    function nextPage(){if(calls){page=(page+1)%pages.length;showTrace();}}
    return {get visible(){return !!(calls||matterCache);},toggleMatter,toggleTrace,nextPage,refresh,event,drawn};
  }
  const api={create,readMatter};if(typeof module==='object'&&module.exports)module.exports=api;else root.QBitsDiagnostics=api;
})(typeof window==='object'?window:globalThis);
