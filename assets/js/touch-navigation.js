// Each gesture keeps the pointer that started it, including its supporting finger.
(function(root){
 'use strict';
 function create(doc,canvas,controls){
  const node=id=>doc.getElementById('touch-'+id);
  const pad=node('navigation'),stick=node('stick'),knob=stick.querySelector('i');
  const sprint=node('sprint'),config=node('config'),settings=node('settings');
  const cubes=node('cubes'),indicator=node('hold');
  const sensitivity=node('sensitivity'),size=node('size'),hand=node('hand');
  const notices=[node('farm'),node('mission')];
  function expandNotice(active){for(const button of notices)button.setAttribute('aria-expanded',String(button===active));}
  for(const button of notices)button.addEventListener('click',()=>expandNotice(button.getAttribute('aria-expanded')==='true'?null:button));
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
  let shown=false,travel=null,view=null,tap=null,cubeState,handlesCanvasTouch=false,side=0,forward=0,fast=false;
  const tapSlop=10,holdDelay=480; // Movement tolerance in CSS pixels, hold time in ms.
  indicator.style.setProperty('--hold-time',holdDelay+'ms');
  doc.body.dataset.touchInput=String(touch);
  function apply(save=false){
   lookScale=Number(sensitivity.value);
   pad.style.setProperty('--stick',size.value+'px');
   doc.body.style.setProperty('--touch-space',size.value+'px');
   node('sensitivity-value').textContent=lookScale+'%';pad.dataset.hand=hand.value;
   if(save)try{root.localStorage.setItem(preferenceKey,JSON.stringify({sensitivity:lookScale,size:size.value,hand:hand.value}));}catch{}
  }
  function setFast(value){fast=value;sprint.setAttribute('aria-pressed',String(fast));}
  function release(el,id){if(id!=null&&el.hasPointerCapture?.(id))el.releasePointerCapture(id);}
  function clearHold(){
   root.clearTimeout(tap.timer);tap.target=null;indicator.hidden=true;
  }
  function finishHold(){
   if(!tap?.valid||tap.held)return;
   const target=tap.target;
   tap.held=true;clearHold();
   if(target&&controls.visible()&&controls.canAct()){
    const hit=controls.holdTarget();
    if(hit?.part===target.part&&hit.g===target.g)controls.hold(hit,tap.press);
   }
  }
  function startHold(e){
   tap.target=controls.holdTarget();tap.press=e;
   if(tap.target){
    indicator.style.left=e.clientX+'px';indicator.style.top=e.clientY+'px';indicator.hidden=false;
   }
   tap.timer=root.setTimeout(finishHold,holdDelay);
  }
  function invalidateTap(){
   if(tap){tap.valid=false;clearHold();}
  }
  function restTap(){const id=tap?.id;invalidateTap();tap=null;release(canvas,id);}
  function restStick(){const id=travel?.id;if(tap&&tap.anchor===id)restTap();travel=null;side=forward=0;knob.style.transform='';release(stick,id);}
  function restView(){const id=view?.id;if(tap&&tap.anchor===id)restTap();view=null;release(canvas,id);}
  function closeSettings(){settings.hidden=true;config.setAttribute('aria-expanded','false');}
  function reset(){restTap();restStick();restView();setFast(false);closeSettings();expandNotice(null);}
  function sync(){
   const visible=touch&&controls.visible();
   if(visible){
    if(tap?.target&&controls.holdTarget()?.part!==tap.target.part){tap.held=true;clearHold();}
    const state=controls.cubesState();
    if(state!==cubeState){cubeState=state;cubes.hidden=state===null;cubes.setAttribute('aria-pressed',String(state===true));}
   }
   if(visible===shown)return;
   shown=visible;pad.hidden=!visible;doc.body.dataset.touchNav=String(visible);
   if(!visible)reset();
  }
  function setTouch(value){if(touch!==value){touch=value;doc.body.dataset.touchInput=String(value);controls.inputChanged();sync();}}
  coarse.addEventListener?.('change',e=>setTouch(e.matches));
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function moveStick(e){
   const dx=e.clientX-travel.x,dy=e.clientY-travel.y;
   const radius=travel.radius,divisor=Math.max(radius,Math.hypot(dx,dy));
   side=dx/divisor;forward=-dy/divisor;
   knob.style.transform='translate('+Math.round(side*radius)+'px,'+Math.round(-forward*radius)+'px)';
  }
  stick.addEventListener('pointerdown',e=>{
   if(travel||tap||!shown||!settings.hidden)return;
   const rect=stick.getBoundingClientRect();
   travel={id:e.pointerId,x:rect.left+rect.width/2,y:rect.top+rect.height/2,radius:Math.max(1,rect.width*.37)};
   stick.setPointerCapture(e.pointerId);moveStick(e);controls.start();e.preventDefault();
  });
  stick.addEventListener('pointermove',e=>{if(travel?.id===e.pointerId){moveStick(e);e.preventDefault();}});
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
   stick.addEventListener(type,e=>{if(travel?.id===e.pointerId)restStick();});
   canvas.addEventListener(type,e=>{
    if(tap?.id===e.pointerId){
     try{
      if(type==='pointerup'&&tap.valid&&!tap.held&&withinTap(e,tap.startX,tap.startY)&&controls.visible()&&controls.canAct()){
       aimAt(e);
       if(e.timeStamp-tap.press.timeStamp>=holdDelay)finishHold();else controls.use(e);
      }
     }finally{restTap();}
    }else if(view?.id===e.pointerId)restView();
   });
  }
  function withinTap(e,x,y){return Math.hypot(e.clientX-x,e.clientY-y)<=tapSlop;}
  function aimAt(e){tap.x=e.clientX-tap.left;tap.y=e.clientY-tap.top;}
  canvas.addEventListener('pointerdown',e=>{
   if(e.pointerType==='touch')setTouch(true);else if(e.pointerType==='mouse')setTouch(false);
   const active=controls.visible()&&settings.hidden;
   handlesCanvasTouch=e.pointerType==='touch'&&active;
   if(!active)return;
   if(e.pointerType==='touch'){
    e.preventDefault();
    if(tap){invalidateTap();return;}
    if(view&&travel)return;
    if((view||travel)&&controls.canAct()){
     const rect=canvas.getBoundingClientRect(),anchor=view||travel;
     tap={id:e.pointerId,anchor:anchor.id,anchorX:anchor.x,anchorY:anchor.y,
      startX:e.clientX,startY:e.clientY,left:rect.left,top:rect.top,valid:true};
     aimAt(e);canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
     startHold(e);return;
    }
   }else if(!controls.dragMouse()||e.button!==0||doc.pointerLockElement===canvas)return;
   if(view)return;
   view={id:e.pointerId,x:e.clientX,y:e.clientY};
   canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});e.preventDefault();
  });
  canvas.addEventListener('pointermove',e=>{
   if(tap?.id===e.pointerId){
    e.preventDefault();
    if(!tap.valid)return;
    if(withinTap(e,tap.startX,tap.startY)){aimAt(e);return;}
    if(tap.anchor!==travel?.id){invalidateTap();return;}
    // With a thumb on the stick the same finger can swipe to look instead.
    view={id:tap.id,x:tap.startX,y:tap.startY};invalidateTap();tap=null;
   }
   if(view?.id!==e.pointerId)return;
   if(!controls.visible()){restView();return;}
   if(tap?.valid&&tap.anchor===view.id){
    if(withinTap(e,tap.anchorX,tap.anchorY)){e.preventDefault();return;}
    invalidateTap();
   }
   const dx=e.clientX-view.x,dy=e.clientY-view.y;
   view.x=e.clientX;view.y=e.clientY;
   // A full-width swipe spans a similar angle on phones with different resolutions.
   const unit=(touch?2.8/clamp(canvas.clientWidth,280,900):.003)*(touch?lookScale/100:1);
   if(dx||dy)controls.look(dx*unit,dy*unit);
   e.preventDefault();
  });
  cubes.addEventListener('click',()=>{if(shown&&settings.hidden){restTap();controls.toggleCubes();sync();}});
  node('context').addEventListener('click',event=>{if(shown&&settings.hidden)controls.context?.(event);});
  sprint.addEventListener('click',()=>{if(shown)setFast(!fast);});
  config.addEventListener('click',()=>{
   if(!settings.hidden){closeSettings();return;}
   reset();settings.hidden=false;config.setAttribute('aria-expanded','true');
  });
  node('close').addEventListener('click',()=>{closeSettings();config.focus({preventScroll:true});});
  for(const input of [sensitivity,size,hand])input.addEventListener('change',()=>{restStick();apply(true);});
  sensitivity.addEventListener('input',()=>apply());
  root.addEventListener('orientationchange',reset);
  apply();closeSettings();pad.hidden=true;
  return {sync,reset,get touch(){return touch;},get handlesCanvasTouch(){return handlesCanvasTouch;},get aim(){return tap?.valid?tap:null;},get x(){return side;},get y(){return forward;},get sprint(){return fast;}};
 }
 root.QBitsTouchNavigation={create};
})(window);
