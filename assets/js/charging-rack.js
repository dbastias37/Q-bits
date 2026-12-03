/* Dimensions in metres. The battery mouths face local +Z. */
(function(root,factory){
 'use strict';
 if(typeof module==='object'&&module.exports)module.exports=factory(require('./furniture-models.js'));
 else root.QBitsChargingRack=factory(root.QBitsFurniture);
})(globalThis,function(furniture){
 'use strict';
 const bays=4,half=[.18,.48,.23],front=.224,mouthX=-.035;
 const height=i=>.236+i*.184;
 const upgrades=[null,{copper:4},{copper:8,silver:2}];
 function geometry(){
  const m=furniture.panelMesh();
  function box(mat,x,y,z,w,h,d){
   const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
   const v=[[a,c,f],[b,c,f],[b,e,f],[a,e,f],[a,c,g],[b,c,g],[b,e,g],[a,e,g]];
   for(const face of [[4,5,6,7],[1,0,3,2],[0,4,7,3],[5,1,2,6],[3,7,6,2],[0,1,5,4]])m.quad(mat,...face.map(i=>v[i]));
  }
  for(const y of [.035,.925])box('charcoal',0,y,0,.36,.066,.46);
  for(const y of [.066,.891])box('silver',0,y,0,.347,.008,.45);
  box('charcoal',0,.48,-.2,.33,.84,.053);
  for(const x of [-.156,.156]){
   box('alloy',x,.48,0,.026,.84,.432);
   for(const z of [-.214,.214])box('silver',x,.48,z,.036,.853,.023);
   for(const y of [.09,.867])m.screw(x,y,.229,.007);
  }
  for(let i=0;i<bays;i++){
   const y=height(i);
   box('alloy',0,y-.062,0,.285,.017,.419);
   for(const x of [mouthX-.057,mouthX+.057])box('silver',x,y-.046,.009,.009,.014,.411);
   box('charcoal',.092,y,.026,.077,.13,.377);
   m.bezel(.095,y,.068,.119,.005,.225,.006);
   for(let j=0;j<4;j++)m.plate('alloy',.095,y-.029+j*.013,.045,.003,.226,.001);
   box('charcoal',0,y+.069,.193,.282,.032,.053);
   m.bezel(mouthX,y+.068,.163,.024,.004,.224,.003);
   for(const x of [-.123,.121])m.screw(x,y+.067,.224,.004);
  }
  m.bezel(0,.115,.268,.054,.007,.224,.005);
  for(let i=0;i<12;i++)m.plate('alloy',-.105+i*.019,.115,.005,.022,.223,.001);
  // Recessed keyed socket with a raised metal surround on the rear service panel.
  box('alloy',0,.28,-.224,.121,.113,.012);
  box('shadow',0,.28,-.231,.089,.078,.008);
  for(const x of [-.021,.021])box('silver',x,.28,-.237,.011,.039,.008);
  for(const y of [.58,.60,.62,.64,.66])box('shadow',0,y,-.228,.22,.008,.006);
  return m.finish();
 }
 function display(value){
  const m=furniture.panelMesh(),digits=String(value);
  const masks=[63,6,91,79,102,109,125,7,127,111];
  const lines=[[0,.009],[.005,.0045],[.005,-.0045],[0,-.009],[-.005,-.0045],[-.005,.0045],[0,0]];
  [...digits].forEach((digit,i)=>lines.forEach(([x,y],s)=>{
   if(masks[+digit]&(1<<s)){const h=[0,3,6].includes(s);m.plate('silver',x+i*.016,y,h?.009:.0019,h?.0019:.008,0,.0006);}
  }));
  const x=digits.length*.016+.002;
  m.plate('silver',x-.002,.005,.0025,.003,0);m.plate('silver',x+.004,-.005,.0025,.003,0);
  for(let j=0;j<5;j++)m.plate('silver',x-.003+j*.0016,-.006+j*.003,.002,.003,0);
  return m.finish().silver;
 }
 return Object.freeze({bays,half,front,mouthX,height,upgrades,geometry,display});
});
