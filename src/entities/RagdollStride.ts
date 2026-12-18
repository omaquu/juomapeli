import { MathUtils } from 'three'
import type { Mode, Pose } from '../core/Types'
import { dt } from '../modes/BaseMode'
import { RunnerStride } from './RunnerStride'

// The worker has no GLB/FBX or mixer. Sample the live runner's procedural
// stride at simulation rate, not wall time (an impact can zero p.speed).
const lengths = [0, 0, 0, 0, 0, 0, 0, 0.471, 0.428, 0.471, 0.428]
const { clamp, lerp, smoothstep } = MathUtils
export class RagdollStride {
  private runner = new RunnerStride()
  private pitch = new Float32Array(11)
  private roll = new Float32Array(11)
  private previous = new Float32Array(11)
  private air = 0
  private warm = false
  private sample = (i: number, x: number, _y = 0, z = 0) => {
    if (i >= this.pitch.length) return // Feet use the shin body.
    this.pitch[i] = x
    this.roll[i] = z
  }
  private place = (_x: number, y: number) => {
    this.height = y
  }
  height = 0.96
  constructor(private mode: Mode = 'hub') {}

  tick(p: Pose) {
    this.previous.set(this.pitch)
    this.runner.update(dt, p, lengths, this.sample, this.place)
    this.air = clamp(this.air + (p.air ? 5 : -5) * dt, 0, 1)
    if (p.down || p.crawl) {
      this.warm = false
      return
    }
    const flight = smoothstep(this.air, 0, 1)
    const { pitch: x, roll: z } = this
    // Approximate the authored jump and the two-hand IK overrides, which
    // otherwise only exist on the rendering side of the worker boundary.
    this.height = lerp(this.height, 0.99, flight)
    x[0] = lerp(x[0], -0.04, flight)
    x[1] = lerp(x[1], 0.32, flight)
    x[2] = lerp(x[2], 0.24, flight)
    for (const i of [0, 1]) {
      const arm = 3 + 2 * i,
        leg = 7 + 2 * i,
        side = i ? -1 : 1
      x[leg] = lerp(x[leg], i ? -0.24 : -0.94, flight)
      x[leg + 1] = lerp(x[leg + 1], i ? 0.34 : 0.78, flight)
      z[leg] = side * lerp(0.04, 0.22, flight)
      switch (this.mode) {
        case 'solo':
        case 'coop':
          x[arm] = lerp(0.46, 0.22, flight)
          x[arm + 1] = -0.06
          z[arm] = side * 0.32
          break
        case 'beer':
          x[arm] = -0.18
          x[arm + 1] = -1.22
          z[arm] = side * 0.34
          break
        case 'bags':
        case 'paper':
          x[arm] = 0.31
          x[arm + 1] = -0.58 - 0.12 * side * Math.sin(p.time * 10.2)
          z[arm] = side * 0.42
          break
        default:
          z[arm] = lerp(z[arm], side * 1.04, flight)
      }
    }
    if (!this.warm) this.previous.set(x)
    this.warm = true
  }
  segment(i: number) {
    // Same physical-to-art permutation as AthleteRig.fall: the art's first
    // arm and thigh are on the +X side. Hinge angles are parent-relative.
    const k = [0, 1, 2, 5, 6, 3, 4, 9, 10, 7, 8][i]
    const bend = this.pitch[k] - this.pitch[k - 1]
    const hinge = i === 1 || i === 2 || (i >= 4 && i % 2 === 0)
    const pitch = hinge ? bend : this.pitch[k]
    const previous = this.previous[k] - (hinge ? this.previous[k - 1] : 0)
    return { pitch, roll: this.roll[k], rate: clamp((pitch - previous) / dt, -10, 10) }
  }
}
