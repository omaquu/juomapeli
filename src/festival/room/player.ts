import * as T from 'three'
import { AnimeCharacter } from '../../entities/AnimeCharacter'
import type { Look, Pose } from '../../core/Types'
import { can, red } from './props'
const V = T.Vector3,
  Q = T.Quaternion
function pos(j: T.Object3D) {
  return j.getWorldPosition(new V())
}
function swing(j: T.Object3D, q: T.Quaternion) {
  const base = j.parent!.getWorldQuaternion(new Q())
  j.quaternion.premultiply(base.clone().invert().multiply(q).multiply(base))
}
function aim(a: T.Object3D, b: T.Object3D, t: T.Vector3) {
  const from = pos(a)
  swing(a, new Q().setFromUnitVectors(pos(b).sub(from).normalize(), t.clone().sub(from).normalize()))
}
// Solve in world space after both rigs have applied their own breathing pose.
function reach(arm: T.Object3D, elbow: T.Object3D, wrist: T.Object3D, goal: T.Vector3, pole: T.Vector3) {
  const from = pos(arm),
    e = pos(elbow),
    a = e.distanceTo(from),
    b = e.distanceTo(pos(wrist)),
    ray = goal.clone().sub(from)
  const d = T.MathUtils.clamp(ray.length(), Math.abs(a - b) + 0.001, a + b - 0.001),
    l = (a * a + d * d - b * b) / (2 * d)
  ray.normalize()
  pole
    .addScaledVector(ray, -ray.dot(pole))
    .normalize()
    .multiplyScalar(Math.sqrt(Math.max(0, a * a - l * l)))
  aim(arm, elbow, from.addScaledVector(ray, l).add(pole))
  aim(elbow, wrist, goal)
}
export function player(
  root: T.Group,
  look: Look,
  x: number,
  y: number,
  z: number,
  yaw: number,
  side: number,
  dispose: (() => void)[],
) {
  const actor = new AnimeCharacter({ ...look, kitMask: 3 }),
    f = look.body === 'female'
  dispose.push(() => actor.dispose())
  root.add(actor.root)
  actor.root.position.set(x, y, z)
  actor.root.rotation.y = yaw
  const pose: Pose = {
    x,
    y,
    z,
    yaw,
    speed: 0,
    crawl: false,
    air: false,
    mud: false,
    down: false,
    balance: 0,
    boost: 0,
    broken: 0,
    getup: 0,
    time: 0,
    finished: false,
    out: false,
  }
  const drink = can(root, 0, 0, 0, side > 0 ? red : '#007eaf').g
  drink.scale.setScalar(0.82)
  const face = actor.root.getObjectByName('Kasvot')!
  const names = f ? ['upper_arm', 'forearm', 'hand'] : ['upperarm_', 'lowerarm_', 'hand_']
  const [arm, elbow, wrist] = names.map((n) =>
    actor.root.getObjectByName(n + (f ? (side > 0 ? 'L' : 'R') : side > 0 ? 'l' : 'r'))!,
  )
  const toWorld = (x: number, y: number, z: number) => actor.root.localToWorld(new V(x, y, z))
  return (dt: number, lift: number) => {
    pose.time += dt
    pose.emotion = lift>.68?'blush':'auto'
    actor.update(dt, pose, 'beer')
    const tilt = -1.05 * lift
    drink.rotation.set(tilt, yaw + side * lift * 0.43, 0, 'YXZ')
    const mouth = face.localToWorld(new V(0, -0.078 + face.userData.lipOffset, 0.092))
    const target = mouth.sub(new V(0, 0.082, 0.004).applyQuaternion(drink.quaternion))
    drink.position.copy(toWorld(0.211 * side, 1.245, 0.32)).lerp(target, lift)
    drink.position.z += 0.089 * Math.sin(lift * Math.PI)
    const grip = drink.position
      .clone()
      .add(new V(0.059 * side, -0.025 - 0.036 * lift, -0.041).applyQuaternion(actor.root.quaternion))
    reach(arm, elbow, wrist, grip, new V(0.62 * side, -1, -0.2))
  }
}