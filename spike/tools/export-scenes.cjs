// Canonical, engine-neutral initial state extracted from the real assemblies.
const {setupOriginal} = require('./legacy.cjs');
const fs = require('node:fs');
const path = require('node:path');
const output = {templates:[], scenes:{}};
const known = new Map();
function array(v) {return v.toArray().map(n => Math.round(n*1e12)/1e12);}
function shape(s) {
  if (s.type === 2) return {kind:'plane'};
  if (s.type === 4) return {kind:'box', half:array(s.halfExtents)};
  if (s.type === 16) return {kind:'hull', vertices:s.vertices.map(array), faces:s.faces.map(f=>[...f])};
  throw Error('Forma sin conversión: '+s.type);
}
for (const id of ['sleep','rotors','pile','chassis']) {
  const t = setupOriginal(id,60), w = t.world;
  const groups = new Map(t.groups.map(g => [g.body,g]));
  const bodies = w.bodies.map(b => {
    const group = groups.get(b);
    const template = {
      kind:b.type===1?'dynamic':'fixed', mass:b.mass, inertia:b.mass?array(b.inertia):[0,0,0],
      linearDamping:b.linearDamping, angularDamping:b.angularDamping,
      shapes:b.shapes.map((s,i) => ({...shape(s), p:array(b.shapeOffsets[i]), q:array(b.shapeOrientations[i])})),
      parts:(group?.parts||[]).map(p => ({kind:p.shape, p:array(p.offset), q:array(p.q)}))
    };
    const key = JSON.stringify(template);
    if (!known.has(key)) {known.set(key,output.templates.length); output.templates.push(template);}
    return [known.get(key),array(b.position),array(b.quaternion)];
  });
  const joints = t.rotors.map(r => {
    const j = r.constraint;
    if (!r.enabled || !j.motorEquation.enabled || j.collideConnected) throw Error('Rotor inactivo');
    return {a:w.bodies.indexOf(j.bodyA), b:w.bodies.indexOf(j.bodyB), anchorA:array(j.pivotA), anchorB:array(j.pivotB),
      axisA:array(j.axisA), axisB:array(j.axisB), rpm:r.direction*r.effectiveRpm, torque:r.maxTorque};
  });
  const pieces=t.groups.reduce((sum,g)=>sum+g.parts.length,0);
  output.scenes[id]={gravity:array(w.gravity), friction:w.defaultContactMaterial.friction,
    restitution:w.defaultContactMaterial.restitution, pieces, bodies, joints};
}
const json = JSON.stringify(output)+'\n';
const file = path.join(__dirname,'../scenes.json');
if (process.argv.includes('--check')) {
  if (json !== fs.readFileSync(file,'utf8')) throw Error('Las escenas exportadas ya no coinciden con el juego');
} else fs.writeFileSync(file,json);
