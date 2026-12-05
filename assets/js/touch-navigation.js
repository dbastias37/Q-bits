// Pointer IDs let walking and looking continue independently on the same screen.
(function(root){
 'use strict';
 function create(doc,canvas,controls){
  const node=id=>doc.getElementById('touch-'+id);
  const pad=node('navigation'),stick=node('stick'),knob=stick.querySelector('i');
  const sprint=node('sprint'),config=node('config'),settings=node('settings');
  const sensitivity=node('sensitivity'),size=node('size'),hand=node('hand');
  const coarse=root.matchMedia('(pointer: coarse)');
  const preferenceKey='qbits.touch-navigation.v1';
  let preferences={};
  try{preferences=JSON.parse(root.localStorage.getItem(preferenceKey))||{};}catch{}
  let lookScale=Number(preferences.sensitivity);
  if(!Number.isFinite(lookScale)||lookScale<50||lookScale>200)lookScale=100;
  sensitivity.value=String(lookScale);
  size.value=['64','80','96'].includes(preferences.size)?preferences.size:'64';
  hand.value=preferences.hand==='right'?'right':'left';
  let touch=coarse.matches||(!root.matchMedia('(hover: hover)').matches&&root.navigator.maxTouchPoints>0);
  let shown=false,travel=null,view=null,side=0,forward=0,fast=false;
  function apply(save=false){
   lookScale=Number(sensitivity.value);
   pad.style.setProperty('--stick',size.value+'px');
   doc.body.style.setProperty('--touch-space',size.value+'px');
   node('sensitivity-value').textContent=lookScale+'%';pad.dataset.hand=hand.value;
   if(save)try{root.localStorage.setItem(preferenceKey,JSON.stringify({sensitivity:lookScale,size:size.value,hand:hand.value}));}catch{}
  }
  function setFast(value){fast=value;sprint.setAttribute('aria-pressed',String(fast));}
  function release(el,id){if(id!=null&&el.hasPointerCapture?.(id))el.releasePointerCapture(id);}
  function restStick(){const id=travel?.id;travel=null;side=forward=0;knob.style.transform='';release(stick,id);}
  function restView(){const id=view?.id;view=null;release(canvas,id);}
  function closeSettings(){settings.hidden=true;config.setAttribute('aria-expanded','false');}
  function reset(){restStick();restView();setFast(false);closeSettings();}
  function sync(){
   const visible=touch&&controls.visible();
   if(visible===shown)return;
   shown=visible;pad.hidden=!visible;doc.body.dataset.touchNav=String(visible);
   if(!visible)reset();
  }
  function setTouch(value){if(touch!==value){touch=value;sync();}}
  coarse.addEventListener?.('change',e=>setTouch(e.matches));
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function moveStick(e){
   const dx=e.clientX-travel.x,dy=e.clientY-travel.y;
   const radius=travel.radius,divisor=Math.max(radius,Math.hypot(dx,dy));
   side=dx/divisor;forward=-dy/divisor;
   knob.style.transform='translate('+Math.round(side*radius)+'px,'+Math.round(-forward*radius)+'px)';
  }
  stick.addEventListener('pointerdown',e=>{
   if(travel||!shown||!settings.hidden)return;
   const rect=stick.getBoundingClientRect();
   travel={id:e.pointerId,x:rect.left+rect.width/2,y:rect.top+rect.height/2,radius:Math.max(1,rect.width*.37)};
   stick.setPointerCapture(e.pointerId);moveStick(e);controls.start();e.preventDefault();
  });
  stick.addEventListener('pointermove',e=>{if(travel?.id===e.pointerId){moveStick(e);e.preventDefault();}});
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
   stick.addEventListener(type,e=>{if(travel?.id===e.pointerId)restStick();});
   canvas.addEventListener(type,e=>{if(view?.id===e.pointerId)restView();});
  }
  canvas.addEventListener('pointerdown',e=>{
   if(e.pointerType==='touch')setTouch(true);else if(e.pointerType==='mouse')setTouch(false);
   if(view||!controls.visible()||!settings.hidden||(!touch&&(!controls.dragMouse()||e.button!==0)))return;
   if(e.pointerType==='mouse'&&doc.pointerLockElement===canvas)return;
   view={id:e.pointerId,x:e.clientX,y:e.clientY};
   canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});e.preventDefault();
  });
  canvas.addEventListener('pointermove',e=>{
   if(view?.id!==e.pointerId)return;
   if(!controls.visible()){restView();return;}
   const dx=e.clientX-view.x,dy=e.clientY-view.y;
   view.x=e.clientX;view.y=e.clientY;
   // A full-width swipe spans a similar angle on phones with different resolutions.
   const unit=(touch?2.8/clamp(canvas.clientWidth,280,900):.003)*(touch?lookScale/100:1);
   if(dx||dy)controls.look(dx*unit,dy*unit);
   e.preventDefault();
  });
  node('context').addEventListener('click',event=>{if(shown&&settings.hidden)controls.context?.(event);});
  sprint.addEventListener('click',()=>{if(shown)setFast(!fast);});
  config.addEventListener('click',()=>{
   if(!settings.hidden){closeSettings();return;}
   restStick();restView();setFast(false);settings.hidden=false;config.setAttribute('aria-expanded','true');
  });
  node('close').addEventListener('click',()=>{closeSettings();config.focus({preventScroll:true});});
  for(const input of [sensitivity,size,hand])input.addEventListener('change',()=>{restStick();apply(true);});
  sensitivity.addEventListener('input',()=>apply());
  root.addEventListener('orientationchange',reset);
  apply();closeSettings();pad.hidden=true;
  return {sync,reset,get touch(){return touch;},get x(){return side;},get y(){return forward;},get sprint(){return fast;}};
 }
 root.QBitsTouchNavigation={create};
})(window);
