import { MathUtils, type Vector3 } from 'three'

import type { Pin } from './Pattern'

const ramp = MathUtils.smoothstep
export const dropLimit = 1.6
export const settledSize = (value: number) => Math.min(value, dropLimit)
export const expansion = (value: number) => ramp(value, dropLimit, 2)
export const bindingInset = (row: number, flare: number) => .016 * flare * ramp(row, 1.315, 1.357)
export const cupEdge = (x: number) => 1.352 + .025 * Math.exp(-(((x-.065)/.054)**2)) - .036*ramp(x,.054,.17)

export function fitElastic(pin: Pin) {
  if (!pin.flare || !pin.course || pin.course < 1.32) return
  // Soft compression at the top binding, with a round return above it.
  const ax = Math.abs(pin.pos.x)
  const d = pin.course + bindingInset(pin.course, pin.flare) - cupEdge(ax)
  const support = pin.flare * (1-ramp(ax,.06,.078))
  pin.pos.z += support * (.014*Math.exp(-(((d-.012)/.012)**2)) - .005*Math.exp(-(((d+.003)/.009)**2)))
}
export const sideSize=(value=0)=>Number.isFinite(value)?MathUtils.clamp(value,-1,2):0
// C1 onset at +100; each side has its own mass and equilibrium.
export function extra(value:number){
  const t=MathUtils.clamp(value-1,0,1)
  return t*t*(2-t)
}

// A full master and side already carry part of the load at 100. Fade that
// advance out as the side approaches the shared 160 resting position.
export function gravityLoad(master: number, value: number) {
  const size = settledSize(value)
  const early = ramp(size, .3, dropLimit) * ramp(dropLimit, 1, 2)
  return MathUtils.lerp(ramp(size, 1, 2), early, ramp(master, 0, 1))
}

// Sample the neutral FBX, never coordinates already moved by belly/torso sliders.
// A compact mask leaves the rib cage fixed even at the maximum combined setting.
export function sculptBust(p: Vector3, pin: Pin, joints: number[], chest: number, left: number, right: number) {
  const { x, y, z } = pin.pos
  const ax = Math.abs(x)
  if (y <= 1.245 || y >= 1.4 || z <= 0.045 || ax >= 0.145) return
  const side = x > 0 ? 0 : 1
  const slot = pin.joints.indexOf(joints[side])
  if (slot < 0 || !pin.weights[slot]) return
  const value = side ? right : left
  const trim = Math.min(value, 1)
  const mix = trim * (1 - 0.48 * Math.max(0, trim * chest))
  const load = extra(settledSize(value))
  const h = y - 1.303
  const lower = ramp(y, 1.245, 1.303)
  const vertical = lower ** 0.72 * (1 - ramp(y, 1.306, 1.4)) ** 0.83
  const radial = ramp(ax, 0, 0.046) * (1 - ramp(ax, 0.088, 0.145)) * ramp(z, 0.045, 0.117)
  const mask = vertical * radial * (0.76 + 0.24 * ramp(pin.weights[slot], 0, 0.74))
  const volume = chest * 0.73 + mix
  p.x += Math.sign(x) * mask * (ramp(ax, 0, 0.091) * 0.007 * volume + ax * 0.052 * chest + load * (0.005 + 0.22 * (ax - 0.06)))
  p.y += mask * ((0.09 * h - 0.003) * volume + load * (0.09 * h - 0.015))
  p.z += mask * (0.036 * chest + 0.018 * mix + load * (0.022 + 0.005 * (1 - ramp(y, 1.265, 1.328))))
}
