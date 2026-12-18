import * as T from 'three'
import type { Pattern } from '../Pattern'

const { sin, cos, PI, max, min, abs } = Math
const { smoothstep: ramp, lerp } = T.MathUtils

// A support envelope through the actual shorts, rather than a single ellipse
// fitted to the widest point of two thighs. Sample edges, not just vertices:
// the FBX has several courses with no vertices for more than 35 mm.
export function tennisFit(body: T.SkinnedMesh, pattern: Pattern, rows: number, length: number) {
  const lower = body.children.find((m) => m.userData.kitPart === 'lower') as T.SkinnedMesh
  const matrix = pattern.local.clone().invert()
  const pants = lower.geometry,
    pos = pants.attributes.position,
    indices = pants.index!
  const points = Array.from({ length: pos.count }, (_, i) =>
    new T.Vector3().fromBufferAttribute(pos, i).applyMatrix4(matrix),
  )
  const directions = Array.from({ length: 48 }, (_, i) => {
    const angle = (2 * PI * i) / 48
    return { x: sin(angle), z: cos(angle) }
  })
  const support = Array.from({ length: rows + 1 }, () => new Float32Array(directions.length).fill(-Infinity))
  const interval = length / rows
  function include(j: number, x: number, z: number) {
    const slice = support[j]
    for (let k = 0; k < directions.length; k++) {
      const d = directions[k]
      slice[k] = max(slice[k], d.x * x + d.z * z)
    }
  }
  for (let i = 0; i < indices.count; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = points[indices.getX(i + k)],
        b = points[indices.getX(i + ((k + 1) % 3))]
      if (a.y <= b.y) continue
      for (let j = max(0, Math.ceil((1.091 - a.y) / interval)); j <= rows; j++) {
        const y = 1.091 - j * interval
        if (y < b.y) break
        const t = (a.y - y) / (a.y - b.y)
        include(j, lerp(a.x, b.x, t), lerp(a.z, b.z, t))
      }
    }
  // The tucked shirt continues above the shorts; close the belt against its
  // actual support, including the asymmetrical front of the stretched fabric.
  // When either leg consumes more of the shorts' available length, a low
  // course can end up entirely below the shorts. Continue over the thigh.
  for (const { pos: p } of pattern.pins) {
    const j = Math.round((1.091 - p.y) / interval)
    if (j >= 0 && j <= rows && abs(p.x) < 0.29) include(j, p.x, p.z)
  }
  for (let j = 1; j <= rows; j++) if (!Number.isFinite(support[j][0])) support[j].set(support[j - 1])
  const { skinIndex, skinWeight } = pants.attributes
  const bones = body.skeleton.bones
  const samples = support.map(
    () => [] as { x: number; z: number; y: number; carry: number; spine: number; left: number }[],
  )
  points.forEach(({ x, y, z }, i) => {
    if (y < 0.823 || pants.userData.twin[i] !== i) return
    let carry = 0,
      spine = 0,
      left = 0
    for (let k = 0; k < 4; k++) {
      const name = bones[skinIndex.getComponent(i, k)].name,
        w = skinWeight.getComponent(i, k)
      if (name.startsWith('thigh')) {
        carry += w
        if (name === 'thighL' || name === 'thigh_l') left += w
      } else if (name.startsWith('spine') && name !== 'spine') spine += w
    }
    const j = Math.round((1.091 - y) / interval)
    for (let r = max(0, j - 2); r <= min(j + 2, rows); r++) samples[r].push({ x, y, z, carry, left, spine })
  })
  const fan = support.map((slice, j) => {
    const h = j * interval
    return directions.map((_, k) => {
      const prev = support[max(j - 1, 0)][k],
        next = support[min(j + 1, rows)][k]
      const smooth = 0.25 * prev + 0.5 * slice[k] + 0.25 * next
      // Keep the side seam nearly straight below the seat; release only the
      // last few centimetres. Leave room inside the valley of each pleat.
      const seat = Math.round(0.15 / interval)
      const base = max(slice[k] - 0.001, smooth, j >= seat ? support[seat][k] - 0.009 : -Infinity)
      return base + (j === 0 ? 0.012 : 0.009) + 0.012 * ramp(h, 0.035, 0.16) + 0.014 * ramp(h, 0.179, 0.35)
    })
  })
  return (j: number, s: number, c: number) => {
    const slice = fan[min(j, rows)]
    const center = (slice[0] - slice[24]) * 0.5
    let distance = Infinity
    for (let k = 0; k < directions.length; k++) {
      const { x, z } = directions[k],
        alignment = x * s + z * c
      if (alignment > 0.1) distance = min(distance, (slice[k] - center * z) / alignment)
    }
    // Transfer the moving yoke from nearby outer pins. Averaging avoids
    // imposing either the triangulation or the inseam on the skirt front.
    const x = s * distance,
      y = 1.091 - j * interval,
      z = center + c * distance
    let total = 0,
      carry = 0,
      spine = 0,
      left = 0
    if (y > 0.857)
      for (const p of samples[j]) {
        const d = (p.x - x) ** 2 + (p.z - z) ** 2 + 1.6 * (p.y - y) ** 2
        if (d > 0.0049) continue
        const w = (0.0049 - d) ** 2 / (d + 0.00045)
        total += w
        carry += p.carry * w
        spine += p.spine * w
        left += p.left * w
      }
    return {
      center,
      distance,
      weight: total ? ramp(y, 0.857, 0.907) : 0,
      carry: min(1, carry / (total || 1)),
      spine: spine / (total || 1),
      blend: left / (carry || 1),
    }
  }
}