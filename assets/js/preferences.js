/* Settings edits are applied as a transaction. */
(function(root){
 'use strict';
 const frameClock=root.QBitsFrameClock||(typeof require==='function'?require('./frame-clock.js'):null);
 const KEY=frameClock.preferencesKey;
 const C=root.QBitsControls||(typeof require==='function'?require('./controls.js'):null),S=root.QBitsSubtitles||(typeof require==='function'?require('./subtitles.js'):null);
 const appearance={bloom:false,bloomStrength:20,outlineColor:'#58abc0',cableColor:'#b56e24',pathColor:'#58abc0',outlineWidth:2.5,pathWidth:2.5,markers:true,markerMotion:true};
 const quality={low:{resolution:65,shadows:'off',lighting:0,anisotropy:1,filter:'linear',sampling:1},balanced:{resolution:100,shadows:'soft',lighting:35,anisotropy:4,filter:'trilinear',sampling:1},high:{resolution:100,shadows:'sharp',lighting:75,anisotropy:8,filter:'trilinear',sampling:1.5}};
 const copy=x=>JSON.parse(JSON.stringify(x));
 function defaults(){return {version:1,...appearance,quality:'balanced',...quality.balanced,textureScale:1,physicsEngine:'cannon',fps:60,cubeEmotions:true,music:true,volume:30,guideVoice:true,guideVolume:35,footsteps:true,footstepVolume:55,joinSounds:true,joinVolume:60,machineSounds:true,machineVolume:65,uiSounds:true,uiVolume:65,disassemblyMode:'instant',grabSpeed:1,tabletScale:100,tabletHand:'left',tabletStyle:'glass',tabletX:0,tabletY:100,invertObjectDistance:false,invertPieceRotation:false,controls:C.defaults(),subtitles:S.defaults()};}
 const limit=(v,a,b,f)=>typeof v==='number'&&Number.isFinite(v)?Math.max(a,Math.min(b,v)):f;
 const pick=(v,opts,f)=>opts.includes(v)?v:f;
 function sanitize(raw){
  const d=defaults(),s=raw&&typeof raw==='object'?raw:{};
  d.fps=frameClock.frameLimit(s.fps);
  d.tabletX=limit(s.tabletX,0,100,s.tabletHand==='right'?100:0);
  d.tabletY=limit(s.tabletY,0,100,100);
  d.quality=pick(s.quality,[...Object.keys(quality),'custom'],d.quality);
  for(const [k,a,b]of [['tabletScale',75,125],['resolution',50,150],['lighting',0,100],['volume',0,100],['guideVolume',0,100],['footstepVolume',0,100],['joinVolume',0,100],['machineVolume',0,100],['uiVolume',0,100]])d[k]=limit(s[k],a,b,d[k]);
  for(const [k,opts]of Object.entries({tabletStyle:['glass','alloy'],tabletHand:['left','right'],shadows:['off','soft','sharp'],anisotropy:[1,2,4,8,16],filter:['nearest','linear','trilinear'],sampling:[1,1.5,2],textureScale:[.25,.5,1,2,4],grabSpeed:[1,2,3.5],physicsEngine:['cannon','jolt'],disassemblyMode:['instant','staged','families','pieces','floor','mechanism']}))d[k]=pick(s[k],opts,d[k]);
  for(const k of ['cubeEmotions','markers','markerMotion','music','guideVoice','footsteps','joinSounds','machineSounds','uiSounds','invertObjectDistance','invertPieceRotation'])if(typeof s[k]==='boolean')d[k]=s[k];
  // Older saves stored bloom and marker/cable colors in the selected style.
  const look=s.profiles?.[s.style]||s.profiles?.clean||s;
  if(typeof look.bloom==='boolean')d.bloom=look.bloom;
  d.bloomStrength=limit(look.bloomStrength,0,100,d.bloomStrength);
  for(const k of ['outlineWidth','pathWidth'])d[k]=limit(look[k],1,6,d[k]);
  for(const k of ['outlineColor','pathColor','cableColor'])if(typeof look[k]==='string'&&/^#[a-f0-9]{6}$/i.test(look[k]))d[k]=look[k].toLowerCase();
  d.controls=C.sanitize(s.controls);d.subtitles=S.sanitize(s.subtitles);
  return d;
 }
 function load(storage){try{const raw=storage.getItem(KEY);if(raw)return sanitize(JSON.parse(raw));const d=defaults(),m=JSON.parse(storage.getItem('qbits.music.v1'));if(m){d.volume=limit(m.volume*100,0,100,30);d.music=!m.muted;}return d;}catch{return defaults();}}
 function transaction(storage){let saved=load(storage),draft=copy(saved);return {
  get saved(){return copy(saved);},get draft(){return draft;},get dirty(){return JSON.stringify(draft)!==JSON.stringify(saved);},
  begin(){draft=copy(saved);return draft;},replace(v){draft=sanitize(v);},discard(){draft=copy(saved);},
  save(){const next=sanitize(draft);storage.setItem(KEY,JSON.stringify(next));saved=next;draft=copy(next);return copy(saved);}
 };}
 function setQuality(s,name){if(!quality[name])return;Object.assign(s,quality[name],{quality:name});}
 function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
 const api={KEY,appearance,quality,defaults,sanitize,load,transaction,setQuality,rgb};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.QBitsPreferences=api;
})(typeof window==='object'?window:globalThis);

