import * as T from 'three'
import { AnimeCharacter } from '../../entities/AnimeCharacter'
import type { Arena } from '../Contracts'
import { Art, arrow, group, shadow, V } from './art'

export { random } from './course'
export const clamp = T.MathUtils.clamp
export const dir = (x: number, z: number) =>
  ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][(Math.round((Math.atan2(x, -z) * 4) / Math.PI) + 8) % 8]
export class Play {
  art = new Art()
  root: T.Group
  player: T.Group
  actor: AnimeCharacter
  p: T.Vector3
  target: T.Group
  pointer: T.Group
  ground: T.Mesh
  time = 0
  done = false
  yaw = Math.PI
  speed = 0
  roll = 0
  pitch = 0
  carry = false
  dx = 0
  dz = 0
  slow = false
  action = false
  swimming = false
  private focus = new V()
  private aim = new V()
  private first = true
  constructor(public a: Arena) {
    this.root = group(a.scene)
    this.player = group(this.root)
    this.player.name = 'quest-player'
    this.p = this.player.position
    this.actor = new AnimeCharacter({ ...a.look, kitMask: 3 })
    this.player.add(this.actor.root)
    this.ground = shadow(this.root, 0, 0, 0.53, 0.35)
    this.pointer = arrow(this.root)
    this.pointer.visible = false
    this.target = group(this.root)
    this.target.name = 'quest-target'
    Object.assign(a.camera, { near: 0.05, far: 135, fov: 51 })
    a.camera.updateProjectionMatrix()
  }
  light(sky: number, fog: number, far: number, sun = 0xffeed0, fill = 0xffd6c1) {
    const scene = this.a.scene
    scene.background = new T.Color(sky)
    scene.fog = new T.Fog(fog, far * 0.24, far)
    const key = new T.DirectionalLight(sun, 2.32)
    key.position.set(-6, 10, 4)
    const rim = new T.DirectionalLight(0xffefd7, 0.85)
    rim.position.set(1, 3, -7)
    this.root.add(new T.HemisphereLight(0xe4f6ff, fill, 1.65), key, rim)
  }
  input(dt: number) {
    this.time += dt
    const k = this.a.keys,
      held = (a: string, b: string) => Number(k.has(a) || k.has(b))
    const x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
      z = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp')
    const l = Math.max(1, Math.hypot(x, z))
    this.dx = x / l
    this.dz = z / l
    this.slow = !!held('ShiftLeft', 'ShiftRight')
    this.action = this.a.taps.has('Space') || this.a.taps.has('KeyE')
  }
  point() {
    const x = this.target.position.x - this.p.x,
      z = this.target.position.z - this.p.z,
      d = Math.hypot(x, z)
    this.pointer.visible = d > 1.3
    this.pointer.position.set(
      this.p.x + (1.12 * x) / (d || 1),
      this.p.y + 0.12 + Math.sin(this.time * 5) * 0.045,
      this.p.z + (1.12 * z) / (d || 1),
    )
    this.pointer.rotation.y = Math.atan2(-x, -z)
    return `${dir(x, z)} ${Math.ceil(d)} m`
  }
  pose(dt: number, vx: number, vz: number) {
    this.speed = Math.hypot(vx, vz)
    if (this.speed > 0.1) {
      const da = Math.atan2(vx, vz) - this.yaw
      this.yaw += Math.atan2(Math.sin(da), Math.cos(da)) * (1 - Math.exp(-17 * dt))
    }
    this.player.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ')
    this.ground.position.set(this.p.x, 0.018, this.p.z)
    this.actor.update(
      dt,
      {
        ...this.p,
        soaked: this.swimming,
        weather: this.a.activity==='hunt'?this.a.weather:'clear',
        yaw: this.yaw,
        speed: this.swimming ? Math.max(1.5, this.speed) : this.speed,
        air: false,
        down: false,
        mud: false,
        balance: 0,
        crawl: this.swimming,
        boost: 0,
        broken: 0,
        getup: 0,
        time: this.time,
        out: false,
        finished: false,
      },
      this.carry ? 'beer' : 'runner',
    )
  }
  camera(dt: number, height: number, back: number, lead: number, focusY = 0.7, followX = 1) {
    const c = this.a.camera,
      p = this.p
    this.aim.set(p.x * followX, p.y + focusY, p.z - lead)
    this.focus.lerp(this.aim, this.first ? 1 : 1 - Math.exp(-12 * dt))
    this.first = false
    const widen = clamp(0.95 / c.aspect, 1, 1.58)
    c.position.copy(this.focus)
    c.position.y += height * widen
    c.position.z += back * widen
    c.lookAt(this.focus)
  }
  end(score: number, text: string, sips = 1) {
    if (this.done) return
    this.done = true
    const points = Math.max(0, Math.round(score))
    this.a.finish(points, `${points} p · ${text}`, sips)
  }
  dispose() {
    this.actor.dispose()
  }
}