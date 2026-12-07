(function(root){
 'use strict';
 const preferencesKey='qbits.preferences.v1';
 const simulationHz=60;
 function frameLimit(value){return value===30?30:60;}
 function createFrameLimiter(){
  let lastFrame=0,lastCheck=null;
  return function frameDue(time,fps){
   if(!Number.isFinite(time)||lastCheck!==null&&time<=lastCheck)return false;
   const gap=lastCheck===null?time:time-lastCheck;
   lastCheck=time;
   // Use the nearest refresh and carry at most one frame of debt. This keeps
   // jitter on a 60 Hz monitor from cutting the presentation rate in half.
   const period=1000/frameLimit(fps);
   if(time-lastFrame+period/2+1e-7<period)return false;
   lastFrame=gap>Math.max(100,period*4)?time:Math.max(lastFrame+period,time-period);
   return true;
  };
 }
 const api={simulationHz,preferencesKey,frameLimit,createFrameLimiter};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.QBitsFrameClock=api;
})(typeof window==='object'?window:globalThis);
