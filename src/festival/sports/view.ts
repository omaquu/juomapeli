import * as T from 'three'
import type { Arena } from '../Contracts'
import { clean, bottle, mesh, shadowMaterial, skittles } from './props'
import { venue } from './venue'
import { clamp, fps, friction, launch, type Result, type Shot, type Sport } from './rules'

export function view(a: Arena, sport: Sport) {
  const { scene, camera } = a,
    root = new T.Group()
  const pins = sport === 'pins',
    curl = sport === 'curl',
    field = sport === 'throw'
  const old = { fog: scene.fog, bg: scene.background, fov: camera.fov, near: camera.near, far: camera.far }
  scene.add(root)
  const sky = curl ? '#493342' : a.weather === 'storm' ? '#9dadca' : '#8cddff'
  scene.background = new T.Color(sky)
  scene.fog = new T.Fog(sky, curl ? 12 : field ? 32 : 10, curl ? 33 : field ? 100 : 43)
  const key = new T.DirectionalLight(curl ? '#ffd88c' : '#fff4d5', 2.55)
  key.position.set(-5, 9, 4)
  root.add(key, new T.HemisphereLight('#deefff', curl ? '#f68f53' : '#ffc18a', 1.72))
  camera.near = 0.04
  camera.far = 150
  const set = venue(root, sport, a.seed)
  const pieces = pins ? skittles() : [bottle(true)]
  if (sport === 'bowling') {
    const pin = bottle(false)
    for (let i = 0; i < 10; i++) pieces.push(i ? pin.clone() : pin)
  }
  root.add(...pieces)
  const shadow = shadowMaterial(),
    plane = new T.PlaneGeometry(1, 1)
  const shadows = pieces.map(() => {
    const o = mesh(root, plane, shadow)
    o.rotation.x = -Math.PI / 2
    return o
  })
  const guide = new T.Group()
  root.add(guide)
  const white = new T.MeshBasicMaterial({ color: '#fffde6', toneMapped: false })
  const yellow = new T.MeshBasicMaterial({ color: '#ffdc32', toneMapped: false })
  const teal = new T.MeshBasicMaterial({ color: '#006c79', toneMapped: false })
  const orb = new T.SphereGeometry(1, 10, 7)
  const dots = Array.from({ length: 20 }, (_, i) => mesh(guide, orb, i % 2 ? white : yellow))
  const mark = mesh(guide, new T.RingGeometry(0.138, 0.192, 32), teal)
  mark.rotation.x = -Math.PI / 2
  const rim = mesh(guide, new T.RingGeometry(0.192, 0.225, 32), white)
  rim.rotation.x = -Math.PI / 2
  const player = pieces[0]
  const chips = Array.from({ length: 18 }, (_, i) =>
    mesh(root, new T.BoxGeometry(0.034, 0.091, 0.022), i % 3 ? yellow : white),
  )
  const burst = new T.Vector3()
  let age = 2
  function ready(s: Shot, t: number) {
    if (field && !guide.visible) first = true
    age = 2
    const { vx, vz, vy, y, speed } = launch(s)
    guide.visible = true
    set.house.position.x = s.target
    pieces.forEach((p, i) => {
      p.visible = !i
    })
    for (const p of s.rack) {
      const o = pieces[p.id]
      o.visible = true
      o.position.set(p.x, pins ? 0.296 : 0.441, p.z)
      o.quaternion.identity()
    }
    player.position.set(0, y + (curl ? 0 : 0.012 * Math.sin(3 * t)), 0)
    player.rotation.set(0, 0, curl || field ? 0 : -Math.PI / 2)
    const flight = (vy + Math.sqrt(vy * vy + 19.62 * (y - 0.15))) / 9.81
    const length = curl ? (speed * speed) / (19.62 * friction) : field ? speed * flight : pins ? 5.3 : 7.25
    const limit = curl ? Math.min(length, 7.15) : length
    for (let i = 0; i < dots.length; i++) {
      const dot = dots[i],
        u = (i + 1) / dots.length,
        dt = ((field ? u * u : u) * limit) / speed
      const x = vx * dt + 0.5 * s.wind * dt * dt,
        z = vz * dt
      const h = curl ? 0.07 : Math.max(0.06, y + vy * dt - 4.905 * dt * dt)
      dot.position.set(x, h, z)
      dot.scale.setScalar((field ? 0.04 + 0.17 * u * u : 0.039) * (1 + 0.12 * Math.sin(6 * t - i)))
      if (i === dots.length - 1) {
        mark.position.set(x, 0.03, z)
        rim.position.copy(mark.position)
      }
    }
    mark.visible = rim.visible = !field
  }
  const pos = new T.Vector3(),
    rot = new T.Quaternion()
  function replay(s: Shot, result: Result, elapsed: number) {
    guide.visible = false
    const stride = (s.rack.length + 1) * 7,
      frames = result.frames,
      end = frames.length / stride - 1
    const frame = Math.min(elapsed * fps, end),
      lerp = frame % 1
    for (let i = 0; i <= s.rack.length; i++) {
      const o = i ? pieces[s.rack[i - 1].id] : player
      const j = Math.floor(frame) * stride + 7 * i,
        k = frame === end ? j : j + stride
      o.position.fromArray(frames, j).lerp(pos.fromArray(frames, k), lerp)
      o.quaternion.fromArray(frames, j + 3).slerp(rot.fromArray(frames, k + 3), lerp)
    }
    if (!field && !curl && age > 1.5 && result.fallen.length) {
      const o = pieces[result.fallen[0]]
      if (Math.abs(o.quaternion.x) + Math.abs(o.quaternion.z) > 0.15) {
        age = 0
        burst.copy(o.position)
      }
    }
    if ((field || curl) && frame >= end && !result.foul) {
      age = 0
      burst.copy(player.position)
    }
    return frame >= end
  }
  const focus = new T.Vector3(),
    eye = new T.Vector3(),
    aim = new T.Vector3()
  let first = true
  function update(dt: number, t: number, playing: boolean) {
    set.animate(t)
    if (age < 1) age += dt
    chips.forEach((c, i) => {
      c.visible = age < 0.7
      if (!c.visible) return
      const radius = age * (1.4 + 0.22 * (i % 4))
      c.position.set(
        burst.x + radius * Math.cos(i * 2.4),
        burst.y + age * (2.1 + (i % 5) * 0.38 - 4.9 * age),
        burst.z + radius * Math.sin(i * 2.4),
      )
      c.rotation.set(i + age * 7, i * 4 + age * 6, i - age * 3)
      c.scale.setScalar(1 - age / 0.7)
    })
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i],
        o = shadows[i],
        { x, y, z } = p.position
      o.visible = p.visible && (!curl || y > 0.35) && (!pins || (Math.abs(x) < 2.9 && z > -9.25))
      o.position.set(x, 0.023, z)
      const q = p.quaternion,
        tilt = 1 - Math.abs(1 - 2 * (q.x * q.x + q.z * q.z))
      o.scale.set(0.64 + 0.55 * tilt, 0.59 + 0.14 * tilt, 1)
    }
    const p = player.position
    const distance = playing ? clamp(-p.z, 0, curl ? 6 : pins ? 4.8 : 6.7) : 0
    const fov = (field ? 54 : pins ? 40 : curl ? 41 : 39) + clamp((1.12 - camera.aspect) * 30, 0, 23)
    if (camera.fov !== fov || first) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    if (field) {
      const h = playing ? Math.max(0.5, p.y) : 1.26
      eye.set(playing ? p.x : 0.46, h + 1.05, (playing ? p.z : 0) + 3.64)
      aim.set(playing ? p.x : 0, h + (playing ? -0.24 : 0.86), (playing ? p.z : 0) - 1.4)
    } else {
      const z = curl ? 3.9 : pins ? 3 : 3.58,
        y = curl ? 3.36 : pins ? 2.54 : 2.33
      eye.set(0, y, z - distance * 0.84)
      aim.set(0, curl ? 0.24 : 0.36, (curl ? -2.4 : pins ? -2.05 : -2.7) - distance * 0.58)
    }
    const alpha = first ? 1 : 1 - Math.exp(-dt * (field ? 19 : 6))
    camera.position.lerp(eye, alpha)
    focus.lerp(aim, alpha)
    camera.lookAt(focus)
    first = false
  }
  function dispose() {
    clean(root)
    scene.background = old.bg
    scene.fog = old.fog
    camera.fov = old.fov
    camera.near = old.near
    camera.far = old.far
    camera.updateProjectionMatrix()
  }
  return { ready, replay, update, dispose, player }
}
