/* A guide is made of three-cell sections. Its open face is +Z and travel is along +X. */
(function(root){
 'use strict';
 const section=3, offset=.99;
 const finish={shell:[.48,.56,.60,1],edge:[.73,.81,.82,1],channel:[.12,.18,.20,1],shoe:[.17,.24,.26,1],plate:[.66,.73,.74,1],teal:[.12,.76,.71,1],amber:[1,.59,.17,1]};
 function box(x,y,z,w,h,d,material){return {p:[x,y,z],size:[w,h,d],color:finish[material]};}
 const guide=[
  box(0,0,-.405,1,1,.19,'shell'),
  ...[-1,1].flatMap(s=>[
   box(0,s*.42,.045,1,.16,.71,'shell'),
   box(0,s*.31,.385,1,.16,.13,'edge')
  ])
 ];
 const carriage=[
  box(0,0,-.86,.75,.54,.28,'shoe'), box(0,0,-.61,.49,.31,.39,'edge'),
  box(0,0,.02,.92,.90,.84,'plate'), box(0,0,.465,.80,.78,.07,'shoe'),
  box(0,-.28,.505,.62,.085,.015,'teal'),
  ...[-1,1].flatMap(x=>[-1,1].map(y=>box(x*.295,y*.26,.51,.063,.063,.022,'edge')))
 ];
 const actions={hold:'Detenerse en B',back:'Regresar a A',lighter:'Esperar que baje el peso',empty:'Esperar la bandeja vacía',piece:'Esperar que retiren las piezas elegidas',signal:'Esperar señal de un sensor',robot:'Esperar que un brazo complete un ciclo'};
 const defaults=()=>({kind:'car',speed:12,capacity:16,loop:false,action:'hold',watch:null,track:null,travel:0,phase:'idle',arrival:0,cycle:null,settled:0});
 function validRecipe(value){return value==='guide'||value==='car';}
 function copy(state){return {...state,...(state.pieces?{pieces:[...state.pieces]}:{})};}
 function valid(state){
  if(!state||typeof state!=='object')return false;
  if(state.kind==='guide')return (state.fixed===undefined||typeof state.fixed==='boolean')&&(state.cell===undefined||Number.isSafeInteger(state.cell)&&state.cell>=0&&state.cell<2000);
  const id=n=>n===null||Number.isSafeInteger(n)&&n>0;
  return (state.pieces===undefined||Array.isArray(state.pieces)&&state.pieces.length<=2000&&state.pieces.every(n=>Number.isSafeInteger(n)&&n!==0)&&new Set(state.pieces).size===state.pieces.length)&&state.kind==='car'&&Number.isInteger(state.speed)&&state.speed>=1&&state.speed<=60&&Number.isInteger(state.capacity)&&state.capacity>=1&&state.capacity<=64&&typeof state.loop==='boolean'&&Object.hasOwn(actions,state.action)&&id(state.track)&&id(state.watch)&&Number.isFinite(state.travel)&&state.travel>=0&&['idle','out','wait','back'].includes(state.phase)&&Number.isFinite(state.arrival)&&state.arrival>=0&&(state.cycle===null||Number.isSafeInteger(state.cycle)&&state.cycle>=0)&&Number.isFinite(state.settled)&&state.settled>=0;
 }
 function material(kind,cell){return kind==='guide'?{kind:'guide',...(cell===undefined?{}:{cell})}:defaults();}
 function recipe(kind,unit,count=kind==='guide'?section:1){
  return {version:1,type:'rail',name:kind==='guide'?'Riel recto':'Adaptador de riel',groups:[{parts:Array.from({length:count},(_,key)=>({key,shape:'cube',weight:1,p:[(key-(count-1)/2)*unit,unit/2,0],q:[0,0,0,1],rail:kind}))}],joints:[]};
 }
 function geometry(kind,length=1){
  if(kind==='car')return carriage;
  return guide.map(b=>({...b,size:[length,b.size[1],b.size[2]]})).concat([
   box(-length/2+.075,0,-.299,.085,.57,.025,'teal'),box(length/2-.075,0,-.299,.085,.57,.025,'amber'),
   ...Array.from({length:Math.floor((length-1)/section)},(_,i)=>box((i+1)*section-length/2,.435,.458,.038,.12,.018,'channel'))
  ]);
 }
 function condition(state,load,signal,cycles){
  switch(state.action){
   case 'back':return true;
   case 'lighter':return load.weight<state.arrival-.001;
   case 'empty':return load.count===0;
   case 'piece':return !!state.pieces?.length&&state.pieces.every(id=>!load.ids.has(id));
   case 'signal':return signal===true;
   case 'robot':return Number.isInteger(state.cycle)&&Number.isInteger(cycles)&&cycles>state.cycle;
   default:return false;
  }
 }
 root.QBitsLinearRail={section,offset,guide,carriage,actions,defaults,material,valid,validRecipe,copy,recipe,geometry,condition};
})(typeof window==='object'?window:globalThis);
