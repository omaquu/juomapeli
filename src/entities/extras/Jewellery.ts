import * as T from 'three'
import { Trim, sheet, type Point } from '../../customization/Trim'
import type { Look } from '../../core/Types'

const velvet = '#211729',
  silver = '#d6dbe8',
  gold = '#f5cb70',
  ruby = '#dd2155'
const { sin, cos, PI } = Math
const count = 40

// Project a tilted band onto the actual bind-space neck. The male nape rises
// much higher than the throat. Ignore the jaw by casting from inside out.
function collar(skin: T.SkinnedMesh, female: boolean) {
  const {
    index,
    attributes: { tailoring, skinIndex, skinWeight },
  } = skin.geometry
  const triangles: { ids: number[]; tri: T.Triangle }[] = []
  const vec = (i: number) => new T.Vector3().fromBufferAttribute(tailoring, i).multiplyScalar(1000)
  for (let i = 0; i < index!.count; i += 3) {
    const a = index!.getX(i)
    if (tailoring.getY(a) < 1.405 || Math.abs(tailoring.getX(a)) > 0.15) continue
    const b = index!.getX(i + 1),
      c = index!.getX(i + 2)
    triangles.push({ ids: [a, b, c], tri: new T.Triangle(vec(a), vec(b), vec(c)) })
  }
  const z = female ? -13 : -23
  function sample(t: number, dy: number) {
    const y = (female ? 1491 - 4 * cos(t) : 1545 - 25 * cos(t) - 7 * cos(t) ** 2) + dy
    const ray = new T.Ray(new T.Vector3(0, y, z), new T.Vector3(sin(t), 0, cos(t)))
    const v = new T.Vector3(),
      w = new T.Vector3()
    let r = Infinity
    const weights = new Map<number, number>()
    for (const { ids, tri } of triangles) {
      if (!ray.intersectTriangle(tri.a, tri.b, tri.c, false, v)) continue
      const d = v.distanceTo(ray.origin)
      if (d >= r || !tri.getBarycoord(v, w)) continue
      r = d
      weights.clear()
      ids.forEach((id, j) => {
        for (let k = 0; k < 4; k++) {
          const bone = skinIndex.getComponent(id, k),
            mass = w.getComponent(j) * skinWeight.getComponent(id, k)
          if (mass > 0) weights.set(bone, (weights.get(bone) ?? 0) + mass)
        }
      })
    }
    return { r, y, weights }
  }
  const rings = Array.from({ length: count }, (_, i) => {
    const t = (i * 2 * PI) / count,
      mid = sample(t, 0),
      low = sample(t, -10),
      high = sample(t, 10)
    return { t, mid, low, high }
  })
  function pin(i: number) {
    return rings[(i + count) % count]
  }
  function at(i: number, h = 0, offset = 4): Point {
    const { t, mid, low, high } = pin(i),
      edge = h < 0 ? low : high
    const radius = Number.isFinite(mid.r) ? mid.r : female ? 38 : 65
    const r = radius + (Number.isFinite(edge.r) ? (edge.r - radius) * Math.abs(h) * 0.1 : 0) + offset
    return [sin(t) * r, mid.y + h, z + cos(t) * r]
  }
  function skinBand(g: T.BufferGeometry) {
    const p = g.attributes.position,
      joints: number[] = [],
      weights: number[] = []
    for (let i = 0; i < p.count; i++) {
      const u = (Math.atan2(p.getX(i), p.getZ(i) - z * 0.001) * count) / (2 * PI)
      const left = Math.floor(u),
        fraction = u - left,
        m = new Map<number, number>()
      for (const k of [0, 1]) {
        for (const [j, w] of pin(left + k).mid.weights) m.set(j, (m.get(j) ?? 0) + w * (k ? fraction : 1 - fraction))
      }
      const best = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4)
      if (!best.length) return false
      for (let j = 0; j < 4; j++) {
        joints.push(best[j]?.[0] ?? 0)
        weights.push(best[j]?.[1] ?? 0)
      }
    }
    // Undo only the import scale and bind transform, not the current pose.
    const s = 1 / (female ? 0.0113 : 1.84)
    g.applyMatrix4(
      skin.bindMatrix
        .clone()
        .invert()
        .scale(new T.Vector3(s, s, s)),
    )
    g.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
    g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
    return true
  }
  return { at, skinBand }
}

function stone(a: Trim, x: number, y: number, z: number, r: number, c: string) {
  a.add(c, new T.OctahedronGeometry(r).scale(0.77, 1, 0.58).translate(x, y, z))
  a.bead('#fff2d6', x - r * 0.17, y + r * 0.25, z + r * 0.36, r * 0.115)
}
function cross(a: Trim, x: number, y: number, z: number, r: number) {
  a.add(silver, new T.BoxGeometry(r * 0.36, r * 2, r * 0.33).translate(x, y, z))
  a.add(silver, new T.BoxGeometry(r * 1.35, r * 0.36, r * 0.33).translate(x, y + r * 0.28, z))
  stone(a, x, y + r * 0.28, z + r * 0.19, r * 0.28, ruby)
}
function drops(head: T.Group, female: boolean, cut: number) {
  const a = new Trim(head)
  for (const s of [-1, 1]) {
    const x = (female ? 84 : 78) * s,
      y = female ? -58 : -43,
      z = female ? -25 : -28
    a.bead(silver, x, y, z, 5.5)
    a.add(silver, new T.TorusGeometry(6.7, 1.3, 5, 16).rotateY(0.7 * s).translate(x, y - 7, z))
    if (cut === 3) cross(a, x, y - 24, z, 11)
    else stone(a, x, y - 22, z, 11, cut === 4 ? ruby : '#aa6af1')
  }
  a.done()
  head.children.at(-1)!.name = 'Korvakorut'
}

export function jewellery(skin: T.SkinnedMesh, head: T.Group, look: Look, cut: number) {
  const female = look.body === 'female',
    { at, skinBand } = collar(skin, female)
  const node = new T.Group(),
    a = new Trim(node),
    trim = cut === 4 ? gold : silver
  const h = cut === 1 ? 6 : 10
  const strip = (colour: string, lo: number, hi: number, start = 4, end = 4) =>
    a.add(
      colour,
      sheet(count, 1, (u, v) => at(Math.round(u * count), v ? hi : lo, v ? end : start)),
    )
  strip(velvet, -h, h)
  strip(velvet, h, h, 4, -1)
  strip(velvet, -h, -h, -1, 4)
  for (const sign of [-1, 1]) {
    if (cut !== 1) strip(cut === 2 ? '#736b7d' : trim, sign * h - 1, sign * h + 1, 4.6, 4.6)
    if (cut !== 1)
      for (let k = 3; k < 20; k += cut === 2 ? 2 : 4) {
        const [x, y, z] = at(k * sign)
        if (cut === 2)
          a.add(
            trim,
            new T.OctahedronGeometry(6)
              .scale(1, 1, 1.42)
              .rotateY((k * sign * 2 * PI) / count)
              .translate(x, y, z),
          )
        else a.bead(trim, x, y, z, 2.6)
      }
  }
  const [, y, z] = at(0, 0, 6)
  if (cut === 1 || cut === 2 || cut === 3) {
    a.add(silver, new T.TorusGeometry(cut === 2 ? 10 : 7, 2, 6, 20).translate(0, y - 3, z + 2))
    if (cut === 3) cross(a, 0, y - 23, z + 6, 15)
  } else if (cut === 4) {
    a.bead(gold, 0, y, z, 13, 16, 5)
    stone(a, 0, y, z + 4, 13, ruby)
    stone(a, 0, y - 22, z + 4, 9, ruby)
  } else {
    for (const s of [-1, 1]) {
      const points = [
        [0, 0],
        [11, 8],
        [21, 11],
        [32, 11],
        [24, 3],
        [24, -3],
        [17, -3],
        [13, -10],
        [8, -6],
        [0, -9],
      ]
      const shape = new T.Shape(points.map(([x, v]) => new T.Vector2(x * s, y + v)))
      a.seam(silver, 1.3, [0, y, z + 5], [s * 13, y + 8, z + 5], [s * 31, y + 11, z + 5])
      a.add(
        '#45335c',
        new T.ExtrudeGeometry(shape, { depth: 3, bevelThickness: 1, bevelSize: 1, bevelSegments: 1 }).translate(
          0,
          0,
          z + 1,
        ),
      )
    }
    stone(a, 0, y, z + 6, 9, '#b576ff')
  }
  a.done()
  const batch = node.children[0] as T.Mesh
  if (skinBand(batch.geometry)) {
    const necklace = new T.SkinnedMesh(batch.geometry, batch.material)
    necklace.name = 'Kaulakoru'
    necklace.frustumCulled = false
    necklace.castShadow = necklace.receiveShadow = true
    necklace.normalizeSkinWeights()
    necklace.bind(skin.skeleton, skin.bindMatrix)
    skin.add(necklace)
  }
  if (cut >= 3) drops(head, female, cut)
}
