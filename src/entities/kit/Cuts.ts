import * as T from 'three'
import { boundary, bell, sleeve } from './Pattern'
import type { Part } from './Tailoring'

const { smoothstep: ramp } = T.MathUtils
const { abs, min, max } = Math
const sinWave=(a:number,z:number,y:number)=>Math.sin(104*a+19*z+8*y)+.44*Math.cos(146*a-33*z+26*y)

// Union the strap and bodice with a radiused corner. A hard max leaves a
// notch at the join and makes the binding turn through a right angle.
function join(a: number, b: number, radius: number) {
  const overlap = max(0, radius - abs(a - b))
  return max(a, b) + overlap * overlap / (4 * radius)
}

function swimTop(x: number, y: number, z: number) {
  const front = ramp(z, -.038, .064)
  const flank = ramp(x, .077, .152)
  const hem = 1.218 + .006 * flank
  // The straps sweep together into a low V at the back and widen at the
  // attachments. Keep them parallel on top of the shoulders.
  const back = (1 - front) * (1 - ramp(y, 1.304, 1.449))
  const axis = .091 - .057 * back
  const strap = .019 + .003 * back - abs(x - axis)
  // Widened front courses can extend past the armhole in X; only cut the
  // true side of the torso, never a second hole through the front panel.
  const forward = ramp(z, .057, .104)
  const arch = 1.35 + .033 * ramp(x, 0, .084) - (.052 - .044 * forward) * flank
  const scoop = 1.28 + .019 * flank
  const top = T.MathUtils.lerp(scoop, arch, front)
  return min(y - hem, join(top - y, strap, .037), .16 + .045 * forward - x + max(0, 1.32 - y))
}

// Cut the fabric in bind metres, independently of dye and body topology.
export function edgeDistance(p: T.Vector3, female: boolean, part: Part, cut: number): number {
  if (cut < 5 || part === 'socks') return boundary(p, female, part, cut)
  const arm = sleeve(p, female),
    x = abs(p.x),
    { y, z } = p
  const side = ramp(x, 0.054, female ? 0.17 : 0.154)
  if (part === 'lower') {
    if (arm > 0.04) return -0.1
    if (cut === 12) {
      const x0 = female ? .094 : .119
      const band = .012-abs(y-.746-.036*(x-x0))
      const tab = min(.014-abs(x-x0-.032*ramp(y,.74,.98)),y-.752,1.012-y,z-.024)
      return max(edgeDistance(p,female,part,9),band,tab)
    }
    if (female && cut === 9) {
      // Cut on the pelvis ring, not on the two separate leg islands.
      // The front dips toward the common fork and sweeps up at the hip.
      const outer = ramp(x, .006, .154)
      const seat = ramp(-z, -.007, .082)
      const top = 1.012 + .025 * outer + .014 * seat
      const leg = .883 + .083 * ramp(x,.023,.16) - seat * (.024+.009*outer)
      return min(top - y, y - leg)
    }
    const waist = cut === 9 ? 1.014 + 0.03 * side : cut === 5 ? 1.047 : 1.082
    let end = 0.757
    if (cut === 9) end = 0.802 + 0.119 * side - 0.022 * ramp(-z, 0, 0.08)
    if (cut === 5) end = 0.792 + 0.035 * side
    if (cut === 6) end = 0.614 + 0.031 * bell(x - 0.18, 0.045)
    if (cut === 11) end = 0.848 + 0.045 * side
    return min(waist - y, y - end)
  }
  const h = y + (female ? 0.062 : 0),
    front = ramp(z, 0.008, 0.076)
  // The sleeve coordinate is clamped at the armhole. Continue its signed
  // distance inward so that the binding never floods a sleeveless panel.
  const inset = max(0, (female ? 0.138 : 0.193) - x, 1.37 - h)
  if (cut === 12) {
    const base = edgeDistance(p,female,part,9)
    const sleeve = min(arm-.097, (female?.456:.49)-arm)
    const line = (female?1.466:1.518) - .76*x
    const harness = min(.014-abs(y-line),.114-x,z+.002,x+.003)
    return max(sleeve,base,harness)
  }
  if (cut === 9 && female) return swimTop(x, y, z)
  if (cut === 9 || cut === 7) {
    const swim = cut === 9
    const bust = (swim ? 1.414 : 1.443) + 0.025 * bell(x - 0.065, 0.054) - 0.036 * side
    const strap = (swim ? 0.020 : 0.029) - abs(x - (female ? 0.092 : 0.118))
    const start = swim ? 1.254 + 0.012 * side : 1.045 + (female ? 0.062 : 0)
    return min(h - start, 0.019 - arm + inset, max(bust - h, strap))
  }
  if (cut === 8) {
    // Pointed basque with detached bell sleeves and an open shoulder.
    const corset = min(
      0.005 - arm + max(inset, female ? .027 * ramp(z, .044, .093) : 0),
      1.451 - 0.038 * side - h + 0.024 * bell(x - 0.071, 0.036),
      y - 1.014 - 0.081 * side,
    )
    return max(corset, min(arm - 0.118, 0.504 - arm))
  }
  const tennis = cut === 10,
    big = cut === 6,
    short = cut === 11
  const cuff = big ? 0.248 : tennis ? 0.045 : short ? 0.117 : 0.169
  const opening = max(
    x - (tennis ? 0.086 : 0.08),
    (tennis ? 1.435 + 0.86 * x : 1.48 + 4.8 * x * x) - h + 0.032 * (1 - front),
  )
  const waist = big ? 0.957 : short ? 1.167 : tennis ? 1.048 : 1.02
  return min(cuff - arm, opening, y - waist + (big ? 0.018 * bell(z, 0.055) : 0))
}

export function allowance(p: T.Vector3, female: boolean, part: Part, cut: number, edge: number, arm: number): number {
  const { x, y, z } = p
  if (part === 'lower') {
    if(cut===12) return y<.894?.008:.006
    if (female && cut === 9) return .005 + .001 * bell(edge-.006,.004)
    if (cut === 11) return .0035
    const room = cut === 6 ? 0.019 + 0.014 * (1 - ramp(y, 0.64, 0.92)) : cut === 5 ? 0.012 : cut === 9 ? 0.009 : 0.007
    return room * (0.43 + 0.57 * ramp(abs(x), 0.008, 0.06))
  }
  if(cut===12){
    if(arm<.066)return allowance(p,female,part,9,edge,arm)
    const u=ramp(arm,.115,.207)*(1-ramp(arm,.354,female?.438:.47))
    const crease=sinWave(arm,z,y)
    return .011+u*(.035+.005*crease)+.005*bell(edge-.011,.006)
  }
  if (cut === 8)
    return arm > 0.06 ? 0.01 + 0.035 * ramp(arm, 0.29, 0.505) : 0.014 + 0.006 * bell(x, 0.04) * ramp(z, 0.055, 0.1)
  if (cut === 6 || cut === 5 || cut === 11) {
    const loose = cut === 6
    const drop = arm > 0.04 ? ramp(arm, 0.04, 0.235) : 1 - ramp(y, 1.04, 1.35)
    return (loose ? 0.023 : 0.014) + drop * (loose ? 0.019 : 0.007) + 0.003 * bell(edge - 0.008, 0.005)
  }
  if (cut === 9) return 0.0055 + 0.003 * bell(y - (female ? 1.31 : 1.36), 0.07)
  return cut === 10 ? .0065+.0015*bell(edge-.008,.005) : 0.013
}