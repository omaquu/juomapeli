import type { Weather } from '../Contracts'

export type Sport = 'pins' | 'bowling' | 'throw' | 'curl'
export type Spot = { id: number; x: number; z: number }
export type Shot = {
  sport: Sport
  rack: Spot[]
  power: number
  aim: number
  angle: number
  wind: number
  target: number
}
export type Result = { frames: Float32Array; fallen: number[]; rest: Spot[]; distance: number; foul: boolean }
export const fps = 60
export const houseZ = -6
export const friction = 0.31
export const limit = { pins: 10, bowling: 2, throw: 3, curl: 3 }
export const hints = {
  pins: 'Yksi kaato = numero, useampi = määrä. Tasan 50! Yli 50 → 25. Kolme hutia lopettaa.',
  bowling: 'Kaada kymmenen pulloa! Kaksi sarjaa, enintään kaksi heittoa kummassakin.',
  throw: '↑ ↓ säädä kulmaa. Pysy viivojen välissä. Pisin kolmesta ratkaisee.',
  curl: 'Pysäytä pullo pesään. Keskeltä ulospäin 10 / 5 / 3 / 1 p. Reunan yli = 0.',
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
export const meters = (n: number) => `${n.toFixed(2).replace('.', ',')} m`
export const windFor = (weather: Weather, seed: number) =>
  ({ clear: 0, rain: 0.45, wind: 1.15, storm: 1.7, snow: .88 })[weather] * (seed % 2 ? 1 : -1)

export function initialRack(sport: Sport): Spot[] {
  const rows =
    sport === 'pins'
      ? [
          [1, 2],
          [3, 10, 4],
          [5, 11, 12, 6],
          [7, 9, 8],
        ]
      : sport === 'bowling'
        ? [[1], [2, 3], [4, 5, 6], [7, 8, 9, 10]]
        : []
  const pitch = sport === 'pins' ? 0.39 : 0.49
  return rows.flatMap((row, r) =>
    row.map((id, i) => ({
      id,
      x: (i - (row.length - 1) / 2) * pitch,
      z: -(sport === 'pins' ? 4.35 : 6.25) - r * pitch * 0.92,
    })),
  )
}

// Stand pins at their resting spots. Keep widely scattered ones inside the sand court.
export function resetPins(rest: Spot[]) {
  const rack: Spot[] = []
  for (const pin of rest) {
    const x = clamp(pin.x, -2.35, 2.35),
      z = clamp(pin.z, -7, -3.3)
    let next = { id: pin.id, x, z }
    for (let i = 1; i < 200 && rack.some((p) => Math.hypot(next.x - p.x, next.z - p.z) < 0.35); i++) {
      const a = i * 2.4,
        r = 0.14 * Math.sqrt(i)
      next = { id: pin.id, x: clamp(x + r * Math.sin(a), -2.35, 2.35), z: clamp(z + r * Math.cos(a), -7, -3.3) }
    }
    rack.push(next)
  }
  return rack
}

export function launch({ sport, power, angle, aim }: Shot) {
  const rad = (angle * Math.PI) / 180
  const speed = {
    throw: (8 + 16 * power) * Math.cos(rad),
    pins: 5.5 + 7 * power,
    bowling: 4 + 9 * power,
    curl: 3.3 + 4.1 * power,
  }[sport]
  const y = { throw: 1.26, pins: 0.56, bowling: 0.32, curl: 0.441 }[sport]
  const vy = { throw: (8 + 16 * power) * Math.sin(rad), pins: 1.9, bowling: 1.85, curl: 0 }[sport]
  return { y, vy, vx: speed * Math.sin(aim), vz: -speed * Math.cos(aim), speed }
}
export function pinScore(total: number, fallen: number[]) {
  const value = fallen.length === 1 ? fallen[0] : fallen.length
  const bust = total + value > 50
  return { value, bust, total: bust ? 25 : total + value }
}
export function ringPoints(d: number) {
  return d <= 0.22 ? 10 : d <= 0.48 ? 5 : d <= 0.79 ? 3 : d <= 1.08 ? 1 : 0
}

export class Match {
  rack: Spot[]
  points = 0
  round = 1
  ball = 1
  misses = 0
  message = ''
  done = false
  constructor(readonly sport: Sport) {
    this.rack = initialRack(sport)
  }
  get target() {
    return [0, -0.31, 0.31][this.round - 1] ?? 0
  }
  get score() {
    return this.sport === 'throw' ? `Paras ${meters(this.points)}` : `${this.points} p`
  }
  get prompt() {
    const b = this.sport === 'bowling'
    return `${b ? 'Sarja' : 'Heitto'} ${this.round}/${limit[this.sport]}${b ? ` • Heitto ${this.ball}/2` : ''} • ${this.score}`
  }
  resolve(r: Result) {
    if (this.done) return
    const count = r.fallen.length
    if (this.sport === 'pins') {
      const hit = pinScore(this.points, r.fallen)
      this.points = hit.total
      this.misses = count ? 0 : this.misses + 1
      this.message = hit.bust
        ? 'Yli 50! Takaisin 25 pisteeseen'
        : !count
          ? `Huti ${this.misses}/3`
          : this.points === 50
            ? 'Tasan 50!'
            : count === 1
              ? `Keila ${hit.value} • +${hit.value} p`
              : `${count} kaatoa • +${count} p`
      this.done = this.points === 50 || this.misses === 3
      this.rack = resetPins(r.rest)
    } else if (this.sport === 'bowling') {
      this.points += count
      this.rack = r.rest.filter((p) => !r.fallen.includes(p.id))
      this.message = !this.rack.length
        ? this.ball === 1
          ? 'Kaato!'
          : 'Paikko!'
        : count === 1
          ? 'Yksi pullo nurin'
          : count
            ? `${count} pulloa nurin`
            : 'Huti!'
      if (this.ball === 1 && this.rack.length) {
        this.ball = 2
        return
      }
      this.ball = 1
      this.rack = initialRack(this.sport)
    } else if (this.sport === 'throw') {
      const m = Math.round(r.distance * 100) / 100
      this.message = r.foul ? 'Yli sivurajan!' : `${meters(m)}${m > this.points ? ' • Uusi paras!' : ''}`
      if (!r.foul) this.points = Math.max(m, this.points)
    } else {
      const added = r.foul ? 0 : ringPoints(r.distance)
      this.points += added
      this.message = r.foul ? 'Pöydältä alas!' : `${meters(r.distance)} keskeltä • +${added} p`
    }
    this.done ||= this.round === limit[this.sport]
    if (!this.done) this.round++
  }
}