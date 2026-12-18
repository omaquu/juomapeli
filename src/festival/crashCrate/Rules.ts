import { clamp } from '../../core/MathUtils'
import type { Field, Prop } from '../../maps/Fields'
import type { Weather } from '../Contracts'

export const Hz = 60,
  warmup = 2 * Hz,
  limit = 55 * Hz,
  refill = 3 * Hz,
  bottles = 24
export const width = 2.38,
  depth = 1.66,
  pitch = 0.36,
  water = -1.85
export const moves = { up: 1, down: 2, left: 4, right: 8, dash: 16, brake: 32 }
export function direction(keys: number) {
  const x = +!!(keys & moves.right) - +!!(keys & moves.left),
    z = +!!(keys & moves.down) - +!!(keys & moves.up)
  const length = Math.hypot(x, z) || 1
  return { x: x / length, z: z / length }
}
export type Dot = { kind: Prop; x: number; z: number }
export type Setup = { seed: number; weather: Weather; humans: number; radius: number; dots: Dot[] }
export const seats = (s: Setup) => Math.max(4, s.humans)
// Width, height and depth in metres. Only tires and barrels use round bounds.
export const size: Record<Prop, [number, number, number]> = {
  rock: [1.65, 1.18, 1.48],
  tires: [1.48, 1.05, 1.48],
  log: [2.6, 0.81, 0.81],
  bale: [1.81, 1.21, 1.28],
  barrel: [1.13, 1.52, 1.13],
  fence: [2.55, 1.26, 0.34],
}
const defaults: Dot[] = [
  { x: 5, z: 4, kind: 'tires' },
  { x: -5, z: -4, kind: 'tires' },
  { x: -5, z: 4, kind: 'barrel' },
  { x: 5, z: -4, kind: 'barrel' },
]
export function layout(field?: Field) {
  const arena = field?.use === 'crate' ? field : undefined
  const radius = clamp(arena?.radius ?? 16, 12, 28)
  const dots = (arena?.dots ?? defaults).slice(0, 128).filter((d) => Math.hypot(d.x, d.z) <= radius * 0.6 + 0.08)
  return { radius, dots }
}
export function radiusAt(radius: number, tick: number) {
  return radius - (radius - 3.1) * clamp((tick - 8 * Hz) / (limit - 8 * Hz), 0, 1)
}
export const submerged = (d: Dot, r: number) => Math.hypot(d.x, d.z) > r - 0.7
export const enum Out {
  In,
  Fell,
  Empty,
  Left,
}
export type Result = { points: number; detail: string }
// Wire: common header, then each tray's counters, tray pose and 24 independent
// world poses (x,y,z,qx,qy,qz,qw). All offsets are in scalars, never bytes.
export const enum Head {
  Tick,
  Radius,
  Clinks,
  Breaks,
  Hits,
  Active,
  Count,
}
export const enum Slot {
  Held,
  Out,
  Dash,
  Boost,
  Pose,
}
export const row = (i: number) => Head.Count + i * (Slot.Pose + 7 * (1 + bottles))
export type Input = { setup: Setup } | { masks: number[] }
export type Update = { state: Float32Array; results?: Result[] }
