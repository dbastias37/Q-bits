// Shape references returned here belong to the caller. Shapes used by a native
// body or compound also have a reference owned by Jolt.
export function createShapeStore(J, C, scratch) {
  const boxes = new Map();
  function make(settings) {
    const result = settings.Create();
    try {
      if (!result.IsValid()) throw new Error(result.GetError().c_str());
      const shape = result.Get();
      shape.AddRef();
      return shape;
    } finally {
      result.Clear();
      J.destroy(settings);
    }
  }
  function owned(shape) {
    shape.AddRef();
    return shape;
  }
  function leaf(shape) {
    const types = C.Shape.types;
    if (shape.type === types.BOX) {
      const {x, y, z} = shape.halfExtents;
      if (!(x > 0 && y > 0 && z > 0)) throw new Error('Dimensiones de caja inválidas');
      const key = x + '/' + y + '/' + z;
      let box = boxes.get(key);
      if (!box) {
        scratch.v.Set(x, y, z);
        box = new J.BoxShape(scratch.v, 0);
        // Bound the cache, including for user-generated shapes.
        if (boxes.size < 256) boxes.set(key, owned(box));
      }
      return owned(box);
    }
    if (shape.type === types.PLANE) {
      scratch.v.Set(0, 0, 1);
      const plane = new J.Plane(scratch.v, 0);
      try { return owned(new J.PlaneShape(plane)); }
      finally { J.destroy(plane); }
    }
    if (shape.type === types.SPHERE) return owned(new J.SphereShape(shape.radius));
    if (shape.vertices?.length && shape instanceof C.ConvexPolyhedron) {
      const settings = new J.ConvexHullShapeSettings();
      settings.mMaxConvexRadius = 0;
      settings.mHullTolerance = 1e-6;
      const points = settings.mPoints;
      for (const {x, y, z} of shape.vertices) {
        scratch.v.Set(x, y, z);
        points.push_back(scratch.v);
      }
      return make(settings);
    }
    throw new Error('Forma física sin convertir (' + shape.type + ')');
  }
  function create(body) {
    if (!body.shapes.length) return owned(new J.EmptyShape());
    const p = body.shapeOffsets[0], q = body.shapeOrientations[0];
    let root;
    if (body.shapes.length === 1 && !p.x && !p.y && !p.z && !q.x && !q.y && !q.z && Math.abs(q.w) === 1) {
      root = leaf(body.shapes[0]);
    } else {
      const compound = new J.StaticCompoundShapeSettings();
      try {
        body.shapes.forEach((s, i) => {
          const child = leaf(s), offset = body.shapeOffsets[i], rotation = body.shapeOrientations[i];
          try {
            scratch.v.Set(offset.x, offset.y, offset.z);
            scratch.q.Set(rotation.x, rotation.y, rotation.z, rotation.w);
            compound.AddShapeShape(scratch.v, scratch.q, child, i);
          } finally { child.Release(); }
        });
      } catch (error) { J.destroy(compound); throw error; }
      root = make(compound);
    }
    // Cannon integrates around body.position even for asymmetric compounds.
    const com = root.GetCenterOfMass();
    const x = com.GetX(), y = com.GetY(), z = com.GetZ();
    if (!(x || y || z)) return root;
    scratch.v.Set(-x, -y, -z);
    try { return owned(new J.OffsetCenterOfMassShape(root, scratch.v)); }
    finally { root.Release(); }
  }
  return {create, dispose() {
    for (const box of boxes.values()) box.Release();
    boxes.clear();
  }};
}
