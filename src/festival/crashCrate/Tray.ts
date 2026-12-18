import R from '@dimforge/rapier3d-compat'
import { Bot, type Steering } from './Bot'
import { Out, bottles, width, depth, pitch, refill, water, Slot } from './Rules'

const glassMass = 0.43
export type Glass = { body: R.RigidBody; held: boolean; hidden: boolean; force: number }
export function pose(a: Float32Array, k: number, b: R.RigidBody, hidden = false) {
  const p = b.translation(),
    q = b.rotation()
  a[k] = p.x
  a[k + 1] = hidden ? -99 : p.y
  a[k + 2] = p.z
  a[k + 3] = q.x
  a[k + 4] = q.y
  a[k + 5] = q.z
  a[k + 6] = q.w
}

// Each kart is an open, low-sided, yaw-free tray. The drive accelerates the
// load with it (grip of the dividers); impacts act on the actual colliders.
export class Tray {
  body: R.RigidBody
  glass: Glass[] = []
  bot: Bot
  x: number
  z: number
  vx = 0
  vz = 0
  held = bottles
  out = Out.In
  retired = 0
  dash = 0
  boosted = 0
  stunned = 0
  falling = false
  private beforeX = 0
  private beforeZ = 0
  private disabled = false
  constructor(world: R.World, x: number, z: number, random: () => number, lookup: Map<number, Glass>) {
    this.x = x
    this.z = z
    this.bot = new Bot(random)
    this.body = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, 0.11, z)
        .enabledRotations(false, true, false)
        .setAngularDamping(3.2)
        .setCcdEnabled(true),
    )
    const rail = (ox: number, oy: number, oz: number, w: number, h: number, d: number, mass: number) =>
      world.createCollider(
        R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
          .setTranslation(ox, oy, oz)
          .setMass(mass)
          .setFriction(0.18)
          .setRestitution(0.56),
        this.body,
      )
    rail(0, 0, 0, width, 0.2, depth, 25)
    for (const s of [-1, 1]) {
      rail(s * (width / 2 - 0.05), 0.29, 0, 0.1, 0.42, depth, 1.5)
      rail(0, 0.29, s * (depth / 2 - 0.05), width - 0.2, 0.42, 0.1, 1.5)
    }
    for (let i = 0; i < bottles; i++) {
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x + ((i % 6) - 2.5) * pitch, 0.556, z + (Math.floor(i / 6) - 1.5) * pitch)
          .setAngularDamping(3.7)
          .setCcdEnabled(true),
      )
      const collider = world.createCollider(
        R.ColliderDesc.cuboid(0.151, 0.34, 0.151)
          .setMass(glassMass)
          .setRestitution(0.09)
          .setFriction(0.31)
          .setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS)
          .setContactForceEventThreshold(32),
        body,
      )
      const b = { body, held: true, hidden: false, force: 0 }
      lookup.set(collider.handle, b)
      this.glass.push(b)
    }
  }
  drive(input: Steering, grip: number, wind: number) {
    if (this.out || this.falling) return
    this.dash = Math.max(0, this.dash - 1)
    this.boosted = Math.max(0, this.boosted - 1)
    this.stunned = Math.max(0, this.stunned - 1)
    const v = this.body.linvel(),
      speed = input.brake ? 0 : this.boosted ? 16 : 9.6
    let dx = speed * input.x - v.x,
      dz = speed * input.z - v.z
    const accel = (this.stunned ? 0.04 : input.brake ? 0.98 : 0.47) * grip
    const u = Math.min(1, accel / (Math.hypot(dx, dz) || 1))
    dx = u * dx + wind
    dz *= u
    if (!this.dash && !this.stunned && input.dash && (input.x || input.z)) {
      this.dash = refill
      this.boosted = 15
      dx += input.x * 7.8
      dz += input.z * 7.8
    }
    this.beforeX = v.x + dx
    this.beforeZ = v.z + dz
    this.body.applyImpulse({ x: dx * this.body.mass(), y: 0, z: dz * this.body.mass() }, true)
    for (const g of this.glass) if (g.held) g.body.applyImpulse({ x: dx * glassMass, y: 0, z: dz * glassMass }, true)
  }
  private spill(dx: number, dz: number, shock: number) {
    // The compressed front row can shatter. The opposite lip kicks up on
    // rebound: launch those bottles without teleporting or detaching them.
    const n = Math.min(6, Math.ceil((shock - 3.1) * (this.boosted ? 0.21 : 0.47)))
    const score = (g: Glass) => {
      const p = g.body.translation()
      return (p.x - this.x) * dx + (p.z - this.z) * dz
    }
    const loaded = this.glass
      .filter((g) => g.held)
      .map((g) => ({ g, key: score(g) }))
      .sort((a, b) => a.key - b.key)
    for (let i = 0; i < Math.min(n, loaded.length); i++) {
      const g = loaded[i].g,
        side = ((i % 3) - 1) * 1.2
      g.body.setLinvel({ x: this.vx - dx * 2.7 + dz * side, y: 7 + 0.42 * (i % 4), z: this.vz - dz * 2.7 - dx * side }, true)
      g.body.setAngvel({ x: -dz * 5, y: side, z: dx * 5 }, true)
    }
    this.stunned = 12
    this.boosted = 0
  }
  retire(why: Out, tick: number) {
    if (this.out) return
    this.out = why
    this.retired = tick
    if (why !== Out.Fell) this.hide()
  }
  private hide() {
    if (this.disabled) return
    this.body.setEnabled(false)
    this.disabled = true
    for (const g of this.glass)
      if (g.held) {
        g.hidden = true
        g.body.setEnabled(false)
      }
  }
  resolve(r: number, tick: number, events: { hits: number; breaks: number }) {
    const p = this.body.translation(),
      v = this.body.linvel(),
      q = this.body.rotation()
    this.x = p.x
    this.z = p.z
    this.vx = v.x
    this.vz = v.z
    if (!this.out && !this.falling && Math.hypot(p.x, p.z) > r) {
      this.falling = true
      // Once the centre clears the painted edge the tray cannot balance
      // on one corner. Its load follows it into the lake.
      for (let j = 0; j < this.body.numColliders(); j++) this.body.collider(j).setCollisionGroups(0x20002)
      for (const g of this.glass) if (g.held) g.body.collider(0).setCollisionGroups(0x20002)
    }
    if (p.y < water) this.retire(Out.Fell, tick)
    if (p.y < water - 0.6) this.hide()
    const dx = this.beforeX - v.x,
      dz = this.beforeZ - v.z,
      shock = Math.hypot(dx, dz)
    if (tick > 0 && !this.out && !this.falling && !this.stunned && shock > 3.45) {
      events.hits++
      this.spill(dx / shock, dz / shock, shock)
    }
    const c = 1 - 2 * q.y * q.y,
      s = 2 * q.w * q.y
    for (const g of this.glass) {
      if (g.hidden || (this.out && g.held)) continue
      const t = g.body.translation(),
        x = t.x - p.x,
        z = t.z - p.z
      if (g.held && (Math.abs(c * x - s * z) > width / 2 || Math.abs(c * z + s * x) > depth / 2 || t.y < p.y - 0.2)) {
        g.held = false
        this.held--
      }
      const shattered = g.force > (g.held ? 650 : 76)
      if (shattered || t.y < water) {
        if (shattered) events.breaks++
        if (g.held) {
          g.held = false
          this.held--
        }
        g.hidden = true
        g.body.setEnabled(false)
      }
      g.force = 0
    }
    if (!this.held && !this.falling) this.retire(Out.Empty, tick)
  }
  write(a: Float32Array, k: number) {
    a[k + Slot.Held] = this.held
    a[k + Slot.Out] = this.out
    a[k + Slot.Dash] = this.dash
    a[k + Slot.Boost] = this.boosted
    k += Slot.Pose
    pose(a, k, this.body, this.disabled)
    for (const g of this.glass) pose(a, (k += 7), g.body, g.hidden)
  }
}
