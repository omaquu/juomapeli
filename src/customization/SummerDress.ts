import * as T from 'three'
import type { Look } from '../core/Types'
import { material } from '../entities/kit/Fabric'
import type { Pattern } from '../entities/kit/Pattern'

import { tennisFit } from '../entities/kit/cloth/TennisFit'

const { smoothstep: ramp, lerp } = T.MathUtils
const { abs, sin, cos, max, min, PI } = Math

// Measure the already-shaped mesh, not a second approximation from sliders.
// A waist belt and the lower yoke have different centres on the two rigs.
function profile(pattern: Pattern, top: number, bottom: number) {
  let width = 0,
    front = -Infinity,
    back = Infinity
  for (const {
    pos: { x, y, z },
  } of pattern.pins) {
    if (y < bottom || y > top || abs(x) > 0.29) continue
    width = max(width, abs(x))
    front = max(front, z)
    back = min(back, z)
  }
  return { width, center: (front + back) * 0.5, depth: (front - back) * 0.5 }
}

// A continuous yoke, flared panels and a turned-under hem. All courses,
// including the hidden return, stay on the same bones and spring channels.
export function pleatedSkirt(body: T.SkinnedMesh, pattern: Pattern, look: Look, cut: number) {
  const { female, local } = pattern
  const bone = (f: string, m: string) => body.skeleton.bones.findIndex((b) => b.name === (female ? f : m))
  const pelvis = bone('spine', 'pelvis'),
    left = bone('thighL', 'thigh_l'),
    right = bone('thighR', 'thigh_r')
  const mini = cut === 11,
    goth = cut === 8,
    long = cut === 7,
    tennis = cut === 10
  const length = mini ? 0.231 : goth ? 0.349 : long ? 0.526 : tennis ? 0.333 : 0.391
  const flare = mini ? 0.038 : goth ? 0.094 : long ? 0.143 : 0.084
  const folds = mini ? 14 : goth ? 12 : long ? 9 : tennis ? 18 : 16
  const waist = profile(pattern, 1.103, 1.07),
    hip = profile(pattern, 1.04, 0.859)
  const cols = folds * 8,
    rows = long ? 24 : 17
  const fitted = tennis ? tennisFit(body, pattern, rows, length) : null
  const lumbar = bone('spine001', 'spine_01')
  const g = new T.BufferGeometry()
  const joints: number[] = [],
    weights: number[] = [],
    bounce: number[] = [],
    ripple: number[] = [],
    wind: number[] = []
  const pos: number[] = [],
    uv: number[] = [],
    tailoring: number[] = [],
    faces: number[] = []
  const origin = new T.Vector3().applyMatrix4(local),
    p = new T.Vector3()
  // Return the belt under the tucked shirt. Without this inner course a
  // raised knee opens a sightline straight down to the lining at the waist.
  for (let row = -1; row <= rows + 4; row++) {
    const j = max(0, row)
    const turn = (max(0, j - rows) * PI) / 4
    const v = min(j / rows, 1)
    let arc = 0,
      prevX = 0,
      prevZ = 0
    const start = uv.length
    for (let i = 0; i <= cols; i++) {
      const a = (i / cols) * PI * 2 - PI,
        s = sin(a),
        c = cos(a)
      const phase = a * folds + (long ? 0.82 : 0.19) * v
      const crease = cos(phase) - (tennis || mini ? 0.29 : 0.08) * cos(2 * phase)
      const bias = goth ? -0.087 * s + 0.028 * cos(6 * a) : long ? -0.031 * c + 0.012 * sin(3 * a) : 0.006 * cos(4 * a)
      const drop = length + bias,
        h = v * drop
      const spread = ramp(h, 0, 0.135),
        pleating = ramp(h, 0.033, 0.24)
      const belt = 0.004 * (1 - ramp(h, 0.019, 0.032))
      const pleat = crease * pleating * (tennis ? 0.0075 : mini ? 0.009 : long ? 0.019 : 0.013)
      const radius = 0.00085
      const fit = fitted?.(j, s, c)
      const inside = row < 0 ? (tennis ? 0.016 : 0.036) : 0
      const offset = (tennis ? 0.25 : 1) * belt + pleat - radius * (1 - cos(turn)) - inside
      const width = (fit?.distance ?? lerp(waist.width + 0.023, hip.width + 0.027, spread) + flare * v * v) + offset
      const depth =
        (fit?.distance ?? lerp(waist.depth + 0.022, hip.depth + 0.042, spread) + flare * 0.74 * v * v) + offset
      const center = fit?.center ?? lerp(waist.center, hip.center, spread)
      const x = width * s,
        y = 1.091 - h - radius * sin(turn) - inside * 0.25,
        z = center + depth * c
      if (i) arc += Math.hypot(x - prevX, z - prevZ)
      prevX = x
      prevZ = z
      const index = pos.length / 3
      p.set(x, y, z)
        .applyMatrix4(local)
        .toArray(pos, index * 3)
      tailoring.push(x, y, z, 1 - 0.115 * pleating * (1 - cos(phase)))
      uv.push(min(h, drop - h), arc)
      const side = ramp(abs(s), 0.22, 0.95)
      const hipWeight = female
        ? ramp(h, 0.093 - 0.058 * side, 0.226 - 0.009 * side)
        : 0.102 + 0.87 * ramp(h, 0.004, 0.238 - 0.073 * side)
      const carry = fit
        ? lerp(hipWeight * 0.975, fit.carry, fit.weight)
        : (0.875 + 0.062 * c) * ramp(h, 0.05, min(0.255, drop * 0.8))
      const blend = fit
        ? lerp(ramp(x, -0.067, 0.067), fit.blend, fit.weight * ramp(fit.carry, 0, 0.2))
        : ramp(s, -0.46, 0.46)
      const lumbarWeight = (female ? 0.18 + 0.075 * c : 0.155 - 0.078 * c) * (1 - ramp(h, 0, 0.089))
      const spine = min(1 - carry, fit ? lerp(lumbarWeight, fit.spine, fit.weight) : lumbarWeight)
      joints.push(pelvis, left, right, lumbar)
      weights.push(1 - carry - spine, carry * blend, carry * (1 - blend), spine)
      const release = ramp(h, 0.036, drop)
      p.set(0, 0.006 * release, 0)
        .applyMatrix4(local)
        .sub(origin)
        .toArray(bounce, index * 3)
      p.set(0.009 * s, 0.015 * cos(a * 3), 0.015 * c)
        .multiplyScalar(release * v * (tennis ? 0.47 : 1))
        .applyMatrix4(local)
        .sub(origin)
        .toArray(ripple, index * 3)
      p.set(0, 0.018, 0.036 * c - 0.014)
        .multiplyScalar(release * v * (tennis ? 0.3 : 1))
        .applyMatrix4(local)
        .sub(origin)
        .toArray(wind, index * 3)
      if (i && row >= 0) {
        const above = index - cols - 1
        faces.push(above - 1, index - 1, above, above, index - 1, index)
      }
    }
    // Use fixed bind arc fractions with an integer number of repeats at the
    // back seam. The print never swims as each thigh carries its own panel.
    for (let n = start + 1; n < uv.length; n += 2) uv[n] = (uv[n] / arc) * (long ? 1.44 : 1.26)
  }
  g.userData.cols = cols
  g.userData.rows = rows + 1
  g.setIndex(faces)
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('tailoring', new T.Float32BufferAttribute(tailoring, 4))
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  g.computeVertexNormals()
  const normals = g.attributes.normal
  for (let j = 0; j < normals.count; j += cols + 1) {
    p.fromBufferAttribute(normals, j)
      .add(origin.fromBufferAttribute(normals, j + cols))
      .normalize()
    for (const i of [j, j + cols]) normals.setXYZ(i, p.x, p.y, p.z)
  }
  g.morphTargetsRelative = true
  g.morphAttributes.position = [bounce, ripple, wind].map((data, i) => {
    const attr = new T.Float32BufferAttribute(data, 3)
    attr.name = ['impact', 'fabric', 'wind'][i]
    return attr
  })
  return new T.SkinnedMesh(g, material(look, 'skirt', '#ffffff'))
}