import R from '@dimforge/rapier3d-compat'
import { clamp } from './MathUtils'
import type { Pose, Controls } from './Types'
import { dt, BaseMode } from '../modes/BaseMode'
import { ObstacleRhythm } from '../modes/ObstacleRhythm'
import { CheckpointSystem } from '../world/CheckpointSystem'
import { PhysicsTrack, runnerGroup } from './PhysicsTrack'
import { crossfall, distanceOn, elevation } from '../world/TrailRelief'

const height = (crawl: boolean) => (crawl ? 0.83 : 1.72)
const shape = (crawl: boolean) => new R.Cuboid(0.26, height(crawl) / 2, 0.26)

const skin = 0.012

export class PhysicsRunner {
  weather:import('../festival/Contracts').Weather='clear'
  private motor: R.KinematicCharacterController
  private collider: R.Collider
  private track: PhysicsTrack
  private coyote = 6
  private clearance = 0
  private buffer = 0
  private grace = 0
  private mantle = -Infinity
  private rhythm?: ObstacleRhythm
  vx = 0
  vy = 0
  vz = 0
  landing = 0

  constructor(track: PhysicsTrack, p: Pose, rhythm = false, nonce = 0) {
    if (rhythm) this.rhythm = new ObstacleRhythm(nonce)
    this.track = track
    this.motor = track.world.createCharacterController(skin)
    this.motor.enableAutostep(0.29, 0.12, false)
    this.motor.setMaxSlopeClimbAngle(0.7)
    this.motor.setMinSlopeSlideAngle(0.78)
    this.motor.enableSnapToGround(0.24)
    this.collider = track.world.createCollider(new R.ColliderDesc(shape(false)).setCollisionGroups(runnerGroup))
    this.place(p)
  }
  private place(p: Pose) {
    this.collider.setTranslation({ x: p.x, y: p.y + this.clearance + height(p.crawl) / 2 + skin, z: p.z })
  }
  reset(p: Pose) {
    this.rhythm?.reset(p)
    this.clearance = 0
    this.vx = this.vy = this.vz = this.buffer = this.landing = 0
    this.coyote = 6
    this.mantle = -Infinity
    this.grace = 60
    p.air = p.mud = false
    p.speed = 0
    p.crawl = !this.track.canStand(p)
    this.collider.setShape(shape(p.crawl))
    this.place(p)
  }
  push(x: number, z: number) {
    this.vx += x
    this.vz += z
    const scale = Math.max(1, Math.hypot(this.vx, this.vz) / 14)
    this.vx /= scale
    this.vz /= scale
  }
  move(p: Pose, c: Controls, mode: BaseMode, checks: CheckpointSystem, hub: boolean) {
    const { motor, track, rhythm } = this
    const crouch = !p.climbing && (c.crawl || (p.crawl && !track.canStand(p)))
    if (crouch !== p.crawl) {
      p.crawl = crouch
      this.collider.setShape(shape(crouch))
      this.place(p)
    }
    const surface = !p.air ? track.probe(p.x, p.y + 0.16, p.z, 0.47)?.box : undefined
    const ice = surface?.kind === 'ice'
    p.mud = surface?.kind === 'mud'
    const reach = !p.crawl && (rhythm ? !p.climbing && !p.air && c.z <= 0 : c.climb && c.z < -.1)
    // A solid ray starting inside a 3 m crag reports the ray origin, not the lip.
    const top = reach ? track.probe(p.x, p.y + 3.6, p.z - .5, 3.6) : undefined
    const wall = top?.box?.kind === 'climb' && top.y > p.y + .15 ? {box:top.box, y:top.y} : undefined
    if (rhythm) {
      // Probe the next tread before the motor steps up. At an edge the foot
      // probe can still see the previous surface (or a brief gap beneath us).
      const ahead = !p.climbing && c.z <= 0 ? track.probe(p.x, p.y + 1.65, p.z - (p.crawl ? .35 : 1), 1.85)?.box : undefined
      const cue = ahead?.kind === 'step' || (p.crawl && ahead?.kind === 'crawl') ? ahead : surface
      c = rhythm.controls(p, c, cue, wall)
    }
    let pace = mode.advance(p, c, ice) * (rhythm?.pace(p, c) ?? (hub && p.crawl ? .52 : 1))
    let slip = 0
    if(surface?.terrain && !p.crawl && !c.jump){
      const s=distanceOn(surface,p.z), x=p.x-surface.x
      const run=clamp(p.speed/5,0,1.35), bank=crossfall(surface,s)
      const rut=clamp(-elevation(surface,x,s)/.32,0,1)
      // The near shoulder pulls downhill. A foot in a hollow loses speed
      // and tips toward the deeper side; a clean jump incurs neither cost.
      const roll = rut ? (elevation(surface,x-.22,s)-elevation(surface,x+.22,s))*8 + .95* Math.sin(s*1.6) : 0
      slip = run * (bank*.68 + rut*roll*.43)
      p.balance = clamp(p.balance + dt*run*(bank*1.14 + rut*roll*1.85),-1,1)
      pace *= 1-.44*rut
    }
    // One traction budget (m/s²) for both axes. Preserve takeoff momentum,
    // limit braking on ice, and spend grip redirecting an existing stride.
    const drive = Math.hypot(c.x, c.z),
      norm = Math.max(1, drive)
    const braking = c.x * this.vx + c.z * this.vz < 0
    let grip = braking ? 16 : drive ? 12.8 : 10.5
    if (p.air) grip = drive ? 3.8 : 0.55
    else if (hub) grip = 21
    else if (ice) grip = drive ? 5.4 : 2.5
    else if (p.mud) grip = drive ? 8 : 15
    else if (surface?.kind === 'raft') grip = 9
    if(!hub && !p.air && this.weather==='snow') grip *= ice ? .72 : .76
    const wet=this.weather==='storm'||this.weather==='rain'
    if(!hub&&wet&&!p.air)grip*=this.weather==='storm'?.68:.82
    const gust=(!hub&&drive&&(this.weather==='wind'||this.weather==='storm'))?(this.weather==='storm'?.68:.41)*Math.sin(-p.z*.37)*Math.sin(p.z*.15):0
    const grade = Math.sin(surface?.rx ?? 0)
    const dx = (c.x * pace) / norm - this.vx + gust + slip
    const dz = (c.z * pace) / norm + grade * (ice ? 4 : 2) * Math.abs(c.z / norm) - this.vz
    const fraction = Math.min(1, (grip * dt) / Math.max(1e-6, Math.hypot(dx, dz)))
    this.vx += dx * fraction
    this.vz += dz * fraction
    if (drive) {
      const moving = Math.hypot(this.vx, this.vz) > 0.7
      const angle = (moving ? Math.atan2(this.vx, this.vz) : Math.atan2(c.x, c.z)) - p.yaw
      const turn = dt * (hub ? 14 : p.air ? 4 : ice ? 5 : 9)
      p.yaw += clamp(Math.atan2(Math.sin(angle), Math.cos(angle)), -turn, turn)
    }
    this.coyote = p.air ? Math.max(0, this.coyote - 1) : 6
    this.buffer = c.jump ? 8 : Math.max(this.buffer - 1, 0)
    if (this.buffer && this.coyote && !p.crawl) {
      this.vy = 6.7
      this.coyote = this.buffer = 0
    }
    if (!rhythm && wall && c.climb) this.mantle = wall.y + .07
    if (p.y >= this.mantle) this.mantle = -Infinity
    const gripMotion = rhythm?.motion(p)
    const climbing = !!gripMotion || Number.isFinite(this.mantle)
    if (gripMotion) {
      this.coyote = this.buffer = this.vx = 0
      this.vy = gripMotion.vy
      this.vz = gripMotion.vz
    } else if (climbing) {
      this.vy = 3.45
      this.vz = -2.9
    } else this.vy = Math.max(-17, this.vy - 20.5 * dt)
    const speed = Math.hypot(this.vx, this.vz)
    // A tilted raft can report grounded on its side without a floor below
    // the runner. Do not autostep until the foot probe confirms support.
    if (p.air || !surface || surface.terrain) this.motor.disableAutostep()
    else if (!motor.autostepEnabled()) motor.enableAutostep(0.29, 0.12, false)
    motor.computeColliderMovement(
      this.collider,
      { x: this.vx * dt, y: this.vy * dt, z: this.vz * dt },
      undefined,
      runnerGroup,
    )
    const delta = motor.computedMovement()
    const x = p.x,
      z = p.z
    p.x += delta.x
    p.y += delta.y + this.clearance
    this.clearance = 0
    p.z += delta.z
    checks.constrain(p, hub)
    if (Math.abs(p.x - x - delta.x) > 1e-5) this.vx = (p.x - x) / dt
    if (Math.abs(p.z - z - delta.z) > 1e-5) this.vz = (p.z - z) / dt
    p.speed = Math.hypot(p.x - x, p.z - z) / dt
    const air = this.vy > 0 || !motor.computedGrounded()
    this.landing = p.air && !air ? Math.max(0, -this.vy) : 0
    p.air = air
    // The box balances on its highest corner. Keep its exact swept height
    // internally but publish the centre sole height to the rig and loads.
    if(!air && surface?.terrain){
      const foot=track.probe(p.x,p.y+.12,p.z,.41)
      if(foot?.box?.terrain){
        this.clearance=clamp(p.y-foot.y,0,.24)
        p.y-=this.clearance
      }
    }
    if (gripMotion) rhythm?.moved(p)
    if (!p.air || (this.vy > 0 && delta.y < 0.001)) this.vy = 0
    this.place(p)
    const blocked = p.speed < speed * 0.46 && !climbing
    if (this.grace > 0) this.grace--
    if (blocked) {
      // Floor contact can consume a movement on a seam. Only a genuinely
      // opposing wall normal counts as an impact, never a step or a landing.
      for (let i = 0; i < motor.numComputedCollisions(); i++) {
        const hit = motor.computedCollision(i)
        if (!hit?.collider || Math.abs(hit.normal1.y) > 0.25) continue
        const box = track.surfaces.get(hit.collider.handle)
        if (!box || box.kind === 'step' || box.kind === 'raft') continue
        const severity = -(hit.normal1.x * this.vx + hit.normal1.z * this.vz)
        if (!this.grace && severity > 4.72 && !p.crawl && !c.climb && !(rhythm && box.kind === 'climb')) return true
        this.vx = (p.x - x) / dt
        this.vz = (p.z - z) / dt
        break
      }
    }
    return !this.grace && !p.crawl && !p.air && p.speed > 0.8 && Math.abs(p.balance) >= 1
  }
}