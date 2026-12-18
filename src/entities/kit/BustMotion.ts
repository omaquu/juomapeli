import * as T from 'three'
import { WiggleBone as WiggleSpring } from 'wiggle/spring'
import type { Look } from '../../core/Types'
import { sideSize,extra,settledSize } from './Bust'
import { proportion } from './Shape'
import { pressure } from './GarmentFit'
import { controls } from './BandFit'

const { clamp, lerp } = T.MathUtils
const V = T.Vector3

// Wiggle 0.0.17 wraps the bone and returns a direction rather than a length.
// A detached unit lever encodes lateral and vertical deflection as two slopes.
// Keep the fixed solver warm: update() ignores tiny dt and uses wall-clock time.
function lever(w: number,damping:number) {
  const pivot = new T.Group(),
    tip = new T.Bone(),
    dir = new V()
  pivot.add(tip)
  tip.position.y = 1
  let spring: WiggleSpring | undefined
  let blend = 0
  return (dt: number, clockDt: number, goal: T.Vector3, result: T.Vector3) => {
    if (dt < 0.006 || Math.abs(clockDt - dt) > 0.3 * dt) {
      // reset() alone restores the transform but not the internal velocity.
      if (!dt && spring) {
        spring.dispose()
        spring = undefined
      }
      blend = 0
      return
    }
    if (!spring) {
      pivot.position.setScalar(0)
      spring = new WiggleSpring(tip, { stiffness: w * w, damping: damping * w })
      spring.update(dt)
    }
    pivot.position.set(goal.x, 0, goal.y)
    spring.update(dt)
    dir.set(0, 1, 0).applyQuaternion(tip.quaternion)
    if (!(dir.y > 0.05)) return
    blend = Math.min(0.72, blend + dt * 5)
    result.x = lerp(result.x, goal.x + dir.x / dir.y, blend)
    result.y = lerp(result.y, goal.y + dir.z / dir.y, blend)
  }
}

// Both weighted FBX joints are direct children of spine003. Use its bind
// transform, not centimetre assumptions or the actor's current heading.
export function bustMotion(spine: T.Bone, look?: Look) {
  const bind = new T.Matrix3().setFromMatrix4(spine.matrixWorld).invert()
  const restQ = spine.getWorldQuaternion(new T.Quaternion()),
    inverse = new T.Quaternion()
  const origin = new V(),
    forward = new V(),
    direction = new T.Quaternion()
  const fit=controls(look)
  const support=look ? 1-(.16+.32*fit.upperFit)*pressure(fit.upperCut) : 1
  const tracks = ['L', 'R'].flatMap((side, i) => {
    const bone = spine.children.find((b) => b.name === 'tits_' + side)
    if (!bone) return []
    const sign = i ? -1 : 1,
      master = proportion(look?.chest)
    const value=sideSize(i ? look?.chestRight : look?.chestLeft)
    const trim=Math.min(1,value), mass=extra(value)
    const size = 0.68 * master + 0.32 * trim
    const rest = bone.position
      .clone()
      .add(new V(sign * 0.003, -0.002, 0.004).multiplyScalar(size).applyMatrix3(bind))
    // Higher settings still affect inertia, but not the resting joint offset.
    rest.add(new V(sign*.002,-.006,.003).multiplyScalar(extra(settledSize(value))).applyMatrix3(bind))
    const point = rest.clone().add(new V(0, -0.024, 0.084).applyMatrix3(bind))
    const w = 32 - 4 * size - 4.5*mass, damping=1.06-.18*mass,
      swing = lever(w,damping)
    const previous = new V(),
      velocity = new V(),
      acceleration = new V(),
      position = new V(),
      speed = new V()
    const goal = new V(),
      offset = new V(),
      rate = new V(),
      out = new V()
    return [
      (dt: number, clockDt: number, strength: number) => {
        position.copy(point).applyMatrix4(spine.matrixWorld).sub(origin)
        if (dt) {
          speed
            .subVectors(position, previous)
            .multiplyScalar(1 / dt)
            .add(forward)
          // Limit the velocity change (impulse), not acceleration: a one-frame
          // brake or landing must deliver the same kick at 30 and 144 Hz.
          acceleration.subVectors(velocity, speed).applyQuaternion(inverse)
          velocity.copy(speed)
          const { x, y, z } = acceleration
          goal
            .set(clamp(x, -0.65, 0.65) / 10, clamp(y, -1.45, 1.45) / 17, clamp(z + 0.23 * y, -0.84, 0.84) / 13)
            .divideScalar(dt)
          const count = Math.ceil(dt * 240),
            h = dt / count
          for (let k = 0; k < count; k++) {
            rate
              .addScaledVector(rate, -damping * w * h)
              .addScaledVector(goal, w * w * h)
              .addScaledVector(offset, -w * w * h)
            offset.addScaledVector(rate, h)
          }
          out.copy(offset)
          swing(dt, clockDt, goal, out)
          out.set(0.009 * Math.tanh(out.x), 0.019 * Math.tanh(out.y), 0.012 * Math.tanh(out.z))
          out.multiplyScalar(support * strength * (1 + 0.14 * size + .64*mass)).applyMatrix3(bind)
        } else {
          velocity.copy(forward)
          rate.setScalar(0)
          offset.setScalar(0)
          out.setScalar(0)
          swing(0, 0, goal, out)
        }
        previous.copy(position)
        bone.position.copy(rest).add(out)
      },
    ]
  })
  let last = 0
  return (root: T.Object3D, dt: number, speed: number, strength: number) => {
    // Horizontal travel may be absent (preview) or quantised (network). Use
    // running speed and actual heading, retaining the jump's world height.
    root.getWorldPosition(origin).y = 0
    forward.set(0, 0, speed).applyQuaternion(root.getWorldQuaternion(direction))
    spine.getWorldQuaternion(inverse).invert().premultiply(restQ)
    const now = Date.now()
    for (const step of tracks) step(strength ? dt : 0, (now - last) / 1000, strength)
    last = now
  }
}