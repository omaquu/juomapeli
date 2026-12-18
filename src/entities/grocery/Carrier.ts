import { Facets, type Point, type XY } from './Facets'

// Clockwise around the open mouth. The flat panel at the centre supports the applique.
function contour(y: number, w: number, d: number, tuck: number, dent: number): Point[] {
  const half: Point[] = [
    [-w, y, d - 3],
    [-w + 32, y + dent, d + dent],
    [-70, y, d],
    [70, y, d],
    [w - 28, y - dent, d - dent],
    [w, y, d - 3],
    [w + 1, y, 49],
    [w - tuck, y, 0],
    [w + 1, y, -49],
  ]
  return [...half, ...half.map(([x, h, z]): Point => [-x, h, -z])]
}

export function shell(paper: boolean) {
  const f = new Facets(),
    body = paper ? 0xd88e4a : 0x15b4ae,
    lip = paper ? 0xe9a75f : 0x095360
  const seam = paper ? 0x995329 : 0x073849
  let row = contour(-530, 146, 86, 0, 0)
  function band(to: Point[], color: number, crease = 0) {
    row.forEach((v, i) => {
      const j = (i + 1) % row.length,
        k = i % 9
      const shade = k >= 5 ? [0.86, 0.75, 0.54, 0.88][k - 5] : 1
      const dart = k !== 2 && k < 5 ? crease * (k % 2 ? 1 : -1) : 0
      f.tri(v, row[j], to[j], color, shade + dart)
      f.tri(v, to[j], to[i], color, shade - dart * 0.5)
    })
    row = to
  }
  const floor = (y: number, c: number) => row.forEach((a, i) => f.tri([0, y, 0], row[(i + 1) % row.length], a, c))
  floor(-530, seam)
  band(contour(-521, 150, 90, 1, 1), paper ? 0xad6838 : lip, 0.08)
  band(contour(-481, 148, 90, paper ? 19 : 3, -5), paper ? body : lip, 0.15)
  if (!paper) band(contour(-475, 148, 90, 4, -5), 0xffbd43)
  band(contour(-394, 149, 90, paper ? 24 : 7, 3), body, 0.12)
  band(contour(-303, 146, 90, paper ? 21 : 8, -4), body, 0.08)
  band(contour(-221, 147, 90, paper ? 28 : 10, 3), body, 0.14)
  band(contour(-203, 147, 90, 16, -2), paper ? 0xc5793d : body, 0.1)
  band(contour(-199, 151, 94, 12, -2), seam)
  band(contour(-195, 151, 94, 12, -2), paper ? 0xbc7439 : 0xffbd43)
  band(contour(-154, 151, 94, 12, 1), lip, 0.09)
  band(contour(-150, 150, 93, 12, 0), paper ? 0xffc880 : 0x178d8e)
  band(contour(-150, 146, 89, 12, 0), paper ? 0xffce88 : 0x47c6ba)
  band(contour(-200, 141, 84, 17, 0), paper ? 0x96562c : 0x0b434b)
  band(contour(-221, 141, 84, paper ? 28 : 10, 0), paper ? 0x844824 : 0x093743)
  band(contour(-259, 140, 82, paper ? 26 : 9, 0), paper ? 0x613418 : 0x062b34)
  floor(-259, paper ? 0x442114 : 0x031d27)
  return f.mesh('gussets-and-cuff', paper ? 0.94 : 0.8)
}

export function handles(paper: boolean) {
  const f = new Facets(),
    strap = paper ? 0xf0af68 : 0x124452,
    edge = paper ? 0xa35a2a : 0x062937
  for (const s of [-1, 1]) {
    // Sweep rectangular webbing. The pair converges on either side of the palm centre.
    let last: Point[] = []
    for (let i = 0; i <= 28; i++) {
      const a = (i * Math.PI) / 28,
        x = -86 * Math.cos(a),
        y = -155 * (1 - Math.sin(a))
      const z = s * (4 + 93 * Math.cos(a) ** 2),
        dx = -12 * Math.cos(a),
        dy = 12 * Math.sin(a)
      const ring: Point[] = [
        [x - dx, y - dy, z - 2.5],
        [x + dx, y + dy, z - 2.5],
        [x + dx, y + dy, z + 2.5],
        [x - dx, y - dy, z + 2.5],
      ]
      if (i)
        ring.forEach((p, k) => {
          const j = (k + 1) % 4
          f.quad(last[k], last[j], ring[j], p, k % 2 ? edge : strap)
        })
      last = ring
    }
    for (const x of [-86, 86]) {
      const rect = (w: number, t: number, b: number, z: number, c: number) =>
        f.polygon(
          [
            [x - w, b],
            [x + w, b],
            [x + w, t],
            [x - w, t],
          ],
          s * z,
          c,
        )
      // Fold the tab edges back into the cuff so the strap stays attached edge-on.
      for (const u of [-13, 13])
        f.quad([x + u, -151, 92 * s], [x + u, -190, 92 * s], [x + u, -190, 98 * s], [x + u, -151, 98 * s], edge)
      f.quad([x - 13, -190, 92 * s], [x + 13, -190, 92 * s], [x + 13, -190, 98 * s], [x - 13, -190, 98 * s], edge)
      rect(13, -151, -190, 98, edge)
      rect(12, -151, -188, 99.5, strap)
      for (const dir of [-1, 1]) {
        f.stripe([x - 10 * dir, -156, s * 100.5], [x + 10 * dir, -185, s * 100.5], 1.6, paper ? 0x985424 : 0xffcb65)
      }
    }
  }
  return f.mesh('paired-grip', 0.84)
}

export function badge() {
  const f = new Facets()
  const corners: XY[] = [
    [-49, -71],
    [49, -71],
    [66, -54],
    [66, 54],
    [49, 71],
    [-49, 71],
    [-66, 54],
    [-66, -54],
  ]
  const spruce: XY[] = [
    [0, 51],
    [-24, 22],
    [-13, 22],
    [-34, -3],
    [-20, -3],
    [-43, -30],
    [-7, -30],
    [-7, -48],
    [7, -48],
    [7, -30],
    [43, -30],
    [20, -3],
    [34, -3],
    [13, 22],
    [24, 22],
  ]
  for (const s of [-1, 1]) {
    const shift = (shape: XY[], scale = 1): XY[] => shape.map(([x, y]) => [x * scale, y * scale - 337])
    f.polygon(shift(corners, 1.03), s * 91, 0x84472b)
    f.polygon(shift(corners), s * 92, 0xffedc4)
    f.polygon(shift(spruce), s * 93, 0x00746f)
    const path = shift(corners, 0.91)
    path.forEach(([x, y], i) => {
      const [u, v] = path[(i + 1) % path.length],
        n = Math.round(Math.hypot(u - x, v - y) / 12)
      const pt = (t: number): Point => [x + ((u - x) * t) / n, y + ((v - y) * t) / n, s * 93]
      for (let j = 0; j < n; j++) f.stripe(pt(j + 0.11), pt(j + 0.89), 2.1, 0xc3894e)
    })
  }
  return f.mesh('spruce-appliques', 0.88)
}
