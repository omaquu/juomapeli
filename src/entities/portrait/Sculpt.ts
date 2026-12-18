import * as T from 'three'
import type { Look } from '../../core/Types'

const { smoothstep: ramp } = T.MathUtils
const bell = (v: number, span: number) => Math.exp(-((v / span) ** 2))

// Millimetres relative to the head socket. Keep the hairline and cap fixed.
export function stretch(y: number, amount = 0) {
  return (y - 22) * 0.119 * amount * (1 - ramp(y, 0, 35))
}

// Refine just the facial patch of the GLB. Keep every original vertex index,
// including the moving seam. Each interior edge gets one shared midpoint.
function refine(g: T.BufferGeometry) {
  const p = g.attributes.position,
    idx = g.index!,
    points = Array.from(p.array),
    indices: number[] = []
  const edges = new Map<number, number>()
  function split(a: number, b: number) {
    if (Math.min(p.getZ(a), p.getZ(b)) < 0.021 || Math.min(p.getY(a), p.getY(b)) < -0.133) return -1
    const key = Math.min(a, b) * p.count + Math.max(a, b)
    let mid = edges.get(key)
    if (mid === undefined) {
      mid = points.length / 3
      edges.set(key, mid)
      for (let k = 0; k < 3; k++) points.push((p.getComponent(a, k) + p.getComponent(b, k)) * 0.5)
    }
    return mid
  }
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i),
      b = idx.getX(i + 1),
      c = idx.getX(i + 2),
      d = split(a, b),
      e = split(b, c),
      f = split(c, a)
    if (d >= 0 && e >= 0 && f >= 0) indices.push(a, d, f, d, b, e, f, e, c, d, e, f)
    else if (d >= 0) indices.push(a, d, c, d, b, c)
    else if (e >= 0) indices.push(b, e, a, e, c, a)
    else if (f >= 0) indices.push(c, f, b, f, a, b)
    else indices.push(a, b, c)
  }
  g.setIndex(indices)
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.deleteAttribute('normal')
}

// Always warp a private copy, in socket millimetres. UVs follow the original
// landmarks so stretching a cheek never causes the lashes to slide over it.
export function sculpt(g: T.BufferGeometry, look: Look, scale: number, rim?: T.Vector3[]) {
  const f = look.body === 'female',
    w = look.faceWidth ?? 0,
    jaw = look.jaw ?? 0,
    cheeks = look.cheeks ?? 0
  if (!f) refine(g)
  const p = g.attributes.position,
    uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2),
    colors = new T.BufferAttribute(new Float32Array(p.count * 3), 3)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 1000,
      y = p.getY(i) * 1000,
      z = p.getZ(i) * 1000,
      ax = Math.abs(x)
    const front = ramp(z, 10, 42),
      side = ramp(z, -12, 25) * (1 - ramp(y, 0, 45)),
      lower = ramp(-y, 49, 102)
    const cheek = bell(y + 54, 28) * bell(ax - (f ? 62 : 46), 33) * side
    const taper = lower * bell(y + 99, 44) * ramp(z, 6, 36)
    const socket = bell(y + (f ? 19 : 25), 17) * bell(ax - (f ? 43 : 30), 20)
    const chin = front * ramp(-y, 85, 139)
    const width = 0.083 * w * side + 0.13 * jaw * taper + 0.078 * cheeks * cheek
    let X = x * (1 + 0.17 * Math.tanh(width / 0.17)),
      Y = y - (f ? 5 : 3) * jaw * chin,
      Z = z + cheek * cheeks * 5 + chin * jaw * 3
    Z += front * (bell(y + 1, 12) * bell(ax - 31, 25) * 2.1 - 2.2 * socket)
    if (f) {
      // Retain the FBX nose tip and mouth aperture. Lift the zygomatic arch,
      // draw in the lower cheeks, and round out the pointed underside.
      X *= 1 - 0.038 * cheek + 0.088 * chin * bell(ax, 28)
      Z +=
        front *
        (1.9 * bell(ax - 51, 24) * bell(y + 43, 19) +
          2.4 * bell(x, 10) * bell(y + 33, 17) +
          3.2 * bell(x, 23) * bell(y + 108, 15) -
          1.6 * bell(x, 13) * bell(y + 95, 6))
    } else {
      // Move the disproportionately low chin forward and up; break the
      // straight forehead-to-neck slope with nasal, lip and mental planes.
      X += x * side * (0.075 * bell(y + 46, 40) - 0.06 * taper)
      Y += ramp(z, 12, 39) * ramp(-y, 79, 141) * (19 + 6 * ramp(ax, 9, 44))
      Z +=
        front *
        (9 * bell(x, 9.5) * bell(y + 54, 13) +
          3.7 * bell(x, 10) * bell(y + 37, 23) +
          2.6 * bell(x, 21) * bell(y + 82, 6) -
          1.6 * bell(x, 18) * bell(y + 99, 7) +
          7 * bell(x, 27) * bell(y + 123, 17) +
          3.6 * bell(ax - 40, 20) * bell(y + 49, 25))
    }
    const faceV = Y
    const tip = (look.chinSharpness ?? 0) * ramp(-Y, 76, 115) * ramp(z, 22, 52)
    X *= 1 - 0.21 * tip * bell(ax, 57)
    Y += stretch(faceV, look.faceLength) * ramp(z, 4, 43) - 4.2 * tip * bell(ax, 22)
    Z += 3 * tip * bell(ax, 24)
    // The pinned cut stays at body scale. Feather the change over its
    // neighbours so the narrow submental loops don't fold at +10%.
    let factor = 1
    if (rim && scale !== 1 && y < -40 && z < 50) {
      let nearest = 0.032 ** 2
      for (const point of rim)
        nearest = Math.min(
          nearest,
          (point.x - x / 1000) ** 2 + (point.y - y / 1000) ** 2 + (point.z - z / 1000) ** 2,
        )
      factor += (1 / scale - 1) * (1 - ramp(Math.sqrt(nearest), 0, 0.032))
    }
    p.setXYZ(i, (X * factor) / 1000, (Y * factor) / 1000, (Z * factor) / 1000)
    // Under-jaw ambient occlusion fades before reaching the skin seam.
    const shade =
      (f ? 0.18 : 0.24) * ramp(-y, f ? 89 : 92, f ? 113 : 134) * ramp(z, 14, 34) * (1 - ramp(z, 42, 67))
    const temple = f ? front * ramp(ax, 43, 96) * bell(y + 9, 65) : 0
    const ear = f ? ramp(ax, 74, 96) * bell(y + 29, 45) * (1 - ramp(z, -7, 26)) : 0
    const brow = f ? front * bell(y - 14, 26) : 0
    const rouge = f ? side * ramp(ax, 27, 73) * bell(y + 64, 32) : 0
    const cool = f ? front * bell(y + 37, 73) : 0
    colors.setXYZ(
      i,
      1 - shade * 0.7 - temple * 0.12 - brow * 0.07 - ear * 0.055,
      1 - shade - temple * 0.22 - brow * 0.15 - rouge * 0.11 - ear * 0.24,
      1 - shade * 0.91 - temple * 0.085 - brow * 0.04 - rouge * 0.04 + cool * 0.11 + ear * 0.07,
    )
    // Route the nape along the top margin, never through an eye or lip.
    const u = x + Math.sign(x || 1) * (112 - ax) * (1 - ramp(z, 9, 31))
    // Keep the entire front throat on the bottom margin, including the
    // central under-chin triangle which crosses U and extends behind Z=0.
    const v = z < -20 && ax < (f ? 59 : 47) ? 113 : faceV
    uv.setXY(i, 0.5 + (u * 4.5) / 1024, 0.5 + (v * 4.5) / 1024)
  }
  g.setAttribute('uv', uv)
  g.setAttribute('color', colors)
  g.computeVertexNormals()
  // Soften the large changes of curvature across the sparse source triangles.
  // Do not smooth across the ears, back of skull or the moving neck cut.
  const n = g.attributes.normal,
    idx = g.index!,
    avg = Array.from({ length: p.count }, () => new T.Vector3()),
    v = new T.Vector3()
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i),
      b = idx.getX(i + 1),
      c = idx.getX(i + 2)
    v.fromBufferAttribute(n, a)
    avg[b].add(v)
    avg[c].add(v)
    v.fromBufferAttribute(n, b)
    avg[a].add(v)
    avg[c].add(v)
    v.fromBufferAttribute(n, c)
    avg[a].add(v)
    avg[b].add(v)
  }
  for (let i = 0; i < n.count; i++) {
    const k = ramp(p.getZ(i), 0.01, 0.04) * (f ? 0.35 : 0.68)
    v.fromBufferAttribute(n, i).lerp(avg[i].normalize(), k).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  }
}
