'use strict';
// Call only when displaying/exporting results, not once per rendered object.
// p95 uses the nearest-rank definition; an even-sized median is interpolated.
function summarize(samples){
  const sorted=[];
  if(samples)for(const value of samples)if(Number.isFinite(value)&&value>=0)sorted.push(value);
  sorted.sort((a,b)=>a-b);
  const count=sorted.length;
  if(!count)return {count:0,mean:null,median:null,p95:null,min:null,max:null};
  let total=0;for(let i=0;i<count;i++)total+=sorted[i];
  const middle=count>>1;
  return {count,mean:total/count,median:count%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2,
    p95:sorted[Math.ceil(count*.95)-1],min:sorted[0],max:sorted[count-1]};
}

// GPU elapsed time, never a performance.now() proxy for GPU work.
// Results must be polled in a later animation frame, without spin-waiting.
// https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query/
// https://registry.khronos.org/webgl/extensions/EXT_disjoint_timer_query_webgl2/
function createGpuTimer(gl,maxPending=4){
  const capacity=Number.isFinite(maxPending)?Math.max(1,Math.min(16,Math.floor(maxPending))):4;
  const queries=new Array(capacity).fill(null);
  let ext=null,queryApi=null,head=0,pending=0,active=-1,latestMs=null,sampleCount=0,disposed=false;
  const extension=name=>{try{return gl?.getExtension?.(name)||null;}catch(_){return null;}};
  // WebGL2 puts query objects and result enums on the context. The timer
  // extension still supplies TIME_ELAPSED_EXT and GPU_DISJOINT_EXT.
  if(['createQuery','deleteQuery','beginQuery','endQuery','getQuery','getQueryParameter'].every(k=>typeof gl?.[k]==='function')){
    ext=extension('EXT_disjoint_timer_query_webgl2');
    if(ext)queryApi={create:()=>gl.createQuery(),remove:q=>gl.deleteQuery(q),
      begin:q=>gl.beginQuery(ext.TIME_ELAPSED_EXT,q),end:()=>gl.endQuery(ext.TIME_ELAPSED_EXT),
      current:()=>gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY),
      available:q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE),result:q=>gl.getQueryParameter(q,gl.QUERY_RESULT)};
  }
  if(!queryApi){
    ext=extension('EXT_disjoint_timer_query');
    if(ext&&['createQueryEXT','deleteQueryEXT','beginQueryEXT','endQueryEXT','getQueryObjectEXT'].some(k=>typeof ext[k]!=='function'))ext=null;
    if(ext)queryApi={create:()=>ext.createQueryEXT(),remove:q=>ext.deleteQueryEXT(q),
      begin:q=>ext.beginQueryEXT(ext.TIME_ELAPSED_EXT,q),end:()=>ext.endQueryEXT(ext.TIME_ELAPSED_EXT),
      current:()=>ext.getQueryEXT?.(ext.TIME_ELAPSED_EXT,ext.CURRENT_QUERY_EXT),
      available:q=>ext.getQueryObjectEXT(q,ext.QUERY_RESULT_AVAILABLE_EXT),result:q=>ext.getQueryObjectEXT(q,ext.QUERY_RESULT_EXT)};
  }
  function clear(){
    if(queryApi)for(let i=0;i<capacity;i++)if(queries[i]){
      try{queryApi.remove(queries[i]);}catch(_){/* Context may be lost. */}
      queries[i]=null;
    }
    head=0;pending=0;active=-1;latestMs=null;
  }
  function fail(){clear();ext=null;queryApi=null;}
  function begin(){
    if(!ext||disposed||active>=0||pending>=capacity)return false;
    try{
      if(gl.isContextLost?.()){fail();return false;}
      // Do not collide with an existing profiler's active elapsed-time query.
      if(queryApi.current())return false;
      const index=(head+pending)%capacity;
      if(!queries[index])queries[index]=queryApi.create();
      if(!queries[index]){fail();return false;}
      queryApi.begin(queries[index]);active=index;
      return true;
    }catch(_){fail();return false;}
  }
  function end(){
    if(!ext||active<0)return false;
    try{if(gl.isContextLost?.()){fail();return false;}queryApi.end();active=-1;pending++;return true;}
    catch(_){fail();return false;}
  }
  function poll(){
    if(!ext||disposed)return null;
    try{
      if(gl.isContextLost?.()){fail();return null;}
      // A disjoint event invalidates every outstanding measurement, not only
      // the first query whose result happened to become available.
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){clear();return null;}
      if(!pending)return null;
      const query=queries[head];
      if(!queryApi.available(query))return null;
      const ns=queryApi.result(query);
      head=(head+1)%capacity;pending--;
      if(!Number.isFinite(ns)||ns<0)return null;
      latestMs=ns/1e6;sampleCount++;return latestMs;
    }catch(_){fail();return null;}
  }
  function dispose(){clear();disposed=true;}
  return {begin,end,poll,dispose,get supported(){return !!ext&&!disposed;},get latestMs(){return latestMs;},
    get sampleCount(){return sampleCount;},get pendingCount(){return pending;}};
}

module.exports={summarize,createGpuTimer};
