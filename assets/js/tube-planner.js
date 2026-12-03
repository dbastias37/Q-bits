(function(root){
  'use strict';
  const pieces=['straight','left','right','exit'];
  const wallNames={north:'Norte',south:'Sur',east:'Este',west:'Oeste'};
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));

  function open(doc,options){
    const model=root.QBitsTubes,{room,occupied,available}=options;
    const el=id=>doc.getElementById('tube-'+id);
    const dialog=el('planner'),viewport=el('viewport'),confirm=el('place'),wallSelect=el('exit-wall');
    const listeners=[],eye=options.eye.slice(),view={eye,yaw:options.yaw,pitch:0};
    let entry=null,steps=[],redo=[],cells=[],piece='straight',ports=[],exitWall='',aim=null;
    let draft=null,issue='',closed=false,pointer=null,orbit=0;
    function listen(node,type,fn){node.addEventListener(type,fn);listeners.push([node,type,fn]);}

    // Pick the wall intersected by the 3D pointer ray. Mouths snap to the
    // fixed mounting height and the same metre slots used by installed lines.
    function pick(nx=0,ny=0){
      const {yaw,pitch}=view,aspect=viewport.clientWidth/Math.max(1,viewport.clientHeight);
      const right=nx*aspect/options.focal,up=ny/options.focal;
      const forward=Math.cos(pitch)-up*Math.sin(pitch);
      const x=-Math.sin(yaw)*forward+Math.cos(yaw)*right,z=-Math.cos(yaw)*forward-Math.sin(yaw)*right;
      const tx=Math.abs(x)<1e-8?Infinity:((x>0?1:-1)*room.width/2-eye[0])/x;
      const tz=Math.abs(z)<1e-8?Infinity:((z>0?1:-1)*room.length/2-eye[2])/z;
      const t=Math.min(tx,tz),wall=tx<tz?(x>0?'east':'west'):(z>0?'south':'north');
      return model.portAt(wall,{x:clamp(Math.floor(eye[0]+x*t+room.width/2),0,room.width-1),
        z:clamp(Math.floor(eye[2]+z*t+room.length/2),0,room.length-1)});
    }
    function aimAt(x,y,z){
      const dx=x-eye[0],dz=z-eye[2];
      view.yaw=Math.atan2(-dx,-dz);
      view.pitch=Math.atan2(y-eye[1],Math.hypot(dx,dz))-.10;
    }
    function restoreEntryView(){
      eye.splice(0,3,...options.eye);view.yaw=options.yaw;view.pitch=0;
      orbit=0;aim=pick();
      const m=model.mouth(room,aim);aimAt(m.x,m.y,m.z);
    }
    function follow(){
      const tail=cells.at(-1),x=tail.x+.5-room.width/2,z=tail.z+.5-room.length/2;
      const n=model.mouth(room,entry).n;
      // Keep the inspection camera inside even at a corner or the far wall.
      const along=3.3*Math.cos(orbit)-1.65*Math.sin(orbit),across=1.65*Math.cos(orbit)+3.3*Math.sin(orbit);
      eye[0]=clamp(x+along*n[0]+across*n[2],-room.width/2+.35,room.width/2-.35);
      eye[2]=clamp(z+along*n[2]-across*n[0],-room.length/2+.35,room.length/2-.35);
      eye[1]=Math.min(3.5,room.height-.3);aimAt(x,model.depth,z);
    }
    function refresh(){
      cells=entry?model.trace(room,entry,steps,occupied):[];
      const port=entry||aim;
      let visible=entry?cells:[model.start(room,aim)],exit=null;
      ports=model.exits(room,cells);
      if(!ports.includes(exitWall))exitWall=ports.find(w=>!options.portIssue(model.portAt(w,cells.at(-1))))||ports[0]||'';
      if(!ports.length&&piece==='exit')piece='straight';
      issue='';
      if(!entry)issue=occupied.has(model.key(visible[0].x,visible[0].z))?'Ya hay una tubería en esa casilla.':options.portIssue(port);
      else if(piece==='exit'){
        exit=exitWall;issue=options.portIssue(model.portAt(exit,cells.at(-1)));
      }else{
        const next=model.advance(cells.at(-1),piece);
        visible=[...cells,next];
        if(visible.length>available)issue='Faltan módulos. Deshaz un tramo o termina en una pared.';
        else if(next.x<0||next.z<0||next.x>=room.width||next.z>=room.length)issue='Llegaste a la pared. Elige Salida o gira.';
        else if(occupied.has(model.key(next.x,next.z))||cells.some(c=>c.x===next.x&&c.z===next.z))issue='Otra sección de tubería ocupa ese espacio.';
      }
      draft={port,cells:visible,fixed:cells.length,exit,issue};
      el('pieces').hidden=!entry;el('exit').disabled=!ports.length;
      for(const id of pieces)el(id).setAttribute('aria-pressed',String(!!entry&&piece===id));
      el('walls').hidden=piece!=='exit'||ports.length<2;
      if(wallSelect.dataset.walls!==ports.join(',')){
        wallSelect.replaceChildren();
        for(const w of ports){const opt=doc.createElement('option');opt.value=w;opt.textContent=wallNames[w];wallSelect.append(opt);}
        wallSelect.dataset.walls=ports.join(',');
      }
      wallSelect.value=exitWall;
      el('undo').disabled=!entry;el('redo').disabled=!redo.length;
      el('cost').textContent=cells.length+' / '+available+' módulos';
      el('message').textContent=issue||(!entry?'Apunta a una pared. Arrastra la vista para mirar alrededor.':
        piece==='exit'?'Confirma la boca de salida para instalar el recorrido.':
        ports.length?'Puedes montar la salida en esta pared o seguir construyendo.':'Elige una pieza y haz clic en la sala para colocarla.');
      confirm.textContent=!entry?'Colocar entrada':piece==='exit'?'Instalar salida':'Colocar tramo';
      confirm.disabled=!!issue;options.changed();
    }
    function choose(id){if(entry&&(id!=='exit'||ports.length)){piece=id;refresh();}}
    function place(){
      if(issue||closed)return;
      if(!entry){entry={...aim};steps=[];redo=[];piece='straight';}
      else if(piece==='exit'){
        const result=options.install(entry,steps,exitWall);
        if(result.ok)close();else el('message').textContent=result.error;
        return;
      }else{steps.push(piece);redo=[];}
      cells=model.trace(room,entry,steps,occupied);follow();refresh();
    }
    function undo(){
      if(!entry)return;
      if(steps.length){redo.push(steps.pop());cells=model.trace(room,entry,steps,occupied);follow();}
      else{entry=null;redo=[];restoreEntryView();}
      piece='straight';refresh();
    }
    function repeat(){
      if(!redo.length)return;
      steps.push(redo.pop());cells=model.trace(room,entry,steps,occupied);follow();refresh();
    }
    function point(e){
      if(entry)return;
      const r=viewport.getBoundingClientRect(),p=pick(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height);
      if(aim.wall!==p.wall||aim.slot!==p.slot){aim=p;refresh();}
    }
    function close(){
      if(closed)return;closed=true;
      for(const [node,type,fn] of listeners)node.removeEventListener(type,fn);
      if(dialog.open)dialog.close();
      dialog.hidden=true;delete doc.body.dataset.tubeConstruction;options.close();
    }
    listen(viewport,'pointerdown',e=>{
      if(e.button!==0||pointer)return;
      pointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:view.yaw,orbit,drag:false};
      viewport.setPointerCapture?.(e.pointerId);
    });
    listen(viewport,'pointermove',e=>{
      if(!pointer){if(e.pointerType!=='touch')point(e);return;}
      if(e.pointerId!==pointer.id)return;
      const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;
      if(Math.hypot(dx,dy)>6)pointer.drag=true;
      if(!pointer.drag)return;
      if(entry){orbit=pointer.orbit-dx*.008;follow();options.changed();return;}
      view.yaw=pointer.yaw-dx*.006;aim=pick();
      const m=model.mouth(room,aim);view.pitch=Math.atan2(m.y-eye[1],Math.hypot(m.x-eye[0],m.z-eye[2]))-.10;
      refresh();
    });
    listen(viewport,'pointercancel',()=>{pointer=null;});
    listen(viewport,'pointerup',e=>{
      if(!pointer||e.pointerId!==pointer.id)return;
      const drag=pointer.drag;pointer=null;if(drag)return;
      const previous=aim;point(e);
      if(e.pointerType!=='touch'||entry||aim===previous)place();
    });
    for(const id of pieces)listen(el(id),'click',()=>choose(id));
    listen(wallSelect,'change',()=>{exitWall=wallSelect.value;refresh();});
    listen(confirm,'click',place);listen(el('undo'),'click',undo);listen(el('redo'),'click',repeat);
    listen(el('cancel'),'click',close);listen(dialog,'cancel',e=>{e.preventDefault();close();});
    listen(dialog,'keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();close();return;}
      if(e.target===wallSelect||e.altKey||e.ctrlKey||e.metaKey)return;
      const turn={ArrowLeft:'left',ArrowUp:'straight',ArrowRight:'right',ArrowDown:'exit'}[e.key];
      if(turn){
        e.preventDefault();
        if(entry)choose(turn);
        else{view.yaw+=e.key==='ArrowLeft'?.08:e.key==='ArrowRight'?-.08:0;aim=pick();refresh();}
      }else if(e.key==='Backspace'){e.preventDefault();if(!e.repeat)undo();}
      else if(e.key==='Enter'&&e.target===viewport){e.preventDefault();if(!e.repeat)place();}
    });
    doc.body.dataset.tubeConstruction='true';dialog.hidden=false;dialog.showModal?.();
    restoreEntryView();refresh();viewport.focus();
    return {close,view,get draft(){return draft;}};
  }
  root.QBitsTubePlanner={open};
})(typeof globalThis!=='undefined'?globalThis:this);
