// Measure the actual partitioned skin + compression fabric, in bind metres.
export async function setup() {
  const types = performance.getEntriesByType('resource').find((e) => new URL(e.name).pathname === '/src/core/Types.ts')
  const { initial } = await import(/* @vite-ignore */ types.name)
  const keys = [
    'biceps',
    'wrist',
    'thigh',
    'calf',
    'seat',
    'hips',
    'belly',
    'torso',
    'chest',
    'headSize',
    'faceLength',
    'chinSharpness',
  ]
  window.fit2 = (change = {}, options = {}) => {
    for (const key of keys) initial[key] = typeof change === 'number' ? change : (change[key] ?? 0)
    show({ frames: 2, ...options })
  }
}
const mm = (x) => Math.round(x * 1e5) / 100
function section(meshes, origin, axis, filter, dimension) {
  const a = new T.Vector3(),
    b = new T.Vector3(),
    pts = []
  for (const { geometry: g } of meshes) {
    const t = g.attributes.tailoring,
      idx = g.index
    for (let i = 0; i < idx.count; i += 3)
      for (let j = 0; j < 3; j++) {
        a.fromBufferAttribute(t, idx.getX(i + j)).sub(origin)
        b.fromBufferAttribute(t, idx.getX(i + ((j + 1) % 3))).sub(origin)
        const x = a.dot(axis),
          y = b.dot(axis)
        if (x < 0 === y < 0) continue
        a.lerp(b, x / (x - y))
        if (filter(a)) pts.push(dimension(a))
      }
  }
  if (!pts.length) throw Error('Missing section: ' + origin.toArray())
  return [Math.min(...pts), Math.max(...pts)]
}
// A translated knee pivot alone would compress all the shortening into the
// shin blend. Compare dressed longitudinal edges against the cloth pattern.
function jointStretch(mesh) {
  const g = mesh.geometry,
    t = g.attributes.tailoring,
    idx = g.index,
    V = T.Vector3
  const a = new V(),
    b = new V(),
    c = new V(),
    d = new V()
  let min = Infinity,
    max = 0
  for (let i = 0; i < idx.count; i += 3)
    for (let k = 0; k < 3; k++) {
      const x = idx.getX(i + k),
        y = idx.getX(i + ((k + 1) % 3))
      a.fromBufferAttribute(t, x)
      b.fromBufferAttribute(t, y)
      if (a.y < 0.46 || a.y > 0.72 || Math.abs(a.y - b.y) < 0.004) continue
      mesh.getVertexPosition(x, c).applyMatrix4(mesh.matrixWorld)
      mesh.getVertexPosition(y, d).applyMatrix4(mesh.matrixWorld)
      const ratio = c.distanceTo(d) / a.distanceTo(b)
      min = Math.min(min, ratio)
      max = Math.max(max, ratio)
    }
  return [min, max]
}
function snapshot(actor) {
  const { rig, root } = actor,
    { skin, base, upper } = parts(actor),
    f = rig.female,
    V = T.Vector3
  const bone = (j) => {
    const s = skin.skeleton,
      i = s.bones.indexOf(rig.joints[j])
    return new V().setFromMatrixPosition(s.boneInverses[i].clone().invert()).multiplyScalar(f ? 0.0113 : 1.84)
  }
  const horizontal = new V(0, 1, 0),
    widths = []
  for (const side of [0, 1]) {
    const arm = (j, k, t) => {
      const axis = bone(k).sub(bone(j)).normalize(),
        origin = bone(j).lerp(bone(k), t)
      const [min, max] = section(
        [skin, base],
        origin,
        axis,
        (p) => p.length() < 0.099,
        (p) => p.z,
      )
      return mm(max - min)
    }
    const knee = (y) => {
      const [min, max] = section(
        [skin],
        new V(0, y, 0),
        horizontal,
        (p) => (side ? p.x < 0 : p.x > 0),
        (p) => p.x,
      )
      return mm(max - min)
    }
    widths.push({
      biceps: arm(3 + 2 * side, 4 + 2 * side, 0.55),
      wrist: arm(4 + 2 * side, 13 + side, 0.94),
      knees: [0.47, 0.5, 0.515, 0.53, 0.55, 0.57, 0.59, 0.61, 0.63].map(knee),
      knee: knee(bone(8 + 2 * side).y),
      calf: knee(0.36),
      thigh: knee(0.68),
    })
  }
  const belly = (mesh) =>
    mm(
      section(
        [mesh],
        new V(0, 1.117, 0),
        horizontal,
        (p) => Math.abs(p.x) < 0.11,
        (p) => p.z,
      )[1],
    )
  root.updateMatrixWorld(true)
  const head = rig.head,
    face = head.getObjectByName('Kasvot'),
    pairs = head.userData.neckPairs
  let gap = 0
  for (const [i, j] of pairs) {
    const a = skin.getVertexPosition(i, new V()).applyMatrix4(skin.matrixWorld)
    const b = face.getVertexPosition(j, new V()).applyMatrix4(face.matrixWorld)
    gap = Math.max(gap, a.distanceTo(b))
  }
  const pos = (o) => root.worldToLocal(o.getWorldPosition(new V()))
  const boots = [11, 12].map((j, i) => {
    const s = root.getObjectByName(i ? 'shoeR' : 'shoeL')
    return {
      offset: mm(pos(s).distanceTo(pos(rig.joints[j]))),
      sole: mm(
        Math.min(...[-0.074, 0.184].map((z) => root.worldToLocal(s.localToWorld(new V(0, f ? -0.126 : -0.093, z))).y)),
      ),
    }
  })
  const shirt = upper.geometry.attributes.position.clone().applyMatrix4(upper.bindMatrix)
  const scale = f ? 0.0113 : 1.84
  for (let i = 0; i < shirt.count; i++)
    shirt.setXYZ(i, shirt.getX(i) * scale, shirt.getY(i) * scale, shirt.getZ(i) * scale)
  const outer = belly({ geometry: { index: upper.geometry.index, attributes: { tailoring: shirt } } })
  return {
    widths,
    belly: belly(base),
    shirt: belly(upper),
    outer,
    kneeEdges: jointStretch(skin),
    neck: { pairs: pairs.length, gap: gap * 1000, scale: head.getWorldScale(new V()).x },
    thigh: rig.lengths.slice(7, 11).map(mm),
    hip: mm(pos(rig.joints[7]).lerp(pos(rig.joints[9]), 0.5).y),
    boots,
  }
}
export function measure() {
  return actors.map(snapshot)
}
export function stride() {
  const actor = actors[1],
    { root, rig } = actor,
    V = T.Vector3
  const point = (o) => root.worldToLocal(o.getWorldPosition(new V()))
  const result = { minSole: Infinity, maxSole: -Infinity, maxDelta: 0, maxLinkError: 0, maxGrip: 0, rideHip: 0 }
  root.rotation.y = 0.62
  const pose = { speed: 8, air: false, down: false, crawl: false, balance: 0, mud: false, time: 0 }
  let prev
  for (let k = 0; k < 90; k++) {
    pose.time = k / 60
    actor.update(1 / 60, pose, 'runner')
    root.updateMatrixWorld(true)
    const joints = rig.joints.map(point)
    const low = Math.min(
      ...['shoeR', 'shoeL'].flatMap((name) =>
        [-0.074, 0.184].map((z) => root.worldToLocal(root.getObjectByName(name).localToWorld(new V(0, -0.126, z))).y),
      ),
    )
    result.minSole = Math.min(result.minSole, mm(low))
    result.maxSole = Math.max(result.maxSole, mm(low))
    for (const i of [7, 8, 9, 10]) {
      const end = { 7: 8, 8: 11, 9: 10, 10: 12 }[i]
      result.maxLinkError = Math.max(
        result.maxLinkError,
        mm(Math.abs(joints[i].distanceTo(joints[end]) - rig.lengths[i])),
      )
      if (prev) result.maxDelta = Math.max(result.maxDelta, mm(joints[end].distanceTo(prev[end])))
    }
    prev = joints
  }
  pose.speed = 0
  actor.update(1 / 60, pose, 'carrier')
  for (const i of [0, 1])
    result.maxGrip = Math.max(
      result.maxGrip,
      mm(point(rig.joints[13 + i]).distanceTo(new V(i ? -0.29 : 0.29, 0.94, -0.063))),
    )
  actor.update(1 / 60, pose, 'rider')
  result.rideHip = mm(point(rig.joints[7]).lerp(point(rig.joints[9]), 0.5).length())
  return result
}
