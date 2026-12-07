(function(root,factory){
  'use strict';
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.QBitsSceneFiles=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
  'use strict';
  const FORMAT='qbits-scene',VERSION=1,MAX_BYTES=8*1024*1024;
  const KEY='qbits.editor.scene.v1',LIBRARY='qbits.editor.library.v1',PREFIX='qbits.editor.document.';
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function fail(message){throw new Error(message);}
  function verifyData(data){
    const saves=root.QBitsSavedGames||(typeof require==='function'?require('./save-games.js'):null);
    if(!saves||!saves.validate||!saves.validate('lab',data).ok)
      fail('La escena no contiene un guardado válido del banco de pruebas.');
    return data;
  }
  function stable(value){
    if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
    if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}';
    return JSON.stringify(value);
  }
  function codeFor(data){
    const text=stable(data);
    // Stable 64-bit non-cryptographic checksum, for matching a scene in chat.
    let a=0xcbf29ce484222325n;
    for(let i=0;i<text.length;i++){
      const n=text.charCodeAt(i);
      a^=BigInt(n&255);a=BigInt.asUintN(64,a*0x100000001b3n);
      a^=BigInt(n>>>8);a=BigInt.asUintN(64,a*0x100000001b3n);
    }
    return 'QBSC1-'+a.toString(16).toUpperCase().padStart(16,'0');
  }
  function inventory(data){
    const snap=data.snapshot||{},shapes={},ids=new Set(),components=[],objects=[];
    let pieces=0,activeGroups=0,totalMass=0;
    function readPart(p){
      if(!p||typeof p!=='object'||!Number.isSafeInteger(p.id)||!p.shape||ids.has(p.id))return;
      ids.add(p.id);pieces++;shapes[p.shape]=(shapes[p.shape]||0)+1;
      if(Number.isFinite(p.weight))totalMass+=p.weight;
      const features=[];
      for(const k of ['workshop','trajectory','gripper','cutter','externalBattery','rotor','sensor','flight','matter'])
        if(p.mood&&p.mood[k])features.push(k);
      if(features.length)components.push({id:p.id,shape:p.shape,features});
    }
    for(const group of snap.groups||[]){
      activeGroups++;
      const members=(group.parts||[]).filter(p=>p&&Number.isSafeInteger(p.id));
      const item={rootId:members[0]?.id??null,parts:members.map(p=>({id:p.id,shape:p.shape,weight:p.weight,
        energyFraction:p.mood&&Number.isFinite(p.mood.energy)?p.mood.energy:null})),
        position:members[0]?.p&&['x','y','z'].every(k=>Number.isFinite(members[0].p[k]))?
          [members[0].p.x,members[0].p.y,members[0].p.z]:null};
      objects.push(item);
      for(const p of members)readPart(p);
    }
    const stored={families:0,disassembly:0,cables:0,shelves:0};
    function addStored(p,kind){const count=pieces;readPart(p);if(pieces!==count)stored[kind]++;}
    for(const family of snap.families||[])for(const item of family.items||[]){
      for(const group of item.groups||[])for(const p of group.parts||[])addStored(p,'families');
      for(const p of item.parts||[])addStored(p,'families');
    }
    for(const job of snap.disassembly||[])for(const p of job.parts||[])addStored(p,'disassembly');
    for(const cable of snap.powerNetwork?.cables||[])for(const p of cable.materials||[])addStored(p,'cables');
    for(const shelf of snap.shelves||[])for(const cell of shelf.cells||[])for(const item of cell.items||[])for(const group of item.groups||[])for(const p of group.parts||[])addStored(p,'shelves');
    const systems={},mechanisms=[];
    for(const k of ['rotors','rotorSets','powerNetwork','conveyors','robotArms','shelves','contacts','alphaScene','families','workshop']){
      if(!own(snap,k))continue;
      const value=snap[k];
      systems[k]=Array.isArray(value)?value.length:value&&typeof value==='object'?Object.keys(value).length:0;
      if(Array.isArray(value))for(const entry of value){
        if(!entry||typeof entry!=='object')continue;
        const ref={type:k};
        for(const name of ['id','baseId','ownerId','kind','type','status','name']){
          if(['string','number'].includes(typeof entry[name]))ref[name]=entry[name];
        }
        mechanisms.push(ref);
      }
    }
    if(snap.mineralFarm){
      const farm=snap.mineralFarm,modules=[farm,...(farm.extra||[])].filter(bed=>bed.wall);
      if(modules.length){
        systems.wallCondensers=modules.length;stored.dispensers=0;stored.pocket=0;
        for(const p of farm.pocket?.qbits||[])addStored(p,'pocket');
        for(const bed of modules){
          mechanisms.push({type:'condenser',wall:bed.wall,u:bed.u,height:bed.v,phase:bed.phase,
            crew:bed.crew.filter(Boolean),minerals:bed.dispenser.length,pendingQbits:bed.rewardQueue.length});
          for(const p of bed.rewardQueue)addStored(p,'dispensers');
        }
      }
    }
    const strips=(snap.mineralFarm?.pocket||snap.playerPocket)?.strips||[];
    if(snap.treadPresses?.length||snap.looseWinches?.length||strips.length||snap.crawlerTracks?.length){
      stored.winches=0;
      if(snap.treadPresses?.length)systems.treadPresses=snap.treadPresses.length;
      if(snap.looseWinches?.length)systems.looseWinches=snap.looseWinches.length;
      for(const press of snap.treadPresses||[]){
        const finished=(press.output?[press.output]:[]).concat(press.queue);
        mechanisms.push({type:'tread-press',wall:press.wall,u:press.u,height:press.v,automatic:press.automatic,
          batch:press.size,loaded:press.slots.filter(Boolean).length,processing:press.job?.parts.length||0,ready:finished.length});
        for(const p of [...press.slots,...(press.job?.parts||[]),...finished.flat()])addStored(p,'winches');
      }
      for(const strip of strips)for(const p of strip.parts||strip)addStored(p,'winches');
      for(const strip of snap.looseWinches||[])for(const p of strip.parts)addStored(p,'winches');
      for(const track of snap.crawlerTracks||[])for(const p of track.stock)addStored(p,'winches');
    }
    if(snap.deliveryHub){
      systems.deliveryTrays=snap.deliveryHub.trays.length;
      for(const t of snap.deliveryHub.trays)mechanisms.push({type:'delivery-hub',id:t.id,wall:t.wall,u:t.u,height:t.v,
        mode:snap.deliveryHub.mode,done:t.done,orders:t.rows.map(r=>({product:r.name||r.kind,count:r.count,repeat:r.repeat}))});
    }
    if(snap.pneumaticLines?.length){
      systems.pneumaticLines=snap.pneumaticLines.length;
      for(const l of snap.pneumaticLines)mechanisms.push({type:'pneumatic-line',entry:l.entry,exit:l.exit,modules:l.steps.length+1,inTransit:l.rides.length});
    }
    if(snap.ceilingSupply){
      systems.ceilingFeeders=snap.ceilingSupply.fixtures.length;
      for(const f of snap.ceilingSupply.fixtures)mechanisms.push({type:'ceiling-feeder',id:f.id,mount:f.mount||'ceiling',position:[f.x,f.height,f.z],shape:f.shape,rate:f.rate,idle:f.idle,enabled:f.enabled});
    }
    const cargos=(snap.cargos||[]).map(c=>({id:c.id,side:c.side,required:c.required,color:c.color,position:c.p}));
    if(snap.powerNetwork){systems.cables=(snap.powerNetwork.cables||[]).length;systems.reservoirs=(snap.powerNetwork.reservoirs||[]).length;}
    return {pieces,activeGroups,shapes,components,objects,mechanisms,cargos,stored,systems,uniqueIds:ids.size,
      totalMass:Number(totalMass.toFixed(6)),
      notes:'La carga por pieza se expresa como fracción de 0 a 1; no son julios. No se asigna energía ficticia.'};
  }
  const MARKER_ROLES=new Set(['spawn','source','destination','receiver','workzone','note']);
  function validateDesign(design){
    if(design===undefined||design===null)return null;
    if(!design||typeof design!=='object'||Array.isArray(design)||!Array.isArray(design.markers)||design.markers.length>128)fail('El diseño de misión no es válido.');
    const ids=new Set();
    const markers=design.markers.map(marker=>{
      if(!marker||typeof marker!=='object'||!/^m-[A-Za-z0-9_-]{1,40}$/.test(marker.id)||ids.has(marker.id))fail('El marcador no tiene identidad única.');
      ids.add(marker.id);
      if(!MARKER_ROLES.has(marker.role))fail('Tipo de marcador no admitido.');
      if(typeof marker.label!=='string'||!marker.label.trim()||marker.label.length>80)fail('Nombre de marcador inválido.');
      if(!Array.isArray(marker.position)||marker.position.length!==3||!marker.position.every(v=>Number.isFinite(v)&&Math.abs(v)<1000))fail('Coordenadas de marcador inválidas.');
      const clean={id:marker.id,role:marker.role,label:marker.label.trim(),position:marker.position.slice()};
      if(marker.unitId!==undefined&&marker.unitId!==null){
        if(!Number.isSafeInteger(marker.unitId)||marker.unitId<=0)fail('ID de pieza asociada inválido.');
        clean.unitId=marker.unitId;
      }
      return clean;
    });
    if(!['authoring','initial'].includes(design.phase||'authoring'))fail('Estado de diseño no reconocido.');
    return {phase:design.phase||'authoring',markers};
  }
  function withDesign(document,design){
    const checked=parse(JSON.stringify(document));
    const update=pack(checked.name,checked.data,checked.notes,design);
    return update;
  }
  function emptyData(data){
    verifyData(data);
    const value=JSON.parse(JSON.stringify(data)),snap=value.snapshot;
    // Preserve only the native room, player posture, game settings and mood configuration.
    // All owned matter, mechanisms, ongoing work and runtime references are removed.
    const keep=['settings','moodSettings','position','yaw','pitch','alphaSettings','environment'];
    const blank={};
    for(const key of keep)if(own(snap,key))blank[key]=snap[key];
    blank.groups=[];blank.cargos=[];
    value.snapshot=blank;
    verifyData(value);
    return value;
  }

  function pack(name,data,notes='',design=null){
    verifyData(data);
    const safeName=String(name||'Nueva escena').trim().slice(0,90)||'Nueva escena';
    const safeNotes=String(notes).slice(0,2000);
    const snapshot=JSON.parse(JSON.stringify(data));
    const metadata=validateDesign(design);
    if(metadata){const ids=new Set((snapshot.snapshot.groups||[]).flatMap(g=>(g.parts||[]).map(p=>p.id)));
      for(const marker of metadata.markers)if(marker.unitId!==undefined&&!ids.has(marker.unitId))fail('La marca '+marker.id+' referencia una pieza inexistente.');}
    const doc={format:FORMAT,version:VERSION,name:safeName,notes:safeNotes,
      code:codeFor(metadata?{data:snapshot,design:metadata}:snapshot),inventory:inventory(snapshot),data:snapshot};
    if(metadata)doc.design=metadata;
    const text=JSON.stringify(doc);
    if(text.length>MAX_BYTES)fail('La escena excede el límite de 8 MB.');
    return doc;
  }
  function parse(input){
    if(typeof input!=='string'||input.length>MAX_BYTES)fail('Archivo vacío o demasiado grande.');
    let doc;try{doc=JSON.parse(input);}catch{fail('El archivo no es JSON válido.');}
    if(!doc||doc.format!==FORMAT||doc.version!==VERSION)fail('Formato o versión de escena incompatibles.');
    if(typeof doc.name!=='string'||typeof doc.code!=='string')fail('Faltan datos de la escena.');
    verifyData(doc.data);
    const design=validateDesign(doc.design);
    if(codeFor(design?{data:doc.data,design}:doc.data)!==doc.code)fail('El código no coincide: el archivo puede estar modificado o dañado.');
    // Never trust the inventory supplied by a file; regenerate it.
    return pack(doc.name,doc.data,doc.notes||'',design);
  }
  function list(storage){
    let value;try{value=JSON.parse(storage.getItem(LIBRARY)||'[]');}catch{value=[];}
    if(!Array.isArray(value))return [];
    return value.filter(item=>item&&typeof item.code==='string'&&/^QBSC1-[0-9A-F]{16}$/.test(item.code)&&typeof item.name==='string')
      .slice(0,24).map(item=>({code:item.code,name:item.name,updatedAt:Number(item.updatedAt)||0}));
  }
  function save(storage,doc){
    const verified=parse(JSON.stringify(doc)),serialized=JSON.stringify(verified),code=verified.code;
    const items=list(storage).filter(item=>item.code!==code);
    // Store one complete copy per version; the active key is just its pointer.
    storage.setItem(PREFIX+code,serialized);
    items.unshift({code,name:verified.name,updatedAt:Date.now()});
    storage.setItem(LIBRARY,JSON.stringify(items.slice(0,24)));
    storage.setItem(KEY,code);
    return verified;
  }
  function select(storage,code){
    if(typeof code!=='string'||!/^QBSC1-[0-9A-F]{16}$/.test(code))fail('Identificador de escena inválido.');
    const raw=storage.getItem(PREFIX+code);
    if(!raw)fail('No existe esa escena guardada en este navegador.');
    const doc=parse(raw);if(doc.code!==code)fail('Identidad de escena incoherente.');
    storage.setItem(KEY,code);return doc;
  }
  function read(storage){
    const raw=storage.getItem(KEY);
    if(!raw)return null;
    // Backward-compatible with the first single-scene layout.
    if(raw[0]==='{')return parse(raw);
    if(!/^QBSC1-[0-9A-F]{16}$/.test(raw))fail('Selector de escena dañado.');
    const doc=storage.getItem(PREFIX+raw);
    if(!doc)fail('No existe la versión de escena indicada.');
    return parse(doc);
  }
  function explain(doc){
    const inv=doc.inventory;
    return ['Q-bits | Escena: '+doc.name,'Código: '+doc.code,
      'Piezas: '+inv.pieces+' | Grupos activos: '+inv.activeGroups,
      'Formas: '+Object.entries(inv.shapes).map(([k,v])=>k+' '+v).join(', '),
      'Sistemas: '+Object.entries(inv.systems).map(([k,v])=>k+' '+v).join(', '),
      'Masa total nominal: '+inv.totalMass,
      'Piezas en reservas: '+Object.entries(inv.stored).map(([k,v])=>k+'='+v).join(', '),
      'Cargas independientes: '+inv.cargos.map(o=>'#'+o.id+' lado='+o.side+' cuota='+o.required+' color='+o.color).join('; '),
      'Grupos: '+inv.objects.map(o=>'grupo '+o.rootId+' @ '+(o.position||[]).join(',')+' · '+o.parts.map(p=>p.shape+'#'+p.id+'('+p.weight+' masa; '+(p.energyFraction??'—')+' carga)').join('+')).join('; '),
      'Mecanismos: '+inv.mechanisms.map(m=>Object.entries(m).map(([k,v])=>k+'='+v).join(',')).join('; '),
      'Componentes configurados: '+inv.components.map(c=>c.id+':'+c.features.join('+')).join('; '),
      'Marcadores: '+(doc.design?.markers||[]).map(m=>m.id+' ['+m.role+'] '+m.label+' @ '+m.position.join(',')+(m.unitId?' · pieza '+m.unitId:'')).join('; '),
      'Notas: '+doc.notes,
      'Para reconstruir la escena exactamente, adjunta el archivo .qbits-scene.json; el código identifica y comprueba el archivo, pero no reemplaza sus datos.'].join('\n');
  }
  return Object.freeze({FORMAT,VERSION,KEY,LIBRARY,MAX_BYTES,pack,parse,save,read,list,select,inventory,codeFor,explain,validateDesign,withDesign,emptyData});
});
