import * as T from 'three'
import type { Look } from '../../core/Types'
import { hairWiggle } from './HairWiggle'

const { smoothstep, clamp, lerp } = T.MathUtils
export function hairSpring(head: T.Group, g: T.BufferGeometry, look: Look) {
  const p = g.getAttribute('position') as T.BufferAttribute
  const rest = p.array.slice(),
    flow: number[] = []
  const f = look.body === 'female',
    scale = f ? 1 : 0.8
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / scale,
      y = (p.getY(i) - (f ? 0.033 : 0.01)) / scale,
      z = (p.getZ(i) + 0.022) / scale
    // Flex the exposed ridges of cropped cuts, not the scalp underneath.
    const loft = Math.hypot(x, y * 0.95, z * 0.89)
    const tuft = 0.215 * smoothstep(loft, 0.109, 0.148)
    const fringe = smoothstep(z, 0.05, 0.105) * (1 - smoothstep(y, -0.024, 0.069))
    const fall = 0.32 * smoothstep(-y, 0, 0.115) + 0.68 * smoothstep(-y, 0.105, 0.283)
    const weight = Math.max(tuft, 0.32 * fringe, fall)
    // Hold the fitted temple and nape close to the scalp. Fade out at the
    // ponytail, below the hairline and toward the loose fringe.
    const root = f ? smoothstep(y, -0.153, -0.108) * (1 - smoothstep(y, -0.008, 0.063)) *
      (1 - smoothstep(Math.abs(x), 0.105, 0.137)) * smoothstep(z, -0.152, -0.113) *
      (1 - smoothstep(z, 0.061, 0.098)) * Math.max(smoothstep(Math.abs(x), 0.043, 0.068), 1 - smoothstep(z, -0.039, -0.006)) : 0
    // A close crown follows the head, not the free ends. Damp gusts near
    // the skull while retaining a little motion even on compact cuts.
    const contact = smoothstep(y, -.115, -.025) * (1 - smoothstep(loft, .123, .16))
    const free = (look.hat ? smoothstep(-y, 0.054, 0.102) : 1) * (1 - 0.972 * root) * (1 - .974 * contact)
    if (!weight || !free) continue
    const side = clamp(x / 0.116, -1, 1)
    const delay = smoothstep(-y + side * 0.021, 0.041, 0.245)
    flow.push(i, weight * free, delay, side, fringe, 0.022 - 0.014 * smoothstep(-z, 0.01, 0.075))
  }
  p.setUsage(T.DynamicDrawUsage)
  g.boundingSphere!.radius += 0.115
  const rig = hairWiggle(),
    { mid, tip } = rig
  g.addEventListener('dispose', rig.dispose)
  const prev = new T.Vector3(),
    velocity = new T.Vector3(),
    position = new T.Vector3()
  const delta = new T.Vector3(),
    target = new T.Vector3(),
    inverse = new T.Quaternion()
  let previousTime = -1,
    displaced = false
  function reset() {
    velocity.setScalar(0)
    rig.reset()
    if (displaced) {
      p.array.set(rest)
      p.needsUpdate = true
      displaced = false
    }
  }
  return (time: number, dt: number, run: number) => {
    const motion = clamp(look.hairMotion ?? 0.65, 0, 1)
    if (!motion || !flow.length) {
      if (displaced) reset()
      previousTime = -1
      return
    }
    if (time === previousTime) return
    head.updateWorldMatrix(true, false)
    position.set(0, 0, -0.13).applyMatrix4(head.matrixWorld)
    delta.subVectors(position, prev)
    const discontinuity =
      previousTime < 0 ||
      time < previousTime ||
      time - previousTime > 0.2 ||
      !(dt > 0 && dt <= 0.2) ||
      delta.lengthSq() > 1 ||
      !Number.isFinite(time + run)
    previousTime = time
    prev.copy(position)
    if (discontinuity) return reset()
    inverse.setFromRotationMatrix(rotation.extractRotation(head.matrixWorld)).invert()
    delta.divideScalar(Math.max(dt, 0.001))
    target.subVectors(velocity, delta).applyQuaternion(inverse).multiplyScalar(0.021).clampLength(0, 0.057)
    velocity.lerp(delta, 1 - Math.exp(-dt * 10))
    // Kumpukuume cloth: absolute wind phase and a pulsing pressure sample
    // shared by all locks. The occiput adds inertia even at zero run speed.
    const pressure = clamp(run, 0, 1) * (0.9 + 0.1 * Math.sin(7.7 * time))
    const phase = 24 * time + 0.74 * Math.sin(5.2 * time)
    target.x += 0.014 * Math.sin(3.8 * time) + 0.006 * Math.sin(6.6 * time) + pressure * 0.041 * Math.sin(phase * 0.4)
    target.y += 0.006 * Math.sin(5.2 * time) + pressure * (0.026 + 0.02 * Math.sin(phase * 0.78))
    target.z -= 0.006 * Math.sin(4.8 * time) + pressure * (0.069 + 0.011 * Math.cos(phase))
    rig.update(target, dt)
    for (let j = 0; j < flow.length; j += 6) {
      const i = flow[j],
        w = flow[j + 1] * motion * scale,
        t = flow[j + 2],
        side = flow[j + 3],
        front = flow[j + 4]
      const dx = lerp(mid.x, tip.x, t),
        dy = lerp(mid.y, tip.y, t),
        dz = lerp(mid.z, tip.z, t)
      // Let the fringe lift off the brow instead of blowing through it.
      p.setXYZ(
        i,
        rest[3 * i] + w * (dx + side * dy * 0.32),
        rest[3 * i + 1] + w * (dy - side * dx * 0.36 - front * dz * 0.38),
        rest[3 * i + 2] + w * Math.min(flow[j + 5], dz * (1 - front * 1.16)),
      )
    }
    displaced = true
    p.needsUpdate = true
  }
}
const rotation = new T.Matrix4()
