import { MathUtils } from 'three'
import type { Pose } from '../core/Types'
import type { Role } from './AthleteRig'
import type { RunnerClips } from './RunnerClips'

const { sin, cos, PI, atan2, hypot, acos } = Math
const { damp, lerp, clamp, smoothstep } = MathUtils
type Rotate = (index: number, x: number, y?: number, z?: number, twist?: number) => void

// Solve to a shoe in the actor frame. Inverse the knee's toe-out first, then
// split the lateral offset over both links. The GLB hip is not on the midline.
function leg(
  rotate: Rotate,
  legs: number[],
  index: number,
  yaw: number,
  dx: number,
  drop: number,
  dz: number,
  fold: number,
) {
  const a = legs[index],
    b = legs[index + 1]
  const lateral = dx * cos(yaw) - dz * sin(yaw),
    forward = dz * cos(yaw) + dx * sin(yaw)
  const roll = Math.asin(clamp(lateral / (a + b), -0.5, 0.5))
  // Ease into extension; a hard clamp locks the knee and makes it pop when
  // the target returns within reach. Reserve more flexion for airborne feet.
  const limit = a + b - 0.004 - fold
  const requested = hypot(forward, drop) / cos(roll)
  const d = requested < limit - 0.018 ? requested : limit - 0.018 * Math.exp(-(requested - limit + 0.018) / 0.018)
  const angle = -atan2(forward, drop)
  rotate(index, angle - acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), yaw, roll)
  rotate(index + 1, angle + acos(clamp((b * b + d * d - a * a) / (2 * b * d), -1, 1)), yaw, roll)
}

export class RunnerStride {
  private u = 0
  private pace = 0
  private clock = 0
  get speed() {
    return this.pace
  }
  update(
    dt: number,
    p: Pose,
    legs: number[],
    rotate: Rotate,
    place: (x: number, y: number, z: number) => void,
    clips?: RunnerClips,
    role: Role = 'runner',
  ) {
    this.clock += dt
    // Network corrections and preview toggles can jump straight from idle
    // to sprint. Ease the first weight transfer before opening the stride.
    const target = damp(this.pace, clamp(p.speed, 0, 10), 15, dt)
    const speed = (this.pace = clamp(target, this.pace - 26 * dt, this.pace + (13 + 5 * this.pace) * dt))
    const active = smoothstep(speed, 0, 0.92),
      run = smoothstep(speed, 1.48, 3.55),
      sprint = smoothstep(speed, 4.2, 8.8)
    const freq = lerp(
      0.72 + 0.27 * speed + 0.21 * Math.max(0, speed - 1.1),
      1.09 + 0.125 * speed - 0.055 * sprint,
      run,
    )
    this.u = (this.u + freq * dt * active) % 1
    clips?.sample(dt, p, this.u, active, run, sprint)
    if (p.down || p.crawl || role === 'rider') return

    const idle = 1 - active,
      breath = sin(this.clock * 2.35),
      shift = sin(this.clock * 1.16 + 0.6)
    const phase = this.u * 2 * PI,
      wave = cos(phase + 0.12),
      load = sin(phase + 0.25)
    const span = speed / freq
    const contact = lerp(0.554, Math.min(0.4, (0.68 + 0.13 * sprint) / Math.max(span, 1)), run)
    const reach = span * contact
    const compression = cos(2 * phase - run * 2 * PI * contact)
    const sway = (0.018 + 0.016 * shift) * idle + active * load * (0.028 - 0.015 * run)
    const center = lerp(0.982 + 0.0025 * breath, 0.95 - 0.013 * run - (0.027 + 0.012 * run) * compression, active)
    const lean = 0.045 + 0.028 * active + 0.092 * run + 0.092 * sprint
    rotate(0, lean * 0.74, -0.065 * wave * active - 0.046 * idle, 0.021 * idle + 0.032 * active * load)
    rotate(
      1,
      lean + 0.013 * breath,
      (0.092 + 0.069 * run) * wave * active + 0.053 * idle,
      -0.021 * load * active - 0.025 * idle,
    )
    rotate(
      2,
      -0.01 + 0.055 * run + 0.022 * sprint + 0.012 * breath,
      (0.062 - 0.045 * active) * sin(this.clock * 1.5) + 0.023 * active * wave,
      0.012 * shift * idle,
    )
    place(sway, center, 0)

    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1,
        hip = 7 + i * 2,
        arm = 3 + i * 2,
        u = (this.u + i * 0.5) % 1
      const swing = Math.max(0, (u - contact) / (1 - contact))
      const lift = sin(PI * swing) ** 2,
        fold = sin(PI * Math.min(1, swing * 1.6)) ** 2
      // Cubic recovery matches the loaded shoe's backward velocity at both
      // ends. The trailing heel rises first, ahead of the passing knee.
      const recovery = swing * (1 - swing)
      const cycle =
        u < contact
          ? -u * span
          : -reach +
            reach * smoothstep(swing, 0, 1) -
            span * (1 - contact) * recovery * (1 - 2 * swing) * Math.exp(-6 * run * recovery)
      const toeOff = smoothstep(u / contact, 0.68, 1) * (1 - smoothstep(swing, 0.1, 0.79))
      const heel = 1 - smoothstep(u / contact, 0, 0.23) + smoothstep(swing, 0.6, 1)
      // Roll about the grounded heel or toe, rather than pinning the ankle
      // and letting the bottom of the trainer slide backwards at push-off.
      const pivot = active * ((0.31 + 0.3 * run) * toeOff - (0.145 - 0.095 * run) * heel)
      const pitch = pivot + active * 0.6 * run * fold
      const rollZ = 0.093 * sin(pivot) + (pivot < 0 ? -0.074 : 0.184) * (1 - cos(pivot))
      const z = lerp(0.064 * s, reach * (0.52 - 0.145 * run) + cycle - 0.067 * run * fold, active) + rollZ
      const y =
        0.093 * cos(pitch) +
        Math.max(-0.074 * sin(pitch), 0.184 * sin(pitch)) +
        active *
          ((0.076 + 0.084 * run) * lift + (0.127 + 0.081 * sprint) * fold * run + 0.04 * run * sin(PI * swing))
      const x = s * lerp(0.153, 0.115 - 0.025 * run, active)
      const h = clips?.hip(hip)
      const reserve = run * (0.12 * fold + 0.09 * lift)
      leg(
        rotate,
        legs,
        hip,
        s * (0.092 - 0.067 * active),
        x - (h?.x ?? s * 0.123 + sway),
        (h?.y ?? center) - y,
        z - (h?.z ?? 0),
        reserve,
      )
      rotate(11 + i, pitch, s * (0.112 - 0.078 * active))

      // The elbow opens on the backswing. Delay the wrist relative to the
      // shoulder; bring the leading hand in, not the whole elbow across the bib.
      const drive = s * cos(phase + 0.21),
        lag = s * sin(phase + 0.21)
      const upper =
        0.135 +
        0.026 * breath +
        0.055 * s * idle +
        0.022 * shift * idle +
        active * (0.043 + 0.22 * run + (0.32 + 0.45 * run + 0.14 * sprint) * drive)
      const bend =
        0.34 +
        0.029 * s * idle +
        0.021 * breath +
        active * (0.101 + 1.04 * run - (0.064 + 0.16 * run) * drive + (0.064 + 0.12 * run) * lag)
      const flare = 0.125 + 0.016 * breath + 0.023 * s * idle + active * (0.035 + 0.085 * run + 0.049 * drive)
      rotate(arm, upper, 0, s * flare)
      const sweep = 0.007 + 0.018 * shift * idle - active * (0.056 + run * (0.12 - 0.175 * drive))
      const twist = 0.39 - 0.26 * run + 0.06 * active * lag + 0.035 * breath
      rotate(arm + 1, upper - bend, 0, s * sweep, s * twist)
    }
    if (role === 'runner') clips?.relax(run, breath)
    clips?.blendBack()
  }
}
