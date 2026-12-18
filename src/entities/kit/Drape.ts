import * as T from 'three'
import type { Pose } from '../../core/Types'

// Give a free-hanging hand space beside the flared panels. Never change the
// bind pose, grip targets, or animation tracks. The rig resets its local arm
// quaternions on every pose; measure current clearance to avoid accumulation.
const fits = new WeakMap<T.Object3D, (model: T.Group, p: Pose) => void>()
export function fitDrape(source: T.SkinnedMesh, skirt: T.SkinnedMesh, female: boolean) {
  const bones = source.skeleton.bones
  const arms = ['L', 'R'].map((side, i) => {
    const bone = (f: string, m: string) =>
      bones.find((b) => b.name === (female ? f + side : m + '_' + side.toLowerCase()))!
    return {
      sign: i ? -1 : 1,
      arm: bone('upper_arm', 'upperarm'),
      hand: bone('hand', 'hand'),
      hip: bone('thigh', 'thigh'),
    }
  })
  const attr = skirt.geometry.attributes.tailoring
  let width = 0
  for (let i = 0; i < attr.count; i++) {
    const y = attr.getY(i)
    if (y > (female ? 0.786 : 0.745) && y < 0.941) width = Math.max(width, Math.abs(attr.getX(i)))
  }
  const axis = new T.Vector3(),
    wrist = new T.Vector3(),
    center = new T.Vector3(),
    v = new T.Vector3(),
    q = new T.Quaternion(),
    delta = new T.Quaternion()
  function relax(model: T.Group, p: Pose) {
    if (!skirt.visible || p.speed >= 1.2 || p.down || p.crawl || p.air || p.finished) return
    const root = model.parent
    if (!root) return
    const local = (bone: T.Bone, out: T.Vector3) => root.worldToLocal(bone.getWorldPosition(out))
    // Both carrier wrists are braced behind the actor. Test in root space,
    // not hip space: the pelvis shifts sideways with the idle cycle.
    if (arms.every(({ hand, sign }) => local(hand, wrist).z < -0.035 && sign * wrist.x > 0.26)) return
    local(arms[0].hip, center).lerp(local(arms[1].hip, v), 0.5)
    for (const { hand, arm, sign } of arms) {
      local(hand, wrist).sub(center)
      if (Math.abs(wrist.y) > 0.086 || Math.abs(wrist.z) > 0.108 || sign * wrist.x < 0.11) continue

      const margin = female ? 0.053 : 0.064
      const clearance = width + margin - sign * wrist.x
      if (clearance <= 0) continue
      axis
        .set(0, 0, sign)
        .applyQuaternion(root.getWorldQuaternion(q))
        .applyQuaternion(arm.parent!.getWorldQuaternion(q).invert())
      const angle = Math.min(0.258, clearance / 0.51) * (1 - T.MathUtils.smoothstep(p.speed, 0, 1.2))
      arm.quaternion.premultiply(delta.setFromAxisAngle(axis, angle))
    }
  }
  for (let o: T.Object3D | null = source; o && o.parent; o = o.parent) fits.set(o, relax)
}
export function settleDrape(model: T.Group, p: Pose) {
  fits.get(model)?.(model, p)
}
