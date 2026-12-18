import * as T from 'three'
import type { Look, Pose } from '../../core/Types'
import { proportion } from './Shape'
import { bustMotion } from './BustMotion'

// A suspended mass in the moving frame of the upper spine. Drive with measured
// vertical acceleration, not an idle sine wave. Fixed-size substeps keep both
// the close-fitting layer and the slower loose hems stable at low frame rates.
class Spring {
  x = 0
  velocity = 0
  constructor(
    private frequency: number,
    private damping: number,
  ) {}
  advance(dt: number, acceleration: number) {
    const count = Math.ceil(dt * 180),
      step = dt / count,
      w = this.frequency
    for (let i = 0; i < count; i++) {
      this.velocity += step * (acceleration - w * w * this.x - 2 * this.damping * w * this.velocity)
      this.x += step * this.velocity
    }
    return Math.tanh(this.x)
  }
  reset() {
    this.x = this.velocity = 0
  }
}
const kits = new WeakMap<T.Object3D, ReturnType<typeof simulation>>()
function simulation(spine: T.Bone, pieces: T.SkinnedMesh[], look?: Look) {
  const bilateral = spine.name === 'spine003' ? bustMotion(spine, look) : null
  // The shared impact also moves the hips. Only the two local FBX springs change with size.
  const support = new Spring(bilateral ? 35 : 35 - 4 * proportion(look?.chest), 0.64),
    fabric = new Spring(22, 0.6),
    anchor = new T.Vector3()
  let last = NaN,
    velocity = 0,
    speed = 0
  return (model: T.Group, pose: Pose, dt: number) => {
    const motion = look?.motion ?? 0.65
    const strength = Number.isFinite(motion) ? T.MathUtils.clamp(motion, 0, 1) : 0.65
    const y = spine.getWorldPosition(anchor).y
    let impact = 0,
      flutter = 0
    const nextSpeed = Number.isFinite(pose.speed) ? pose.speed : 0
    const reset = !Number.isFinite(y - last) || !(dt > 0 && dt <= 0.12) || Math.abs(y - last) > 0.26
    if (reset) {
      support.reset()
      fabric.reset()
      velocity = 0
    } else {
      const v = T.MathUtils.clamp((y - last) / dt, -3.6, 3.6)
      const vertical = T.MathUtils.clamp((v - velocity) / dt, -38, 38)
      const forward = T.MathUtils.clamp((nextSpeed - speed) / dt, -19, 19)
      // The seam shared with unanimated skin is pinned by the base pattern.
      // All layers receive one signed weight; the authored offsets cap travel.
      if (strength) impact = strength * support.advance(dt, -vertical * 58)
      if (strength || !bilateral) flutter = fabric.advance(dt, -vertical * 24 - forward * 15)
      velocity = v
    }
    last = y
    speed = nextSpeed
    bilateral?.(model.parent ?? model, reset ? 0 : dt, speed, strength)
    for (const piece of pieces) {
      const influence = piece.morphTargetInfluences!
      influence[0] = impact
      if (influence.length > 1) influence[1] = flutter
      if (influence.length > 2) influence[2] = T.MathUtils.smoothstep(speed, 0.25, 7)
    }
  }
}
export function registerKit(source: T.SkinnedMesh, female: boolean, pieces: T.SkinnedMesh[], look?: Look) {
  const spine = source.skeleton.bones.find((b) => b.name === (female ? 'spine003' : 'spine_03'))!
  const moving = pieces.filter((piece) => piece.morphTargetInfluences?.length)
  if (source.morphTargetInfluences?.length && !moving.includes(source)) moving.push(source)
  const tick = simulation(spine, moving, look)
  // The GLB and FBX don't have identical intermediate armature parents. Bind
  // the callback to the owning model rather than searching it every frame.
  for (let o: T.Object3D | null = source; o && o.parent; o = o.parent) kits.set(o, tick)
}
export function advanceKit(model: T.Group, p: Pose, dt: number): void {
  kits.get(model)?.(model, p, dt)
}
