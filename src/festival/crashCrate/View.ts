import * as T from 'three'
import { clink, shatter, tone } from '../../core/Sound'
import { clamp } from '../../core/MathUtils'
import type { Arena } from '../Contracts'
import { deck } from './Deck'
import {Carrier} from './Carrier'
import { crate, bottles, fragments } from './Models'
import { bottles as load, Head, row, seats, Slot, water, Hz, type Setup } from './Rules'

export function view(a: Arena, setup: Setup, me: number) {
  const { scene, camera, link } = a,
    n = seats(setup)
  const stage = deck(a, setup),
    carts = Array.from({ length: n }, (_, i) =>
      crate(scene, i, i === me, link?.players[i]?.name ?? ['Aki', 'Kerttu', 'Kalle', 'Sini'][i]),
    )
  const runners=Array.from({length:n},(_,i)=>new Carrier(a,i))
  const glass = bottles(scene, n * load),
    chips = fragments(scene),
    o = new T.Object3D()
  const p = new T.Vector3(),
    q = new T.Quaternion(),
    focus = new T.Vector3(),
    look = new T.Vector3()
  const last = Array.from({ length: n * load }, () => new T.Vector3(0, -99, 0))
  glass.count = 0
  for (const c of carts) c.root.visible = c.tag.visible = false
  let current: Float32Array | undefined,
    previous: Float32Array | undefined,
    phase = 0,
    interval = 0,
    shake = 0
  camera.fov = 43
  camera.position.set(0, 19, 14)
  camera.lookAt(0, 0, 0)
  camera.updateProjectionMatrix()
  function place(obj: T.Object3D, k: number, s: Float32Array, t: number) {
    obj.position.fromArray(s, k)
    obj.quaternion.fromArray(s, k + 3)
    if (previous && t < 1 && previous[k + 1] > -50) {
      obj.position.lerp(p.fromArray(previous, k), 1 - t)
      obj.quaternion.slerp(q.fromArray(previous, k + 3), 1 - t)
    }
  }
  function draw(s: Float32Array, dt: number) {
    const tick = s[Head.Tick],
      radius = s[Head.Radius],
      first = !current
    if (current !== s) {
      previous = current
      current = s
      phase = 0
      if (previous) {
        interval = me ? clamp((tick - previous[Head.Tick]) / Hz, 0.035, 0.13) : 0
        if (previous[Head.Clinks] !== s[Head.Clinks]) clink(0.65)
        if (previous[Head.Breaks] !== s[Head.Breaks]) shatter()
        if (previous[Head.Hits] !== s[Head.Hits]) tone(102, 0.16, 0, 0.074)
        if (previous[row(me) + Slot.Held] > s[row(me) + Slot.Held]) shake = 0.125
        if (previous[row(me) + Slot.Boost] < s[row(me) + Slot.Boost]) tone(335, 0.13)
        if (previous[Head.Tick] < 0 && tick >= 0) tone(760, 0.24)
      }
    }
    phase += dt
    const t = interval ? Math.min(1, phase / interval) : 1
    stage.update(radius)
    let visible = 0
    for (let i = 0; i < n; i++) {
      const { root, tag } = carts[i],
        k = row(i) + Slot.Pose
      root.visible = s[k + 1] > water - 0.38
      tag.visible = !s[row(i) + Slot.Out]
      if (root.visible) place(root, k, s, t)
      runners[i].draw(root,s,dt)
      for (let j = 0; j < load; j++) {
        const h = k + 7 * (j + 1),
          old = last[i * load + j]
        if (s[h + 1] < water - 0.4) {
          if (old.y > -0.35 && root.visible && tag.visible) chips.burst(old)
          old.y = -99
          continue
        }
        place(o, h, s, t)
        runners[i].bottle(o,j,dt)
        o.updateMatrix()
        old.copy(o.position)
        glass.setMatrixAt(visible++, o.matrix)
      }
    }
    glass.count = visible
    glass.instanceMatrix.needsUpdate = true
    chips.update(dt)
    const own = carts[me],
      follow = carts.slice(0, setup.humans).find((c) => c.tag.visible)
    const subject = own.tag.visible ? own : (follow ?? carts.find(c=>c.tag.visible) ?? own)
    // Fixed north, no yaw drift. See further into the ring when hugging its edge.
    const zoom = tick < 0 ? clamp(1 + tick / Hz, 0, 1) : 1
    const scale = clamp((radius - 4) / 8, 0, 1),
      dist = (11.5 + 7 * zoom + 2 * scale) / Math.min(1, Math.sqrt(camera.aspect))
    look.copy(subject.root.position)
    look.y = 1.15
    look.multiplyScalar(Math.max(0, 1 - (3.1 * zoom) / (look.length() || 1)))
    focus.lerp(look, first ? 1 : 1 - Math.exp(-11 * dt))
    shake = Math.max(0, shake - dt)
    camera.position.set(
      focus.x + shake * Math.sin(tick * 1.7),
      dist * (0.7 + zoom * 0.105),
      focus.z + dist * (0.715 - zoom * 0.12),
    )
    camera.lookAt(focus)
    camera.updateMatrixWorld()
    carts.forEach((c, i) => {
      if (c.tag.visible) c.update(s[row(i) + Slot.Held], camera, !!s[row(i) + Slot.Boost])
    })
  }
  return { draw, dispose(){runners.forEach(r=>r.dispose());stage.dispose()} }
}
