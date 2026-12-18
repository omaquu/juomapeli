import { dt } from './BaseMode'
import { clamp, seeded } from '../core/MathUtils'
import type { Box, Pose, Controls } from '../core/Types'

type Challenge = 'mud' | 'ice' | 'climb' | 'step' | 'crawl'
type Grip = NonNullable<Pose['climbing']>
type Lip = { box: Box; y: number }
const hand = (step: number, total: number) => step >= total - 1 ? 'Space' : step % 2 ? 'D' : 'A'

// One clock for the motor, input and HUD, shared by every human race mode.
export class ObstacleRhythm {
  private random: () => number
  private challenge?: Challenge
  private elapsed = 0
  private period = 0
  private key = ''
  private combo = 0
  private feedback = ''
  private stroke = 0
  private slip = 0
  private wall?: { base: number; top: number; face: number; launch?: number }

  constructor(nonce = 0) {
    this.random = seeded(Math.imul(nonce, 0x9e3779b1))
  }
  reset(p: Pose) {
    this.wall = p.climbing = this.challenge = p.beat = undefined
    this.combo = this.elapsed = this.period = this.stroke = this.slip = 0
    this.key = this.feedback = ''
  }
  private startBeat(kind: Challenge, grip?: Grip) {
    if (grip) this.key = grip.hand
    else if (kind === 'mud') this.key = 'W'
    else if (kind === 'step') this.key = this.combo % 2 ? 'D' : 'A'
    else if (kind === 'crawl') this.key = 'Space'
    else this.key = this.random() < .5 ? 'A' : 'D'
    const period = kind === 'ice' ? .79 - .055 * Math.min(this.combo, 3)
      : kind === 'step' ? .66 : kind === 'crawl' ? .91
      : grip ? this.key === 'Space' ? 1.05 : grip.step === 0 ? 1.12 : grip.mountain ? .72 : .85 : .83
    this.period = period + .18 * this.random()
    this.elapsed = 0
    this.feedback = ''
  }
  private judge(kind: Challenge, p: Pose, tap: string | undefined, phase: number, window: number) {
    if (this.feedback) return
    const grip = p.climbing
    const attempt = kind === 'mud' ? tap === 'W' : kind === 'crawl' ? tap === 'Space'
      : tap === 'A' || tap === 'D' || (grip && tap === 'Space')
    if (!attempt && phase <= .5 + window) return
    if (tap === this.key && Math.abs(phase - .5) <= window) {
      this.combo++
      this.feedback = 'Osui!'
      if (grip && this.wall) {
        const step = grip.step + 1
        p.climbing = { ...grip, step, hand: hand(step, grip.total) }
        if (step === grip.total) {
          this.feedback = 'Ponnistus!'
          this.wall.launch = Math.sqrt(2 * 20.5 * (this.wall.top - p.y + .28))
        }
      }
      if (kind === 'mud') this.stroke = .72
      if (kind === 'step') this.stroke = .45
      if (kind === 'crawl') this.stroke = .87
      if (kind === 'ice') {
        this.slip = 0
        p.balance *= .42
      }
    } else {
      this.combo = 0
      this.feedback = phase > .5 + window ? 'Ohi' : tap !== this.key ? 'Väärä näppäin' : 'Liian aikaisin'
      if (grip?.step) {
        const step = grip.step - 1
        p.climbing = { ...grip, step, hand: hand(step, grip.total) }
        this.feedback += ' · ote lipesi'
      }
      if (kind === 'ice' && p.speed > .5) {
        this.slip = .8
        p.balance = clamp(p.balance + (this.key === 'A' ? .31 : -.31), -1, 1)
      }
    }
  }
  controls(p: Pose, c: Controls, surface?: Box, lip?: Lip): Controls {
    if (this.wall && this.wall.launch === undefined && c.z > 0) this.reset(p)
    const kind = surface?.kind
    const next = this.wall || lip ? 'climb' : p.mud ? 'mud'
      : kind === 'ice' || kind === 'step' || kind === 'crawl' ? kind : undefined
    if (this.challenge !== next) this.reset(p)
    if (!next) return c
    this.challenge = next
    if (!this.wall && lip) {
      this.wall = { base:p.y, top:lip.y, face:lip.box.z + lip.box.d / 2 }
      const mountain = !!lip.box.mountain
      p.climbing = { hand:'A', step:0, total:mountain ? 8 : 4, mountain, progress:0 }
    }
    const grip = p.climbing
    const locked = { ...c, x:0, z:0, climb:false, jump:false, crawl:false, boost:false }
    if (this.wall?.launch !== undefined) return locked
    if (this.elapsed >= this.period) this.startBeat(next, grip)
    const phase = this.elapsed / this.period, window = (grip ? .21 : .18) / this.period
    this.elapsed += dt
    this.stroke = Math.max(0, this.stroke - dt)
    this.slip = Math.max(0, this.slip - dt)
    this.judge(next, p, c.jump && (grip || next === 'crawl') ? 'Space' : c.tap, phase, window)
    const label = grip ? `${grip.mountain ? 'Kallio' : 'Seinä'} · ${this.key === 'Space' ? 'ponnista' : this.key === 'A' ? 'vasen käsi' : 'oikea käsi'}`
      : next === 'ice' ? 'Jää · pidä W pohjassa'
      : next === 'step' ? 'Portaat · pidä W pohjassa'
      : next === 'crawl' ? 'Liu’u · pidä W ja C pohjassa'
      : c.z < 0 ? 'Muta · vapauta W' : 'Muta · askelrytmi'
    p.beat = { key:this.key, label, phase, window, combo:this.combo, feedback:this.feedback }
    if (grip) return locked
    if (next === 'ice') return { ...c, x:0, z:Math.sign(c.z) }
    if (next === 'step') return { ...c, x:0, z:Math.sign(c.z), jump:false, sprint:false, boost:false }
    if (next === 'crawl') return { ...c, jump:false }
    return { ...c, z: c.z > 0 ? c.z : this.stroke ? -1 : 0, jump: false }
  }
  pace(p: Pose, c: Controls) {
    // Relative displacement, not a held axis: apply once, without scaling by dt.
    if (c.mouse && Number.isFinite(c.mouse)) p.balance = clamp(p.balance + .48 * clamp(c.mouse,-1,1), -1, 1)
    const speed = this.challenge === 'step' ? this.stroke ? .78 : .22
      : this.challenge === 'crawl' ? this.stroke ? 1.95 : .85
      : this.stroke ? 1.4 : this.slip ? .45 : 1
    return speed * (.58 + .42 * (p.remount ?? 1))
  }
  // Climb one hold at a time through the same Rapier sweep as running. Space
  // launches a ballistic arc; don't feed it into the ordinary jump buffer.
  motion(p: Pose) {
    const wall = this.wall, grip = p.climbing
    if (!wall || !grip) return
    p.yaw = Math.PI
    if (wall.launch !== undefined) {
      const vy = wall.launch
      wall.launch -= 20.5 * dt
      return { vy, vz: p.y < wall.top + .01 ? 0 : -3.2 }
    }
    const target = wall.base + (wall.top - wall.base) * grip.step / grip.total
    return { vy:clamp((target - p.y) * 16, -2.6, 2.6), vz:clamp((wall.face + .33 - p.z) * 16, -1.6, 1.6) }
  }
  moved(p: Pose) {
    const wall = this.wall
    if (!wall || !p.climbing) return
    const progress = clamp((p.y - wall.base) / (wall.top - wall.base), 0, 1)
    p.climbing = { ...p.climbing, progress }
    if (wall.launch !== undefined && (!p.air || wall.launch < -6)) this.reset(p)
  }
}
