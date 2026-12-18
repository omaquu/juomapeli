import * as T from 'three'
import { panel } from './Pins'
import type { Command, Drive } from './SimpleCloth'
import type { Look, Pose } from '../../../core/Types'
let worker: Worker | undefined,
  serial = 0
const clients = new Map<number, (result: Float32Array) => void>()
function send(m: Command, transfer: Transferable[] = []) {
  if (!worker) {
    worker = new Worker(new URL('./ClothWorker.ts', import.meta.url), { type: 'module', name: 'three-simplecloth' })
    worker.onmessage = ({ data }) => clients.get(data.id)?.(data.buffer)
  }
  worker.postMessage(m, transfer)
}
function bind(mesh: T.SkinnedMesh, look: Look) {
  const id = ++serial,
    { data, inverse } = panel(mesh, look),
    g = mesh.geometry
  const position = g.attributes.position as T.BufferAttribute
  const rest = new Float32Array(position.array),
    v = new T.Vector3()
  position.setUsage(T.DynamicDrawUsage)
  let ready: Float32Array | undefined = new Float32Array(rest.length),
    elapsed = 0,
    skip = false
  const impulse = new Float32Array(30)
  const stats = (mesh.userData.cloth = { name: 'three-simplecloth', frames: 0, max: 0 })
  function apply(buffer?: Float32Array) {
    if (!buffer) position.array.set(rest)
    else {
      let peak = 0
      for (let i = 0; i < buffer.length; i += 3) {
        v.fromArray(buffer, i)
        peak = Math.max(peak, v.lengthSq())
        v.applyMatrix3(inverse)
        position.array[i] = rest[i] + v.x
        position.array[i + 1] = rest[i + 1] + v.y
        position.array[i + 2] = rest[i + 2] + v.z
      }
      stats.max = Math.sqrt(peak)
      stats.frames++
    }
    position.needsUpdate = true
  }
  clients.set(id, (b) => {
    if (!skip) apply(b)
    ready = b
  })
  send(
    { id, init: data },
    Object.values(data).map((a) => a.buffer),
  )
  function detach() {
    g.removeEventListener('dispose', detach)
    if (clients.delete(id)) send({ id, drop: true })
  }
  g.addEventListener('dispose', detach)
  return (d: Drive) => {
    if (d.reset) {
      skip = true
      elapsed = 0
      apply()
      stats.max = 0
      detach()
      return false
    }
    elapsed += d.dt
    // Account for *all* samples between worker replies, not just the last
    // sample of a landing or the last sub-frame on a high refresh display.
    for (let i = 0; i < impulse.length; i++) impulse[i] += d.push[i] * d.dt
    if (ready && elapsed >= 1 / 62) {
      const buffer = ready
      ready = undefined
      for (let i = 0; i < impulse.length; i++) impulse[i] /= elapsed
      send({ id, tick: { ...d, dt: elapsed, push: impulse }, buffer }, [buffer.buffer])
      impulse.fill(0)
      elapsed = 0
    }
    return true
  }
}
// Sample just the driver bones. The animation skeleton and its world-space
// translation stay on the renderer; the worker receives local acceleration.
export function clothRig(model: T.Group, joints: T.Object3D[], look: Look) {
  const panels: T.SkinnedMesh[] = []
  model.traverse((o) => {
    if (o instanceof T.SkinnedMesh && o.visible && o.userData.kitPart && o.userData.kitPart !== 'skin') panels.push(o)
  })
  const anchors = [1, 0, 4, 6, 8, 10, 13, 14, 11, 12].map((i) => ({
    bone: joints[i],
    last: new T.Vector3(),
    velocity: new T.Vector3(),
    filtered: new T.Vector3(),
  }))
  const p = new T.Vector3(),
    v = new T.Vector3(),
    q = new T.Quaternion(),
    root = new T.Vector3(),
    past = new T.Vector3()
  const push = new Float32Array(anchors.length * 3)
  let first = true,
    down = false,
    handlers: ReturnType<typeof bind>[] = []
  return (dt: number, pose: Pose) => {
    const strength = T.MathUtils.clamp(look.motion ?? 0.65, 0, 1)
    // Motion.ts also supplies a speed-dependent wind shape. Do not leave
    // this or a residual ripple playing when the motion slider is at zero.
    for (const panel of panels) {
      const m = panel.morphTargetInfluences
      if (m && m.length > 1) m[1] *= strength
      if (m && m.length > 2) m[2] *= strength
    }
    model.parent!.getWorldPosition(root)
    model.parent!.getWorldQuaternion(q).invert()
    const reset =
      first ||
      !(dt > 0 && dt <= 0.12) ||
      root.distanceToSquared(past) > Math.max(0.25, (dt * 13) ** 2) ||
      down !== pose.down ||
      !strength
    first = false
    past.copy(root)
    down = pose.down
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i]
      if (i === 1) joints[7].getWorldPosition(p).lerp(joints[9].getWorldPosition(v), 0.5)
      else a.bone.getWorldPosition(p)
      p.sub(root).applyQuaternion(q)
      p.y += root.y
      v.copy(p)
        .sub(a.last)
        .multiplyScalar(reset ? 0 : 1 / dt)
        .clampLength(0, 5)
      a.last.copy(p)
      p.copy(a.velocity)
        .sub(v)
        .multiplyScalar(reset ? 0 : 1 / dt)
        .clampLength(0, 36)
      a.velocity.copy(v)
      if (reset) a.filtered.setScalar(0)
      else a.filtered.lerp(p, 1 - Math.exp(-dt * 47))
      a.filtered.toArray(push, i * 3)
    }
    if (!handlers.length && !reset) handlers = panels.map((o) => bind(o, look))
    const wind = pose.weather === 'storm' ? 13 : pose.weather === 'wind' ? 9 : 1.4
    const drive = { dt, push, wind, speed: Math.min(10, pose.speed || 0), strength, reset }
    for (const handle of handlers) handle(drive)
    if (reset) handlers = []
  }
}