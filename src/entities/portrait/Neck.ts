import * as T from 'three'
import { applyAnime } from '../../core/AnimeShader'

export function skinLight(m: T.MeshStandardMaterial) {
  const style = applyAnime(m)
  style.strength.value = 0.29
  style.rim.value = 0.036
}

// The torso cut intersects both jaws. Remove only the identical faces that
// the socket restores, and pin the remaining neck rim to its skinned twins.
export function joinNeck(head: T.Group, g: T.BufferGeometry) {
  let node: T.Object3D | null = head.parent,
    skin: T.SkinnedMesh | undefined
  while (node && !skin) {
    skin = node.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh | undefined
    node = node.parent
  }
  if (!skin) return
  const kit = skin.geometry,
    data = kit.attributes.tailoring
  if (!data || !kit.index || !g.index) return
  const vec = new T.Vector3(),
    v = new T.Vector3(),
    toLocal = new T.Matrix4()
  const p = g.attributes.position
  head.updateWorldMatrix(true, false)
  skin.updateWorldMatrix(true, false)
  toLocal.copy(head.matrixWorld).invert().multiply(skin.matrixWorld)
  const twins = new Map<number, number>()
  for (let i = 0; i < data.count; i++) {
    if (data.getY(i) < 1.47) continue
    skin.getVertexPosition(i, vec).applyMatrix4(toLocal)
    let nearest = 0.00015 ** 2
    for (let j = 0; j < p.count; j++) {
      if (Math.abs(p.getY(j) - vec.y) > 0.00015) continue
      const d = v.fromBufferAttribute(p, j).distanceToSquared(vec)
      if (d < nearest) {
        twins.set(i, j)
        nearest = d
      }
    }
  }
  const key = (a: number, b: number, c: number) => [a, b, c].sort((a, b) => a - b).join('/')
  const source = new Set<string>()
  for (let i = 0; i < g.index.count; i += 3)
    source.add(key(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)))
  const kept: number[] = [],
    pins = new Map<number, number>()
  for (let i = 0; i < kit.index.count; i += 3) {
    const a = kit.index.getX(i),
      b = kit.index.getX(i + 1),
      c = kit.index.getX(i + 2)
    if (
      twins.has(a) &&
      twins.has(b) &&
      twins.has(c) &&
      source.has(key(twins.get(a)!, twins.get(b)!, twins.get(c)!))
    )
      continue
    kept.push(a, b, c)
    for (const k of [a, b, c]) if (twins.has(k)) pins.set(k, twins.get(k)!)
  }
  head.userData.seam = { matched: twins.size, rim: pins.size, overlap: (kit.index.count - kept.length) / 3 }
  if (kept.length !== kit.index.count) kit.setIndex(kept)
  if (!pins.size) return
  const mesh = skin,
    inverse = new T.Matrix4()
  // Bare skin shares the portrait's diffuse bands, bounce and rim. Leave
  // clothing and the kit's existing shader hook untouched.
  if (mesh.userData.kitPart === 'skin' && mesh.material instanceof T.MeshStandardMaterial)
    skinLight(mesh.material)
  const bindNormal = new T.Vector4(),
    sum = new T.Vector4(),
    sample = new T.Vector4()
  const influences = new Set<T.Bone>()
  for (const a of pins.keys())
    for (let j = 0; j < 4; j++) {
      if (kit.attributes.skinWeight.getComponent(a, j) > 0)
        influences.add(mesh.skeleton.bones[kit.attributes.skinIndex.getComponent(a, j)])
    }
  if (import.meta.env.DEV) head.userData.neckPairs = [...pins]
  const update = () => {
    // updateWorldMatrix doesn't refresh SkinnedMesh.bindMatrixInverse.
    // Undo exactly the bind inverse used by getVertexPosition, even before
    // renderer traversal (the actor may have moved or turned this frame).
    head.updateWorldMatrix(true, false)
    for (const bone of influences) bone.updateWorldMatrix(true, false)
    toLocal.copy(mesh.bindMatrixInverse).invert().premultiply(inverse.copy(head.matrixWorld).invert())
    // A front-only refinement can replace the buffer after matching, but
    // preserves all source indices. Reproject into the *scaled* socket.
    const p = g.attributes.position
    for (const [a, b] of pins) {
      mesh.getVertexPosition(a, vec).applyMatrix4(toLocal)
      p.setXYZ(b, vec.x, vec.y, vec.z)
      // Reproduce Three's skinnormal_vertex for the uniform-scale rigs.
      // A position-only weld leaves a sawtooth along the cel shadow.
      const { normal, skinWeight, skinIndex } = kit.attributes
      bindNormal.set(normal.getX(a), normal.getY(a), normal.getZ(a), 0).applyMatrix4(mesh.bindMatrix)
      sum.set(0, 0, 0, 0)
      for (let j = 0; j < 4; j++) {
        const weight = skinWeight.getComponent(a, j)
        if (!weight) continue
        const id = skinIndex.getComponent(a, j)
        sample
          .copy(bindNormal)
          .applyMatrix4(mesh.skeleton.boneInverses[id])
          .applyMatrix4(mesh.skeleton.bones[id].matrixWorld)
        sum.addScaledVector(sample, weight)
      }
      sum.applyMatrix4(inverse).normalize()
      g.attributes.normal.setXYZ(b, sum.x, sum.y, sum.z)
    }
    g.attributes.normal.needsUpdate = true
    p.needsUpdate = true
  }
  return { update, rim: Array.from(pins.values(), (i) => new T.Vector3().fromBufferAttribute(p, i)) }
}
