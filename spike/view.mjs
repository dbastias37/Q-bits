import * as THREE from './vendor/three/three.module.js';

function couplerGeometry(templates) {
  const s=templates.find(t=>t.parts.length===1 && t.parts[0].kind==='coupler').shapes[0];
  const vertices=[];
  for (const face of s.faces) for (let i=1;i<face.length-1;i++) {
    vertices.push(...s.vertices[face[0]],...s.vertices[face[i]],...s.vertices[face[i+1]]);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  return geometry;
}
export function makeView(canvas, data, run, id, size=[960,540]) {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,alpha:false});
  renderer.setPixelRatio(1);renderer.setSize(...size,false);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xf5f6f4);
  const camera=new THREE.PerspectiveCamera(42,16/9,.025,80);
  const targets={sleep:[[1,9,10],[0,0,0]],rotors:[[3,8,12],[0,0,0]],pile:[[1.1,1.15,1.6],[0,.12,0]],chassis:[[1.9,1.3,2],[0,.1,0]]};
  const [eye,look]=targets[id];camera.position.set(...eye);camera.lookAt(...look);
  scene.add(new THREE.HemisphereLight(0xffffff,0xb3beb9,2.2));
  const light=new THREE.DirectionalLight(0xfff1d7,2.4);light.position.set(3,7,4);scene.add(light);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(28,28),new THREE.MeshStandardMaterial({color:0xe5e8e5}));
  floor.rotation.x=-Math.PI/2;scene.add(floor);
  const geometry={cube:new THREE.BoxGeometry(.09,.09,.09),coupler:couplerGeometry(data.templates)};
  const face=document.createElement('canvas');face.width=128;face.height=64;
  const ink=face.getContext('2d');ink.fillStyle='#ffffff';ink.fillRect(0,0,128,64);
  ink.fillStyle='#344b51';ink.fillRect(82,25,5,8);ink.fillRect(105,25,5,8);
  const faceMap=new THREE.CanvasTexture(face);faceMap.colorSpace=THREE.SRGBColorSpace;
  const uv=geometry.cube.attributes.uv, normals=geometry.cube.attributes.normal;
  for(let i=0;i<uv.count;i++) uv.setX(i, uv.getX(i)*.48 + (normals.getZ(i) > .5 ? .51 : 0));
  const materials={cube:new THREE.MeshStandardMaterial({color:0xb4c8ce,map:faceMap,roughness:.55}),
    coupler:new THREE.MeshStandardMaterial({color:0xdb7e3d,roughness:.55})};
  const entries=[], counts={cube:0,coupler:0}, meshes={};
  const bodyMatrix=new THREE.Matrix4(), matrix=new THREE.Matrix4(), scale=new THREE.Vector3(1,1,1);
  const position=new THREE.Vector3(), rotation=new THREE.Quaternion();
  run.scene.bodies.forEach(([type],i)=>{
    const parts=data.templates[type].parts;
    if (!parts.length) return;
    entries.push({i,parts:parts.map(part=>({
      kind:part.kind,index:counts[part.kind]++,
      local:new THREE.Matrix4().compose(new THREE.Vector3(...part.p),new THREE.Quaternion(...part.q),scale)
    }))});
  });
  for (const [kind,n] of Object.entries(counts)) if (n) {
    const m=new THREE.InstancedMesh(geometry[kind],materials[kind],n);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;scene.add(m);meshes[kind]=m;
  }
  const gl=renderer.getContext(), info=gl.getExtension('WEBGL_debug_renderer_info');
  return {
    gl,meta:{three:THREE.REVISION,gl:gl.getParameter(gl.VERSION),renderer:info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),size,instances:counts},
    draw() {
      for (const e of entries) {
        const {p,q}=run.api.pose(e.i);
        bodyMatrix.compose(position.set(p.x,p.y,p.z),rotation.set(q.x,q.y,q.z,q.w),scale);
        for (const part of e.parts) meshes[part.kind].setMatrixAt(part.index,matrix.multiplyMatrices(bodyMatrix,part.local));
      }
      for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate=true;
      renderer.render(scene,camera);
    },
    dispose() {
      for (const m of Object.values(meshes)) m.dispose();
      for (const g of Object.values(geometry)) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
      faceMap.dispose();floor.geometry.dispose();floor.material.dispose();renderer.dispose();
    }
  };
}
