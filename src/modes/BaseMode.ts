import { clamp } from '../core/MathUtils'
import type { Controls, Pose } from '../core/Types'

export const dt = 1 / 60
export const idle: Controls = {
  x: 0,
  z: 0,
  jump: false,
  crawl: false,
  climb: false,
  rise: false,
  balance: 0,
  boost: false,
}

export class BaseMode {
  protected pace = 3.65
  protected load = 0
  protected continuousSprint = false
  private cooldown = 0
  private leanSign = 1

  // The host combines controls before sending them. This is the single balance
  // integrator for the carrier, regardless of which client supplies Q/F.
  advance(p: Pose, c: Controls, ice: boolean) {
    if (!this.load) return this.pace
    this.cooldown = Math.max(0, this.cooldown - dt)
    p.boost = Math.max(0, p.boost - dt)
    if (this.continuousSprint) {
      p.boost = (c.sprint || c.boost) && !p.crawl && (c.x || c.z) ? 1 : 0
    } else if (c.boost && !this.cooldown && !p.crawl) {
      p.boost = 1.15
      this.cooldown = 4.5
    }
    const running = Math.min(1, p.speed / this.pace)
    const sway = 0.23 * Math.sin(p.time * 3.2) + 0.08 * Math.sin(p.time * 7.9)
    const drift = ice ? 0.43 * this.leanSign : p.mud ? -0.22 : 0
    const stress = p.boost > 0 ? 0.36 * this.leanSign : 0
    const restore = (ice ? 0.24 : 0.95) * p.balance
    p.balance = clamp(
      p.balance +
        dt * (this.load * running * (sway + drift + stress + 0.25 * c.x) + clamp(c.balance, -1, 1) * 1.6 - restore),
      -1,
      1,
    )
    return p.crawl ? 2.45 : this.pace * (p.mud ? 0.49 : 1) * (p.boost > 0 ? 1.38 : 1)
  }
  recover(p: Pose) {
    p.boost = 0
    p.balance = 0
    this.leanSign *= -1
  }
  dispose() {}
}
