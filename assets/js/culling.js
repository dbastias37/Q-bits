(function(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.QBitsCulling=api;
})(typeof window!=='undefined'?window:null,function(){
  'use strict';

  const NEAR=.04,FAR=60,DEFAULT_MARGIN=.02;

  // The shader projects onto right/up/forward, then clips -w <= x,y,z <= w.
  // Keep these axes and clipping distances in sync with game.js vertexSource.
  // Plane normals face inward; normalized normals make sphere radius world-space.
  function createFrustum(){
    const planes=new Float64Array(24),finite=Number.isFinite,abs=Math.abs;
    let valid=false;
    function plane(i,x,y,z,d){
      const inverseLength=1/Math.hypot(x,y,z);
      planes[i]=x*inverseLength;planes[i+1]=y*inverseLength;
      planes[i+2]=z*inverseLength;planes[i+3]=d*inverseLength;
    }
    function set(camera,yaw,pitch,aspect,focal,margin=DEFAULT_MARGIN){
      const x=camera?.[0]??camera?.x,y=camera?.[1]??camera?.y,z=camera?.[2]??camera?.z;
      valid=Number.isFinite(x)&&Number.isFinite(y)&&Number.isFinite(z)&&
        Number.isFinite(yaw)&&Number.isFinite(pitch)&&Number.isFinite(aspect)&&aspect>0&&
        Number.isFinite(focal)&&focal>0;
      if(!valid)return api;
      margin=Number.isFinite(margin)?Math.max(0,margin):DEFAULT_MARGIN;
      const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
      const rx=cy,rz=-sy,ux=sy*sp,uy=cp,uz=cy*sp,fx=-sy*cp,fy=sp,fz=-cy*cp;
      const tx=(1+margin)*aspect/focal,ty=(1+margin)/focal;
      let nx=fx*tx+rx,ny=fy*tx,nz=fz*tx+rz;
      plane(0,nx,ny,nz,-(nx*x+ny*y+nz*z));
      nx=fx*tx-rx;ny=fy*tx;nz=fz*tx-rz;
      plane(4,nx,ny,nz,-(nx*x+ny*y+nz*z));
      nx=fx*ty+ux;ny=fy*ty+uy;nz=fz*ty+uz;
      plane(8,nx,ny,nz,-(nx*x+ny*y+nz*z));
      nx=fx*ty-ux;ny=fy*ty-uy;nz=fz*ty-uz;
      plane(12,nx,ny,nz,-(nx*x+ny*y+nz*z));
      const cameraDepth=fx*x+fy*y+fz*z;
      plane(16,fx,fy,fz,-cameraDepth-NEAR);
      plane(20,-fx,-fy,-fz,cameraDepth+FAR);
      return api;
    }
    function intersectsSphere(x,y,z,r){
      // Unknown bounds must stay visible. Never hide geometry on invalid input.
      if(!valid||!finite(x)||!finite(y)||!finite(z)||!finite(r))return true;
      const radius=abs(r)+1e-7;
      for(let i=0;i<24;i+=4){
        if(planes[i]*x+planes[i+1]*y+planes[i+2]*z+planes[i+3]<-radius)return false;
      }
      return true;
    }
    const api={set,intersectsSphere,planes,get valid(){return valid;}};
    return api;
  }

  return {createFrustum,NEAR,FAR,DEFAULT_MARGIN};
});
