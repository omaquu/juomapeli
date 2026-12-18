import * as T from 'three'
import { group, V } from './art'
import type { Play } from './play'

// Rotate only the live upper/lower arm after each base pose; the athlete resets
// these bones on the next tick. Both imported skeletons use +X as their left.
function aim(start: T.Object3D, end: T.Object3D, point: T.Vector3) {
  const parent = start.parent!,
    a = start.position
  const from = parent.worldToLocal(end.getWorldPosition(new V())).sub(a).normalize()
  const to = parent.worldToLocal(point.clone()).sub(a).normalize()
  start.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(from, to))
}
export function toast(q: Play) {
  const intro = group(q.player, 0.015, 1.56, 0.155)
  const scale = 0.385
  q.art.bottle(intro, 0, -scale, 0, scale)
  const bones = q.a.look.body === 'female' ? ['upper_armL', 'forearmL', 'handL'] : ['upperarm_l', 'lowerarm_l', 'hand_l']
  const [upper, lower, hand] = bones.map((n) => q.actor.root.getObjectByName(n))
  return (t: number) => {
    intro.visible = t < 0
    if (!intro.visible) return
    intro.rotation.x = -1.24 + Math.sin(-t * 1.93) * -0.63
    intro.position.y = 1.56 + 0.015 * Math.sin(t * 9)
    if (!upper || !lower || !hand) return
    const wrist = intro.localToWorld(new V(0.081, -0.195, 0))
    const shoulder = upper.getWorldPosition(new V()),
      elbow = lower.getWorldPosition(new V())
    const a = shoulder.distanceTo(elbow),
      b = elbow.distanceTo(hand.getWorldPosition(new V()))
    const ray = wrist.clone().sub(shoulder),
      d = Math.min(a + b - 0.001, Math.max(0.01, ray.length()))
    const along = (a * a - b * b + d * d) / (2 * d)
    ray.normalize()
    const pole = new V(0.7, -1, 0.3).applyQuaternion(q.player.quaternion)
    pole.addScaledVector(ray, -ray.dot(pole)).normalize()
    elbow
      .copy(shoulder)
      .addScaledVector(ray, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)))
    aim(upper, lower, elbow)
    aim(lower, hand, wrist)
  }
}
