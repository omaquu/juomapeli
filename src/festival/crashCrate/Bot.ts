import { clamp } from '../../core/MathUtils'
import { size, submerged, type Dot } from './Rules'

type Kart = { x: number; z: number; vx: number; vz: number; out: number; held: number }
export type Steering = { x: number; z: number; dash: boolean; brake: boolean }
export const neutral = (): Steering => ({ x: 0, z: 0, dash: false, brake: false })

// Deliberate in short bursts. Retain the flank until clear of a blocker.
export class Bot {
  drive = neutral()
  private flank = 1
  private next = 0
  private retreat = 0
  private lastX = 0
  private lastZ = 0
  private stuck = 0
  constructor(private random: () => number) {
    this.flank = random() < 0.5 ? 1 : -1
  }
  steer(tick: number, me: Kart, all: Kart[], radius: number, dots: Dot[]) {
    if (tick < this.next) return this.drive
    this.next = tick + 9 + Math.floor(this.random() * 7)
    let target: Kart | undefined,
      best = Infinity
    for (const c of all) {
      if (c === me || c.out) continue
      const cost = Math.hypot(me.x - c.x, me.z - c.z) + c.held * 0.045 + this.random() * 1.7
      if (cost < best) {
        best = cost
        target = c
      }
    }
    if (!target) return neutral()
    const dist = Math.hypot(me.x - target.x, me.z - target.z)
    const edge = Math.hypot(me.x + me.vx * 0.38, me.z + me.vz * 0.38) > radius - 1.6
    this.stuck = Math.hypot(me.x - this.lastX, me.z - this.lastZ) < 0.32 ? this.stuck + 1 : 0
    this.lastX = me.x
    this.lastZ = me.z
    if (this.stuck >= 4) {
      this.retreat = tick + 33
      this.flank *= -1
      this.stuck = 0
    }
    const lead = clamp(dist * 0.038, 0.06, 0.36)
    let x = target.x + lead * target.vx - me.x,
      z = target.z + lead * target.vz - me.z
    if (edge) {
      x = -me.x
      z = -me.z
    } else if (tick < this.retreat) {
      ;[x, z] = [z * this.flank - x * 0.8, -x * this.flank - z * 0.8]
    }
    const len = Math.hypot(x, z) || 1
    x /= len
    z /= len
    let block = Infinity
    for (const d of dots) {
      if (submerged(d, radius)) continue
      const [w, , l] = size[d.kind],
        dx = d.x - me.x,
        dz = d.z - me.z
      const ahead = dx * x + dz * z,
        side = dz * x - dx * z
      if (ahead < 0 || ahead > Math.min(block, 5.2, len) || Math.abs(side) > 1.24 + (w * Math.abs(z) + l * Math.abs(x)) * 0.5)
        continue
      block = ahead
      if (Math.abs(side) > 0.32) this.flank = Math.sign(side)
    }
    if (block < Infinity) {
      const forward = clamp((block - 2.25) * 0.37, -0.45, 0.82)
      ;[x, z] = [forward * x + z * this.flank, forward * z - x * this.flank]
    }
    const n = Math.hypot(x, z) || 1
    const dash = !edge && block === Infinity && dist > 3 && dist < 6.4 && tick >= this.retreat && this.random() < 0.36
    const brake = edge && me.x * me.vx + me.z * me.vz > 8
    return (this.drive = { x: x / n, z: z / n, dash, brake })
  }
}
