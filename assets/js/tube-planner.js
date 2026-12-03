(function(root){
  'use strict';
  function open(doc,options){
    const model=root.QBitsTubes,{room,available,occupied}=options;
    const el=id=>doc.getElementById('tube-'+id);
    const dialog=el('planner'),canvas=el('map'),ctx=canvas.getContext('2d');
    const wall=el('wall'),slot=el('slot'),exit=el('exit'),message=el('message');
    const names={north:'Norte',east:'Este',south:'Sur',west:'Oeste'};
    let entry=null,steps=[],redo=[],cells=[],view=null,closed=false;
    const bindings=[];
    function listen(node,type,fn){node.addEventListener(type,fn);bindings.push([node,type,fn]);}
    function note(text){message.textContent=text;}
    function setRange(){
      slot.max=String(['north','south'].includes(wall.value)?room.width:room.length);
      slot.value=String(Math.max(1,Math.min(Number(slot.max),Number(slot.value)||1)));
    }
    function draw(){
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!ctx)return;
      const ratio=Math.min(root.devicePixelRatio||1,2);
      if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}
      ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
      const s=Math.min((w-40)/room.width,(h-38)/room.length);
      view={s,x:(w-s*room.width)/2,y:(h-s*room.length)/2};
      const {x,y}=view;
      ctx.fillStyle='#172b30';ctx.fillRect(x,y,s*room.width,s*room.length);
      ctx.beginPath();ctx.strokeStyle='#354b50';ctx.lineWidth=.7;
      for(let i=0;i<=room.width;i++){ctx.moveTo(x+i*s,y);ctx.lineTo(x+i*s,y+room.length*s);}
      for(let i=0;i<=room.length;i++){ctx.moveTo(x,y+i*s);ctx.lineTo(x+room.width*s,y+i*s);}
      ctx.stroke();ctx.strokeStyle='#8ea6a7';ctx.lineWidth=2;ctx.strokeRect(x,y,s*room.width,s*room.length);
      ctx.fillStyle='#c9dcda';ctx.textAlign='center';ctx.font='bold 11px system-ui';
      ctx.fillText('N',w/2,y-5);ctx.fillText('S',w/2,y+room.length*s+13);
      ctx.fillText('O',x-11,h/2+4);ctx.fillText('E',x+room.width*s+11,h/2+4);
      for(const k of occupied){const [cx,cz]=k.split(',').map(Number);ctx.fillStyle='#64777b';ctx.fillRect(x+cx*s+1,y+cz*s+1,s-2,s-2);}
      for(const m of options.fixtures){
        ctx.fillStyle='#926f5e';ctx.fillRect(x+(m.min.x+room.width/2)*s,y+(m.min.z+room.length/2)*s,(m.max.x-m.min.x)*s,(m.max.z-m.min.z)*s);
      }
      const player=options.player;ctx.fillStyle='#f0eaca';ctx.beginPath();
      ctx.arc(x+(player[0]+room.width/2)*s,y+(player[2]+room.length/2)*s,3,0,Math.PI*2);ctx.fill();
      if(!cells.length)return;
      const center=c=>[x+(c.x+.5)*s,y+(c.z+.5)*s];
      ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=Math.max(2,s*.46);ctx.strokeStyle='#65d8cd';ctx.beginPath();
      cells.forEach((c,i)=>ctx[i?'lineTo':'moveTo'](...center(c)));ctx.stroke();
      ctx.lineWidth=1.2;ctx.strokeStyle='#163d3f';
      for(let i=1;i<cells.length;i++){
        const p=center(cells[i]),d=cells[i].dir,a=[0,1,0,-1][d],b=[-1,0,1,0][d],k=s*.16;
        ctx.beginPath();ctx.moveTo(p[0]-a*k-b*k,p[1]-b*k+a*k);ctx.lineTo(...p);ctx.lineTo(p[0]-a*k+b*k,p[1]-b*k-a*k);ctx.stroke();
      }
      const first=center(cells[0]),last=center(cells[cells.length-1]);
      ctx.fillStyle='#c6fff0';ctx.fillRect(first[0]-s*.27,first[1]-s*.27,s*.54,s*.54);
      ctx.strokeStyle='#ffcb81';ctx.lineWidth=2;ctx.strokeRect(last[0]-s*.42,last[1]-s*.42,s*.84,s*.84);
    }
    function refresh(text=''){
      cells=entry?model.trace(room,entry,steps,occupied):[];
      const exits=model.exits(room,cells),prior=exit.value;
      exit.replaceChildren();
      for(const w of exits){const option=doc.createElement('option');option.value=w;option.textContent=names[w];exit.append(option);}
      if(exits.includes(prior))exit.value=prior;
      el('entry-tools').hidden=!!entry;el('exit-tools').hidden=!exits.length;
      el('finish').disabled=!exits.length;
      for(const turn of ['straight','left','right'])el(turn).disabled=!entry||cells.length>=available||!model.trace(room,entry,[...steps,turn],occupied);
      el('undo').disabled=!entry;el('redo').disabled=!redo.length;
      el('cost').textContent=(cells?.length||0)+' / '+available+' módulos';
      note(text||(entry?(exits.length?'Puedes instalar la salida en esta pared o continuar el trazado.':'Añade un tramo o pulsa una casilla alineada con el extremo.'):'Elige la entrada en un borde de la sala.'));
      draw();
    }
    function begin(port){
      if(!model.trace(room,port,[],occupied)){note('Esta casilla ya contiene una tubería.');return;}
      const issue=options.portIssue(port);if(issue){note(issue);return;}
      entry={...port};steps=[];redo=[];refresh();
    }
    function extend(moves){
      if(!entry||!moves.length)return;
      const next=steps.concat(moves);
      if(next.length+1>available){note('Faltan módulos para ese tramo. Acorta la ruta o compra otro lote.');return;}
      if(!model.trace(room,entry,next,occupied)){note('El tramo cruza otra tubería o sale de la cuadrícula.');return;}
      steps=next;redo=[];refresh();
    }
    function undo(){
      if(steps.length){redo.push(steps.pop());refresh();}
      else if(entry){entry=null;redo=[];refresh();}
    }
    function repeat(){if(redo.length){steps.push(redo.pop());refresh();}}
    function close(){
      if(closed)return;closed=true;observer?.disconnect();
      for(const [node,type,fn] of bindings)node.removeEventListener(type,fn);
      if(dialog.open)dialog.close();dialog.hidden=true;options.close();
    }
    listen(canvas,'pointerdown',e=>{
      if(!view)return;
      const r=canvas.getBoundingClientRect(),gx=(e.clientX-r.left-view.x)/view.s,gz=(e.clientY-r.top-view.y)/view.s;
      const x=Math.floor(gx),z=Math.floor(gz);
      if(!entry){
        const edge=[['north',gz],['south',room.length-gz],['west',gx],['east',room.width-gx]].sort((a,b)=>a[1]-b[1])[0];
        if(edge[1]<-1||edge[1]>1){note('La entrada debe quedar en una pared. Pulsa junto a un borde.');return;}
        begin(model.portAt(edge[0],{x:Math.max(0,Math.min(room.width-1,x)),z:Math.max(0,Math.min(room.length-1,z))}));return;
      }
      const tail=cells[cells.length-1],a=x-tail.x,b=z-tail.z;
      if(a&&b||!a&&!b)return;
      const dir=a>0?1:a<0?3:b>0?2:0,turn=['straight','right',null,'left'][(dir-tail.dir+4)%4];
      if(!turn){note('Usa Deshacer para retroceder.');return;}
      const n=Math.abs(a)+Math.abs(b);if(n<=Math.max(room.width,room.length))extend([turn,...Array(n-1).fill('straight')]);
    });
    listen(wall,'change',setRange);
    listen(el('entry'),'click',()=>begin({wall:wall.value,slot:Number(slot.value)-1}));
    for(const turn of ['straight','left','right'])listen(el(turn),'click',()=>extend([turn]));
    listen(el('undo'),'click',undo);listen(el('redo'),'click',repeat);
    listen(el('finish'),'click',()=>{
      if(!entry||!model.exits(room,cells).includes(exit.value))return;
      const result=options.install(entry,steps,exit.value);
      if(result.ok)close();else note(result.error);
    });
    listen(el('cancel'),'click',close);
    listen(dialog,'cancel',e=>{e.preventDefault();close();});
    listen(dialog,'keydown',e=>{
      e.stopPropagation();
      if(['SELECT','INPUT'].includes(e.target.tagName))return;
      const moves={ArrowUp:'straight',ArrowLeft:'left',ArrowRight:'right'};
      if(moves[e.key]){e.preventDefault();extend([moves[e.key]]);}
      if(e.key==='Backspace'){e.preventDefault();undo();}
    });
    wall.value=options.aim?.wall||'north';slot.value=String((options.aim?.slot??Math.floor(room.width/2))+1);setRange();
    dialog.hidden=false;if(dialog.showModal&&!dialog.open)dialog.showModal();
    const observer=root.ResizeObserver?new root.ResizeObserver(draw):null;observer?.observe(canvas);
    if(options.aim&&!options.portIssue(options.aim)&&model.trace(room,options.aim,[],occupied))begin(options.aim);else refresh();
    el(entry?'straight':'wall').focus();
    return {close};
  }
  root.QBitsTubePlanner={open};
})(typeof globalThis!=='undefined'?globalThis:this);
