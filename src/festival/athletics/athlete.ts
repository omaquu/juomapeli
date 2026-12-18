import * as T from 'three'
import type { Look, Pose } from '../../core/Types'
import { AnimeCharacter } from '../../entities/AnimeCharacter'
const { sin, PI } = Math,
  { smoothstep, lerp } = T.MathUtils
export class Runner {
  actor: AnimeCharacter
  shadow = new T.Mesh(
    new T.CircleGeometry(1, 28),
    new T.MeshBasicMaterial({ color: 0x391b3b, transparent: true, opacity: 0.25, depthWrite: false }),
  )
  pose: Pose = {
    x: 0,
    y: 0,
    z: 0,
    yaw: PI / 2,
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
  private rig = new Float32Array(77)
  private q = new T.Quaternion()
  private e = new T.Euler()
  constructor(scene: T.Object3D, look: Look) {
    this.actor = new AnimeCharacter({ ...look, kitMask: 3 })
    this.pose.weather = scene.userData.weather
    this.shadow.rotation.x = -PI / 2
    scene.add(this.actor.root, this.shadow)
  }
  // Send a pose through the same world-space joint interface as the ragdoll.
  // Both source skeletons map their local bone axes in AthleteRig.fall().
  private joint(i: number, x: number, z = 0) {
    this.q.setFromEuler(this.e.set(x, this.pose.yaw, z, 'YXZ')).toArray(this.rig, 7 * i + 3)
  }
  private stunt(high: boolean, u: number, fall: number) {
    const p = this.pose,
      turn = smoothstep(u, 0, 0.37),
      tuck = smoothstep(u, 0.29, 0.88)
    let pitch = 0,
      hip = 0.94
    if (fall) {
      pitch = fall * 1.52
      hip = lerp(0.94, 0.21, fall)
    } else if (high) {
      p.yaw -= PI * turn
      pitch = -1.52 * turn - 0.19 * sin(PI * u)
    } else pitch = -0.24 * sin(PI * u) + 0.53 * tuck
    this.rig.set([p.x, p.y + hip, p.z])
    this.joint(0, pitch)
    this.joint(1, pitch)
    this.joint(2, pitch + (high ? 0.34 * tuck : -0.18 * tuck))
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        k = i * 2
      if (fall) {
        this.joint(3 + k, -0.72 * fall, s * 0.54)
        this.joint(4 + k, -1.48 * fall, s * 0.34)
        this.joint(7 + k, pitch - 0.22 * fall, s * 0.24)
        this.joint(8 + k, pitch + 0.3 * fall, s * 0.14)
      } else if (high) {
        this.joint(3 + k, -2.62 + 1.5 * tuck, s * 0.9)
        this.joint(4 + k, -2.85 + 0.9 * tuck, s * 0.56)
        this.joint(7 + k, lerp(i ? -0.81 : 0.18, -1.96, turn), s * 0.1)
        this.joint(8 + k, lerp(1, -1.18, turn) - 0.95 * tuck, s * 0.1)
      } else {
        this.joint(3 + k, -2.56 + 1.78 * tuck, s * 0.42)
        this.joint(4 + k, -2.86 + 1.75 * tuck, s * 0.3)
        this.joint(7 + k, lerp(i ? -1.26 : 0.19, -1.33, tuck), s * 0.12)
        this.joint(8 + k, lerp(i ? 0.29 : 1.55, -0.49, tuck), s * 0.11)
      }
    }
  }
  draw(dt: number, x: number, speed: number, z = 0, roll = 0, fall = 0, u = -1, high = false, y = 0, floor = 0) {
    const p = this.pose,
      root = this.actor.root,
      stunt = u >= 0 || fall > 0
    Object.assign(p, { x, y, z, speed, yaw: PI / 2, air: u >= 0, down: stunt, balance: roll * 4, time: p.time + dt })
    if (stunt) this.stunt(high, u, fall)
    root.position.set(x, y, z)
    root.rotation.set(0, p.yaw, roll, 'YXZ')
    this.actor.update(dt, p, 'runner', stunt ? this.rig : undefined)
    this.shadow.position.set(x + 0.1, floor + 0.024, z - 0.05)
    this.shadow.scale.set(stunt ? 0.95 : 0.53, 0.265, 1)
    this.shadow.material.opacity = 0.29 - 0.1 * Math.max(0, y)
  }
  dispose() {
    this.actor.dispose()
  }
}