// Port from Kumpukuume: rigArt + wardrobeArt, using the summer cel pass.
import * as T from 'three'
import { cel } from '../core/ShaderLibrary'
export const ink = '#161734',
  navy = '#283053',
  snow = '#f4fbff'
export type Point = [number, number, number]
// Cross-section: height, depth radius, half-width, optional fore/aft and lateral offsets.
export type Ring = [number, number, number, number?, number?]
export const mix = (a: string, b: string, f: number) => '#' + new T.Color(a).lerp(new T.Color(b), f).getHexString()
export function group(parent: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.name = name
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function onBody(rows: Ring[], t: number, y: number, lift = 0): Point {
  let i = 1
  while (i < rows.length - 1 && y > rows[i][0]) i++
  const r = rows[i - 1],
    s = rows[i],
    q = T.MathUtils.clamp((y - r[0]) / (s[0] - r[0] || 1), 0, 1)
  const v = (k: number) => T.MathUtils.lerp(r[k] ?? 0, s[k] ?? 0, q)
  return [v(3) + (v(1) + lift) * Math.cos(t), y, v(4) + (v(2) + lift) * Math.sin(t)]
}
export function sheet(nx: number, ny: number, point: (u: number, v: number) => Point) {
  const g = new T.BufferGeometry(),
    p: number[] = [],
    idx: number[] = [],
    uv: number[] = []
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const u = i / nx,
        v = j / ny,
        k = p.length / 3
      p.push(...point(u, v))
      uv.push(u, v)
      if (i && j) idx.push(k - nx - 2, k - 1, k, k - nx - 2, k, k - nx - 1)
    }
  g.setIndex(idx)
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.computeVertexNormals()
  return g
}
export function loft(rows: Ring[], n: number, start = 0) {
  const g = sheet(n, rows.length - 1, (u, v) => {
    const [y, x, z, c = 0, d = 0] = rows[Math.round(v * (rows.length - 1))],
      t = start + u * 2 * Math.PI
    return [c + x * Math.cos(t), y, d + z * Math.sin(t)]
  })
  const normal = g.getAttribute('normal'),
    vec = new T.Vector3(),
    aux = new T.Vector3()
  for (let k = 0; k < rows.length * (n + 1); k += n + 1) {
    vec
      .fromBufferAttribute(normal, k)
      .add(aux.fromBufferAttribute(normal, k + n))
      .normalize()
    normal.setXYZ(k, vec.x, vec.y, vec.z)
    normal.setXYZ(k + n, vec.x, vec.y, vec.z)
  }
  return g
}
class Palette {
  color = cel(0xffffff, { vertexColors: true, side: T.DoubleSide })
}
// Batch all rigidly bound details of a joint in a single indexed colour mesh.
export class Art {
  private pos: number[] = []
  private norm: number[] = []
  private col: number[] = []
  private idx: number[] = []
  constructor(
    private parent: T.Group,
    private paint: Palette,
  ) {}
  add(g: T.BufferGeometry, c: string, w = 0.0021) {
    const p = g.getAttribute('position'),
      n = g.getAttribute('normal'),
      color = new T.Color(c),
      base = this.pos.length / 3
    for (let i = 0; i < p.count; i++) {
      this.pos.push(p.getX(i), p.getY(i), p.getZ(i))
      this.norm.push(n.getX(i), n.getY(i), n.getZ(i))
      this.col.push(color.r, color.g, color.b)
    }
    for (let i = 0; i < (g.index?.count ?? p.count); i++) this.idx.push(base + (g.index?.getX(i) ?? i))
    g.dispose()
  }
  done() {
    if (!this.pos.length) return
    const g = new T.BufferGeometry()
    for (const [name, data] of [
      ['position', this.pos],
      ['normal', this.norm],
      ['color', this.col],
    ] as const)
      g.setAttribute(name, new T.Float32BufferAttribute(data, 3))
    g.setIndex(this.idx)
    const m = new T.Mesh(g, this.paint.color)
    m.castShadow = m.receiveShadow = true
    this.parent.add(m)
  }
}
export type XY = [number, number]
export const sides = [-1, 1]
export const gold = '#ffbd39',
  lightGold = '#fff19b',
  brass = '#ad5429'

// Patterns are drafted in millimetres: +X faces the course, +Y up, +Z across.
// Bake the conversion into vertices (the crash rig samples local metres directly).
// Each pivot gets a single colour/ink pair, not a draw per rivet or feather.
export class Trim {
  private art: Art
  // Extra room over swept bangs; only the outer hat is eased, never the
  // athlete's face, hair, sockets or the independently fitted eyewear.
  browRoom = 0
  constructor(
    node: T.Group,
    private paint = new Palette(),
  ) {
    this.art = new Art(node, paint)
  }
  pivot(parent: T.Group, name: string, x: number, y: number, z: number, draw: (part: Trim) => void) {
    const joint = group(parent, name, x / 1000, y / 1000, z / 1000)
    const part = new Trim(joint, this.paint)
    draw(part)
    part.done()
    return joint
  }
  done() {
    this.art.done()
  }
  add(c: string, g: T.BufferGeometry, stroke = 1.8) {
    if (this.browRoom) {
      const p = g.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          z = p.getZ(i)
        const ease = this.browRoom * T.MathUtils.smoothstep(x, -10, 82)
        p.setX(i, x * (1 + ease))
        p.setZ(i, z * (1 + ease * 0.68))
      }
    }
    this.art.add(g.scale(0.001, 0.001, 0.001), c, stroke / 1000)
  }
  shell(c: string, rows: Ring[], stroke = 1.8, n = 28) {
    this.add(c, loft(rows, n), stroke)
  }
  bead(c: string, x: number, y: number, z: number, rx: number, ry = rx, rz = rx, stroke = 0, roll = 0, yaw = 0) {
    const n = Math.max(rx, ry, rz) > 40 ? 20 : 10
    this.add(c, new T.SphereGeometry(1, n, n / 2 + 1).scale(rx, ry, rz).rotateX(roll).rotateY(yaw).translate(x, y, z), stroke)
  }
  seam(c: string, r: number, ...points: Point[]) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    this.add(c, new T.TubeGeometry(path, points.length * 3, r, 6), 0)
  }
  // Raised appliqué. Optional bend follows a visor or forehead in plan view.
  patch(c: string, x: number, outline: XY[], depth = 2, bend = 0, stroke = 0) {
    const shape = new T.Shape(outline.map(([z, y]) => new T.Vector2(-z, y)))
    const g = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).rotateY(Math.PI / 2)
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setX(i, x + p.getX(i) - bend * p.getZ(i) ** 2)
    if (bend) g.computeVertexNormals()
    this.add(c, g, stroke)
  }
}
