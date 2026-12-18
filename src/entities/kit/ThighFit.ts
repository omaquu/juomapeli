import { MathUtils, SkinnedMesh, Vector3, type Object3D } from 'three'

// Move the FBX knee origins along the thigh axes, never scale an ancestor of
// the shin or boot. Preserve source inverse binds and the original cloth UVs.
export function fitThighs(body: SkinnedMesh, knees: Object3D[]) {
  const reduction = 0.08
  const local = body.matrixWorld.clone().invert()
  const offsets = knees.map((knee) => {
    const hip = knee.parent!.getWorldPosition(new Vector3()).applyMatrix4(local)
    const end = knee.getWorldPosition(new Vector3()).applyMatrix4(local)
    knee.position.multiplyScalar(1 - reduction)
    return hip.sub(end).multiplyScalar(reduction)
  })
  const shin = body.skeleton.bones.map((b) => knees.includes(b))
  const v = new Vector3()
  // Without a counter-offset the whole 29 mm would disappear inside the short
  // knee weight blend. Spread it from patella to hip instead. Apply once to
  // actor-owned sewn vertices, including identical pins on the layer seams.
  body.traverse((piece) => {
    if (!(piece instanceof SkinnedMesh) || piece.userData.kitPart === 'skirt') return
    const { position, tailoring, skinIndex, skinWeight } = piece.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const y = tailoring.getY(i)
      if (y < 0.45 || y >= 0.9) continue
      let follow = 0
      for (let j = 0; j < 4; j++) if (shin[skinIndex.getComponent(i, j)]) follow += skinWeight.getComponent(i, j)
      const correction = 1 - MathUtils.smoothstep(y, 0.575, 0.9) - follow
      v.fromBufferAttribute(position, i).addScaledVector(offsets[tailoring.getX(i) < 0 ? 1 : 0], correction)
      position.setXYZ(i, v.x, v.y, v.z)
    }
  })
}
