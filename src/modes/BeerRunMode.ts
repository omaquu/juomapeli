import R from '@dimforge/rapier3d-compat'
import { clamp } from '../core/MathUtils'
import type { Pose } from '../core/Types'
import { BaseMode, dt } from './BaseMode'

type Bottle = { body: R.RigidBody; state: 'held' | 'flying' | 'broken' }
const bottle = () => R.ColliderDesc.cylinder(0.115, 0.043).setFriction(0.18).setRestitution(0.08).setMass(0.42)

// Integrate loose glass in the moving reference frame of the crate. This keeps
// jumps, changes of heading and checkpoint teleports from firing all 24 bottles
// through the walls. Only ejected glass belongs to the terrain solver.
export class BeerRunMode extends BaseMode {
  private tray = new R.World({ x: 0, y: -9.81, z: 0 })
  private bottles: Bottle[] = []
  private race: R.World
  private vx = 0
  private vz = 0
  private stride = 0
  private nextSound = 0
  private held = 24
  protected override continuousSprint = true
  constructor(race: R.World) {
    super()
    this.race = race
    this.pace = 5.45
    this.load = 1.1
    this.tray.timestep = dt
    const wall = (x: number, y: number, z: number, w: number, h: number, d: number) =>
      this.tray.createCollider(
        R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
          .setTranslation(x, y, z)
          .setFriction(0.19),
      )
    wall(0, -0.102, 0, 0.64, 0.024, 0.44)
    for (const side of [-1, 1]) {
      wall(0.31 * side, 0, 0, 0.02, 0.22, 0.44)
      wall(0, 0, 0.21 * side, 0.6, 0.22, 0.02)
    }
    for (let i = 0; i < 24; i++) {
      const x = ((i % 6) - 2.5) * 0.097,
        z = (Math.floor(i / 6) - 1.5) * 0.096
      const body = this.tray.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, 0.026, z)
          .setLinearDamping(1.15)
          .setAngularDamping(3.2)
          .setCanSleep(false),
      )
      this.tray.createCollider(bottle(), body)
      this.bottles.push({ body, state: 'held' })
    }
  }
  private worldPose(p: Pose, b: R.RigidBody) {
    const t = b.translation(),
      q = b.rotation(),
      s = Math.sin(p.yaw),
      c = Math.cos(p.yaw)
    const h = Math.sin(p.yaw / 2),
      k = Math.cos(p.yaw / 2)
    // Match BeerCrate.case's YXZ transform, including the tipped tray.
    const onBack = p.climbing && !p.down
    const tilt = p.down ? 0.84 : 0,
      elevation = p.down ? 0.15 : onBack ? 1.21 : p.crawl ? 0.33 : 1.04
    const forward = (onBack ? -0.39 : 0.47) + t.z * Math.cos(tilt) + t.y * Math.sin(tilt)
    const pos = {
      x: p.x + t.x * c + forward * s,
      y: p.y + elevation + t.y * Math.cos(tilt) - t.z * Math.sin(tilt),
      z: p.z + forward * c - t.x * s,
    }
    const a = Math.cos(tilt / 2),
      b0 = Math.sin(tilt / 2)
    const x = a * q.x + b0 * q.w,
      y = a * q.y - b0 * q.z,
      z = a * q.z + b0 * q.y,
      w = a * q.w - b0 * q.x
    const rot = { x: k * x + h * z, y: k * y + h * w, z: k * z - h * x, w: k * w - h * y }
    return { pos, rot }
  }
  spill(p: Pose, vx: number, vz: number, single = false) {
    // The greater the impact, the more of the outer row clears the rail.
    let count = single ? 1 : clamp(Math.round(1.1 * Math.hypot(vx, vz) + 2 * Math.abs(p.balance)), 3, 10)
    const order = this.bottles
      .filter((b) => b.state === 'held')
      .sort((a, b) => {
        const t = a.body.translation(),
          u = b.body.translation()
        return (u.x - t.x) * p.balance + u.z - t.z
      })
    for (const b of order) {
      if (!count--) break
      const { pos, rot } = this.worldPose(p, b.body)
      this.tray.removeRigidBody(b.body)
      const angle = single ? p.yaw + (this.held % 2 ? 1.2 : -1.2) : count * 2.4
      b.body = this.race.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(pos.x, pos.y, pos.z)
          .setRotation(rot)
          .setCcdEnabled(true)
          .setLinvel(
            vx * 0.65 + 1.9 * Math.sin(angle),
            single ? 3.2 : 1.2 + 0.22 * count,
            vz * 0.65 + 1.9 * Math.cos(angle),
          )
          .setAngvel({ x: 8 * Math.cos(angle), y: 4, z: 9 * Math.sin(angle) }),
      )
      this.race.createCollider(bottle().setCollisionGroups(0x80001), b.body)
      b.state = 'flying'
      this.held--
    }
  }
  override recover(p: Pose) {
    super.recover(p)
    this.vx = this.vz = this.stride = 0
    p.risk = 0
  }
  private rattle(p: Pose, vx: number, vz: number, landing: number, lateral: number, acceleration: number) {
    if (p.down || !this.held) {
      p.risk = 0
      return 0
    }
    // Measure the load, not the sprint button. Free running is safe; braking,
    // lateral acceleration and hard landings add to accumulated vibration.
    const speed = Math.min(p.speed, Math.hypot(vx, vz))
    const over = clamp((speed - 5.85) / 1.65, 0, 1.5)
    const jerk = clamp((acceleration - 9) / 6, 0, 2)
    const turn = clamp(Math.abs(lateral) / 12, 0, 1) * Math.min(speed / 4, 1)
    const shock = clamp((landing - 4.5) * 0.08, 0, 0.3) + Math.max(0, landing - 7.3) * 0.26
    const load = over * 0.55 + jerk * 0.45 + turn * 0.76
    // Let ordinary landings settle before the next jump, even on adjacent lakes.
    const settle = load > 0.2 ? (over ? 0.05 : 0.14) : speed > 1 ? 0.55 : 0.8
    p.risk = clamp((p.risk ?? 0) + shock + (load - settle) * dt, 0, 1)
    if (!p.air) this.stride += speed * dt
    const beat = this.stride > (over > 0 ? 1.6 : 2.35)
    if (beat) this.stride = 0
    if (p.time >= this.nextSound && (beat || shock > 0 || jerk > 0.5 || turn > 0.55 || p.risk === 1)) {
      p.clink = (p.clink ?? 0) + 1
      this.nextSound = p.time + 0.16
    }
    if (p.risk === 1) {
      this.spill(p, vx, vz, true)
      p.risk = 0.28
    }
    // Each footstrike delivers a short alternating impulse to the tray.
    return beat ? ((p.clink ?? 0) % 2 ? 1 : -1) * Math.min(5, speed * 0.65) : 0
  }
  step(p: Pose, vx: number, vz: number, landing = 0) {
    const s = Math.sin(p.yaw),
      c = Math.cos(p.yaw)
    const ax = (this.vx - vx) / dt,
      az = (this.vz - vz) / dt
    const lateral = c * ax - s * az
    const strike = this.rattle(p, vx, vz, landing, lateral, Math.hypot(ax, az))
    this.vx = vx
    this.vz = vz
    this.tray.gravity = {
      x: clamp(lateral * 0.22 + strike - 2 * p.balance, -5, 5),
      y: p.air ? -2.8 : -9.81 - Math.min(landing * 1.8, 18),
      z: clamp((s * ax + c * az) * 0.22, -5, 5),
    }
    this.tray.step()
    this.resolveImpacts(p)
  }
  get inFlight() {
    return this.bottles.some((b) => b.state === 'flying')
  }
  resolveImpacts(p: Pose) {
    for (const b of this.bottles) {
      if (b.state !== 'flying') continue
      const collider = b.body.collider(0)
      let hit = b.body.translation().y < -0.4
      this.race.contactPairsWith(collider, (other) => {
        this.race.contactPair(collider, other, (manifold) => {
          if (manifold.numSolverContacts() > 0) hit = true
        })
      })
      if (hit) {
        this.race.removeRigidBody(b.body)
        b.state = 'broken'
        p.broken++
      }
    }
  }
  write(p: Pose, out: Float32Array) {
    let i = 0
    for (const { body, state } of this.bottles) {
      if (state === 'broken') {
        out.fill(0, i, i + 7)
        out[i + 1] = -100
        out[i + 6] = 1
        i += 7
        continue
      }
      const { pos, rot } =
        state === 'held' ? this.worldPose(p, body) : { pos: body.translation(), rot: body.rotation() }
      out[i++] = pos.x
      out[i++] = pos.y
      out[i++] = pos.z
      out[i++] = rot.x
      out[i++] = rot.y
      out[i++] = rot.z
      out[i++] = rot.w
    }
  }
  override dispose() {
    this.tray.free()
  }
}
