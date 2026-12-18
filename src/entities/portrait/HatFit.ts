import * as T from 'three'
import { capRows, knitRows } from '../../customization/KumpuCaps'

const { smoothstep, lerp } = T.MathUtils

// Some low-poly tails have a single 14 cm edge from crown to shoulder.
// Split that edge at the band before tucking, otherwise animation of a free
// endpoint can pull the triangle through a perfectly fitted cap. Share the
// split vertex with the neighbouring face to keep normals continuous.
function pinHem(g: T.BufferGeometry, plane: number, tilt?: (x: number, z: number) => number) {
  const p = g.attributes.position,
    indices = g.index!.array
  const d = Float32Array.from({ length: p.count }, (_, i) => p.getY(i) - plane - (tilt?.(p.getX(i), p.getZ(i)) ?? 0))
  const midpoints = new Map<number, number>(),
    extra: number[] = [],
    triangles: number[] = []
  function split(a: number, b: number) {
    if (d[a] < 0 === d[b] < 0 || (!tilt && Math.abs(d[a] - d[b]) < 0.032)) return -1
    const key = Math.min(a, b) * p.count + Math.max(a, b)
    let m = midpoints.get(key)
    if (m === undefined) {
      const t = d[a] / (d[a] - d[b])
      m = p.count + extra.length / 3
      extra.push(lerp(p.getX(a), p.getX(b), t), lerp(p.getY(a), p.getY(b), t), lerp(p.getZ(a), p.getZ(b), t))
      midpoints.set(key, m)
    }
    return m
  }
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    const ab = split(a, b),
      bc = split(b, c),
      ca = split(c, a)
    if (ab >= 0 && bc >= 0) triangles.push(a, ab, c, ab, b, bc, ab, bc, c)
    else if (bc >= 0 && ca >= 0) triangles.push(b, bc, a, bc, c, ca, bc, ca, a)
    else if (ca >= 0 && ab >= 0) triangles.push(c, ca, b, ca, a, ab, ca, ab, b)
    else if (ab >= 0) triangles.push(a, ab, c, ab, b, c)
    else if (bc >= 0) triangles.push(b, bc, a, bc, c, a)
    else if (ca >= 0) triangles.push(c, ca, b, ca, a, b)
    else triangles.push(a, b, c)
  }
  if (!extra.length) return
  const positions = new Float32Array(p.array.length + extra.length)
  positions.set(p.array)
  positions.set(extra, p.array.length)
  g.setAttribute('position', new T.BufferAttribute(positions, 3))
  g.deleteAttribute('normal')
  g.setIndex(triangles)
}
// The draft faces +X, head socket +Z. Use *absolute* draft scales to avoid
// inheriting the registry's preview scale twice. Head size is on the socket.
export function hatFit(hat: number, female: boolean) {
  const knit = hat === 3 || hat === 8 || hat === 9,
    ears = hat === 2,
    crown = hat === 5,
    phones = hat === 7
  const rows = knit ? knitRows : capRows
  const base = knit ? 167 : crown ? 202 : phones ? 116 : ears ? 235 : 172
  // [hem, fore/aft, depth, rise, width]. Fit each skull, not the jaw or
  // the outside of the haircut. Keep some loft above the parietal ridge.
  const [hem, z0, sx, sy, sz] = knit
    ? female
      ? [31, -18, 1.025, 1.18, 0.945]
      : [16, -23, 0.79, 0.92, 0.685]
    : hat === 1
      ? female
        ? [40, -19, 0.845, 0.94, 0.768]
        : [23, -21, 0.65, 0.72, 0.56]
      : female
        ? [
            crown ? 76 : phones ? -18 : ears ? 108 : 43,
            -23,
            0.918,
            phones ? 1.035 : ears ? 1 : 1.06,
            ears ? 1.09 : 0.863,
          ]
        : [
            crown ? 45 : phones ? -22 : ears ? 76 : 24,
            -19,
            0.735,
            phones ? 0.81 : ears ? 0.8 : 0.86,
            ears ? 0.84 : 0.678,
          ]
  const y0 = hem - base * sy
  function place(gear: T.Object3D) {
    gear.scale.set(sx, sy, sz)
    gear.position.set(0, y0 / 1000, z0 / 1000)
  }
  function tuck(g: T.BufferGeometry) {
    if (knit) {
      // Follow the raised brow: a horizontal split can swallow the bangs.
      pinHem(
        g,
        (hem - sy * 7) * 0.001,
        (x, z) => 0.018 * sy * Math.cos(Math.atan2((x * 1000) / sz, (z * 1000 - z0) / sx + 5)),
      )
    } else if (!phones && !ears) pinHem(g, (hem - sy * (hat === 1 ? 15 : 7)) * 0.001)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      let x = (p.getX(i) * 1000) / sz,
        y = (p.getY(i) * 1000 - y0) / sy,
        z = (p.getZ(i) * 1000 - z0) / sx
      if (phones) {
        // Clear only the headband and both cushions, not the whole crown.
        const band = 1 - smoothstep(Math.abs(z + 8), 29, 65)
        const side = 1 - smoothstep(Math.hypot(z + 5, y - 116), 67, 112)
        const r = Math.hypot(x / 141, Math.max(0, y - 139) / 155)
        const k = lerp(1, 1 / Math.max(1, r), band)
        x = lerp(x * k, Math.sign(x) * Math.min(Math.abs(x * k), 135), side)
        if (y > 139) y = 139 + (y - 139) * k
      } else if (ears) {
        const t = smoothstep(y, 191, 253) * (1 - smoothstep(Math.abs(z + 12), 41, 89))
        y -= t * Math.max(0, y - 266)
      } else if (crown) {
        const w = smoothstep(y, 163, 193)
        const k = lerp(1, 1 / Math.max(1, Math.hypot(x / 130, (z + 4) / 137)), w)
        x *= k
        z = (z + 4) * k - 4
      } else {
        // Pull the upper silhouette into the *actual* cross-section on the
        // pattern, including knit rise, faceted panels and integrated brims.
        const edge = knit ? 167 + (18 * (z + 5)) / Math.max(1, Math.hypot(z + 5, x)) : hat === 1 ? 162 : 172
        // The OBJ has some long triangles crossing the hem. Start blending
        // below it, leaving the full, inset profile at both ends of a crossing.
        const w = knit ? smoothstep(y, edge - 26, edge - 8) : smoothstep(y, edge - 64, edge - 24)
        if (!w && hat !== 4) continue
        y = Math.min(rows[rows.length - 1][0] - 13, y)
        let j = 1
        while (y > rows[j][0]) j++
        const a = rows[j - 1],
          b = rows[j],
          t = Math.max(0, (y - a[0]) / (b[0] - a[0]))
        const center = lerp(a[3]!, b[3]!, t)
        // Leave the fringe outside the temple, even on the narrower GLB.
        // Allow for the cuff's 6 mm return and faceted polygon inset.
        const inset = knit ? 8.5 : hat === 1 ? 4 : 11
        const rx = lerp(a[2], b[2], t) - inset,
          rz = lerp(a[1], b[1], t) - inset
        const k = lerp(1, 1 / Math.max(1, Math.hypot(x / rx, (z - center) / rz)), w)
        x *= k
        z = (z - center) * k + center
        if (hat === 4) {
          const disc = 1 - smoothstep(Math.abs(z + 8), 56, 101)
          x = lerp(x, Math.sign(x) * Math.min(Math.abs(x), 131), disc * smoothstep(y, 58, 98))
        }
      }
      p.setXYZ(i, x * sz * 0.001, (y * sy + y0) * 0.001, (z * sx + z0) * 0.001)
    }
    g.computeVertexNormals()
  }
  return { place, tuck }
}
