import * as T from 'three'
import { Trim, mix, sheet, type Point } from '../../customization/Trim'
import type { Look } from '../../core/Types'

const ice = '#faf8ed',
  rubber = '#17192b',
  chrome = '#cbd6e3'
const { sin, cos, PI, abs } = Math
const rounded = (x: number) => Math.sign(x) * abs(x) ** 0.78
// Horizontal courses [sole height, half-width, heel position, toe position].
type Course = [number, number, number, number]

function make(foot: T.Group, look: Look, cut: number, side: number) {
  const pulse = cut === 6, boot = cut === 3 || pulse,
    strap = cut === 4,
    trail = cut === 5,
    high = cut === 2,
    tall = boot || high
  const colour = look.shoeColor ?? (boot || strap ? '#36263d' : look.color)
  const accent = look.accent ?? (trail ? '#ffb727' : boot ? '#bf314c' : ice)
  const shade = mix(colour, '#000410', 0.61),
    sole = boot || strap ? rubber : ice
  const a = new Trim(foot),
    extra = boot ? 14 : strap ? 9 : trail ? 4 : 0
  const ankle = look.body === 'female' ? 126 : 93
  const rows: Course[] = [
    [0, 53, -74, 184],
    [5, 57, -79, 190],
    [12 + extra, 59, -82, 194],
    [25 + extra, 59, -82, 195],
    [29 + extra, 56, -79, 192],
    [42 + extra, 57, -78, 191],
    [57 + extra, 55, -76, 180],
    [70 + extra, 53, -74, 151],
    [85 + extra, 50, -70, 111],
    [101 + extra, 48, -66, 73],
    [115 + extra, 47, -61, 56],
    [119 + extra, 46, -56, 52],
    [121 + extra, 36, -47, 43],
    [102 + extra, 32, -41, 36],
  ]
  if (tall)
    rows.splice(
      11,
      3,
      [135, 48, -61, 57],
      [156, 49, -58, 55],
      [164, 50, -59, 56],
      [168, 47, -56, 52],
      [167, 36, -46, 42],
      [143, 33, -42, 39],
    )
  // Use one last for the shoe and its bindings. Positive angles travel from
  // the toe to the outside of either foot, including the mirrored toe bias.
  function point(t: number, h: number, lift = 0): Point {
    const i = Math.min(Math.floor(h), rows.length - 2),
      u = h - i
    const r = (j: number) => T.MathUtils.lerp(rows[i][j], rows[i + 1][j], u)
    const along = rounded(cos(t)),
      out = rounded(sin(t))
    const z = (r(3) + r(2)) * 0.5 + ((r(3) - r(2)) * 0.5 + lift) * along
    const curve = Math.max(0, 1 - h / 10)
    const width = r(1) * (1 + curve * (0.055 * along - 0.054 * Math.exp(-((z - 30) ** 2) / 800)))
    const x = (width + lift) * out - curve * Math.max(0, along) * 4
    const rocker = (Math.max(0, z - 132) ** 2 * 0.0025 + Math.max(0, -z - 55) ** 2 * 0.008) * curve
    return [side * x, r(0) + rocker - ankle, z]
  }
  function panel(c: string, start: number, end: number, from: number, to: number, lift = 0, n = 32) {
    const g = sheet(n, Math.max(1, Math.ceil(to - from)), (u, v) =>
      point(start + (end - start) * u, from + (to - from) * v, lift),
    )
    // sheet's first edge points around the shaft and its second points up.
    if (side < 0) {
      const idx = g.index!
      for (let i = 0; i < idx.count; i += 3) {
        const j = idx.getX(i)
        idx.setX(i, idx.getX(i + 1))
        idx.setX(i + 1, j)
      }
      g.computeVertexNormals()
    }
    a.add(c, g)
  }
  const belt = (c: string, lo: number, hi: number) => panel(c, -PI, PI, lo, hi)
  const cap = (c: string, k: number) => {
    const centre = k ? 0 : 50,
      vertices = [0, rows[k][0] - ankle, centre],
      index: number[] = []
    for (let i = 0; i < 32; i++) {
      vertices.push(...point((side * (k ? 1 : -1) * i * 2 * PI) / 32, k))
      index.push(0, i + 1, ((i + 1) % 32) + 1)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    a.add(c, g)
  }
  const cord = (c: string, r: number, ...pts: Point[]) => {
    const path = new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p)))
    a.add(c, new T.TubeGeometry(path, pts.length * 2, r, 5))
  }
  const pad = (c: string, [x, y, z]: Point, w: number, h: number, l: number) =>
    a.add(c, new T.BoxGeometry(w, h, l).translate(x, y, z))
  cap(rubber, 0)
  belt(rubber, 0, 2)
  belt(sole, 2, 3)
  belt(boot ? accent : shade, 3, 4)
  belt(colour, 4, 10)
  belt(tall ? colour : shade, 10, tall ? 12 : 11)
  belt(tall ? shade : rubber, tall ? 12 : 11, rows.length - 1)
  cap(rubber, rows.length - 1)
  if (boot || trail || strap) {
    for (let i = 0; i < 10; i++) {
      const z = -54 + 23 * i
      for (const s of [-1, 1]) {
        const x = point(Math.acos((z - 55) / 134), 1.3)[0]
        pad(rubber, [s * (abs(x) - 6), 6 - ankle, z], 18, 12, 15)
      }
    }
  }
  if(pulse){
    belt('#ff458c',1.33,1.62)
    panel(ice,-.81,.81,5.55,7.44,2.4,16)
    panel(ice,1.07,1.64,5.7,10.32,2.2,12)
    panel(ice,-1.64,-1.07,5.7,10.32,2.2,12)
  }
  // Reinforced toe, heel counter and pull loop.
  panel(high ? ice : shade, -1.02, 1.02, 4, high ? 6.6 : 5.5, 1.7, 14)
  panel(shade, PI - 0.78, PI + 0.78, 4, 8, 2, 12)
  panel(boot ? rubber : accent, PI - 0.18, PI + 0.18, 5, tall ? 13 : 10.4, 3.8, 6)
  if (tall || trail) {
    const k = tall ? 13 : 10
    cord(accent, 3.5, point(PI, k - 1, 5), [0, rows[k][0] + 14 - ankle, -69], point(PI, k, 0))
  }
  // Appliqués are sampled from the last rather than hanging in a flat plane.
  for (const s of [-1, 1]) {
    if (!strap && !boot) {
      for (let j = 0; j < (trail ? 3 : 2); j++) {
        const t = 1.04 + j * 0.34
        cord(
          j ? accent : ice,
          4.2,
          point(s * t, 5, 0),
          point(s * (t + 0.29), 6.2, 2),
          point(s * (t + 0.48), high ? 9 : 8, 0),
        )
      }
    }
    if (boot) {
      cord(rubber, 2.4, point(s * 1, 4, 3), point(s * 1.35, 6, 3), point(s * 1.48, 8.5, 3))
    }
  }
  if (strap || boot) {
    for (const k of boot ? [10.25, 11.55] : [7.2, 8.84]) {
      panel(boot ? rubber : shade, -2.36, 2.36, k, k + 0.78, 3, 24)
      const [x, y, z] = point(1.43, k + 0.4, 5)
      for (const s of [-1, 1]) {
        pad(chrome, [x, y + s * 8, z], 5, 3, 26)
        pad(chrome, [x, y, z + s * 12], 5, 19, 3)
      }
      pad(chrome, [x + side * 2, y, z + 5], 4, 3, 15)
    }
  }
  if (!strap) {
    const max = tall && !boot ? 11.8 : 9.55
    panel(shade, -0.52, 0.52, 6.12, max + 0.48, 2, 10)
    const leather = boot ? chrome : shade,
      lace = trail ? accent : boot ? '#888497' : ice
    // Grommets and crossed cords hug the convex vamp, then continue up the tongue.
    for (let i = 0; i <= (tall && !boot ? 7 : 4); i++) {
      const k = 6.55 + (i * (max - 6.55)) / (tall && !boot ? 7 : 4)
      for (const s of [-1, 1]) {
        const hole = point(s * 0.48, k, 3)
        a.add(leather, new T.SphereGeometry(4.6, 7, 4).translate(...hole))
        if (i) {
          const prev = k - (max - 6.55) / (tall && !boot ? 7 : 4)
          cord(
            lace,
            2.45,
            ...[-1, -0.5, 0, 0.5, 1].map((t) =>
              point(t * 0.48 * s, T.MathUtils.lerp(prev, k, (1 + t) * 0.5), 6 + s * 0.85),
            ),
          )
        }
      }
    }
  }
  if (strap) {
    // Heel stitching and a faceted clasp centred on the two crossing straps.
    panel(chrome, -2.36, 2.36, 7.36, 7.44, 5.5, 24)
    panel(chrome, -2.36, 2.36, 8.98, 9.07, 6.6, 24)
    const [, y, z] = point(0, 7.59, 6)
    a.add(chrome, new T.TorusGeometry(11, 2, 5, 20).rotateX(-1.06).translate(0, y, z))
    a.add('#cf2352', new T.OctahedronGeometry(9).rotateX(-1.06).translate(0, y + 1, z))
  }
  if (high) {
    const [x, y, z] = point(1.84, 11, 2)
    a.bead(ice, x, y, z, 4, 18, 18)
    a.add(colour, new T.OctahedronGeometry(13).scale(0.32, 1, 0.72).translate(x + side * 4, y, z))
  }
  a.done()
  const mesh = foot.children.at(-1) as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
  mesh.name = 'Kenkä · ' + cut
  mesh.material.roughness = boot || strap ? 0.47 : 0.77
}

// Only contract the hidden forefoot in the per-actor tailored layers. The
// GLB toes splay beyond the last, especially with a thick sock in toe-off.
function fitLining(model: T.Group, female: boolean) {
  const step = new T.Vector3()
  model.traverse((o) => {
    if (!(o instanceof T.SkinnedMesh) || !['skin', 'socks'].includes(o.userData.kitPart)) return
    const { position, tailoring } = o.geometry.attributes
    const dir = o.bindMatrix.clone().invert(),
      origin = new T.Vector3().applyMatrix4(dir)
    for (let i = 0; i < position.count; i++) {
      const y = tailoring.getY(i)
      if (y > 0.112) continue
      const x = tailoring.getX(i),
        z = tailoring.getZ(i)
      const pull = 0.56 * (1 - T.MathUtils.smoothstep(y, 0.071, 0.112))
      step
        .set(Math.sign(x) * (female ? 0.056 : 0.19) - x, 0, (female ? -0.034 : -0.068) - z)
        .multiplyScalar(pull / (female ? 0.0113 : 1.84))
        .applyMatrix4(dir)
        .sub(origin)
      position.setXYZ(i, position.getX(i) + step.x, position.getY(i) + step.y, position.getZ(i) + step.z)
    }
    position.needsUpdate = true
  })
}

export function footwear(model: T.Group, look: Look, cut: number) {
  fitLining(model, look.body === 'female')
  for (const sign of [1, -1]) {
    const foot = model.getObjectByName(sign > 0 ? 'shoeL' : 'shoeR') as T.Group | undefined
    if (!foot) continue
    // The existing trainer is one actor-owned indexed colour batch. Keep it
    // verbatim for old profiles. Tint only the upper, not its rubber outsole.
    const original = foot.children.find((o) => o instanceof T.Mesh)
    if (original instanceof T.Mesh) {
      if (!cut) {
        const c = original.geometry.attributes.color,
          old = new T.Color(look.color),
          dye = new T.Color(look.shoeColor ?? look.color)
        for (let i = 0; i < c.count; i++)
          if (abs(c.getX(i) - old.r) + abs(c.getY(i) - old.g) + abs(c.getZ(i) - old.b) < 1e-5)
            c.setXYZ(i, dye.r, dye.g, dye.b)
        c.needsUpdate = true
        continue
      }
      original.removeFromParent()
      original.geometry.dispose()
      original.material.dispose()
    }
    make(foot, look, cut, sign)
  }
}