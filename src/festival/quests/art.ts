import * as T from 'three'

export const ink = 0x142945,
  cream = 0xfff4d0,
  gold = 0xffb420,
  red = 0xef4035,
  teal = 0x088b86
export const V = T.Vector3
export function group(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
export function flat(color: number, opacity = 1) {
  return new T.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity === 1 })
}
export function put(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
export function sign(parent: T.Object3D, text: string, x: number, y: number, z: number, w: number, h: number, bg = ink, fg = cream) {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = Math.max(100, Math.round((c.width * h) / w))
  const ctx = c.getContext('2d')!
  ctx.fillStyle = `#${new T.Color(bg).getHexString()}`
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = ctx.strokeStyle = `#${new T.Color(fg).getHexString()}`
  ctx.lineWidth = 5
  ctx.strokeRect(10, 10, c.width - 20, c.height - 20)
  ctx.font = `900 ${c.height * 0.65}px Arial, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, c.width / 2, c.height * 0.54, c.width * 0.89)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return put(parent, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }), x, y, z)
}
export function shadow(parent: T.Object3D, x: number, z: number, w: number, d: number, y = 0.015) {
  const m = put(parent, new T.CircleGeometry(1, 24), flat(0x102843, 0.29), x, y, z)
  m.scale.set(w, d, 1)
  m.rotation.x = -Math.PI / 2
  return m
}
export function ring(parent: T.Object3D, r: number, color = gold) {
  const m = put(parent, new T.RingGeometry(r * 0.87, r, 40), flat(color), 0, 0.025, 0)
  m.rotation.x = -Math.PI / 2
  return m
}
export function arrow(parent: T.Object3D) {
  const path = new T.Shape()
  path.moveTo(0, 0.8)
  path.lineTo(0.42, -0.22)
  path.lineTo(0, 0)
  path.lineTo(-0.42, -0.22)
  path.closePath()
  const g = group(parent)
  for (const [color, y, s] of [
    [ink, 0, 1],
    [0xffea4a, 0.02, 0.78],
  ]) {
    const m = put(g, new T.ShapeGeometry(path), flat(color), 0, y, 0)
    m.rotation.x = -Math.PI / 2
    m.scale.setScalar(s)
  }
  return g
}
// All parts of one bottle, including the printed label and crimped cap, in one draw.
function bottleGeometry() {
  const profile = [
    [0, 0],
    [0.145, 0],
    [0.17, 0.032],
    [0.17, 0.13],
    [0.173, 0.14],
    [0.173, 0.155],
    [0.173, 0.24],
    [0.174, 0.25],
    [0.174, 0.38],
    [0.173, 0.39],
    [0.173, 0.48],
    [0.173, 0.495],
    [0.17, 0.505],
    [0.17, 0.565],
    [0.155, 0.61],
    [0.085, 0.704],
    [0.067, 0.85],
    [0.068, 0.885],
    [0.075, 0.89],
    [0.075, 0.92],
    [0.069, 0.93],
    [0.081, 0.935],
    [0.081, 0.975],
    [0.07, 0.99],
    [0, 0.99],
  ]
  const geo = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    16,
  ).toNonIndexed()
  const p = geo.getAttribute('position'),
    colors = []
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3
    const j = (i / 6 / (profile.length - 1)) | 0
    const tint =
      y > 0.93
        ? gold
        : y > 0.85
          ? red
          : y < 0.13 || y > 0.5
            ? j === 2 || j === 9
              ? 0xa6591f
              : 0x652817
            : y < 0.155 || y > 0.48
              ? gold
              : y > 0.245 && y < 0.39
                ? j % 4 === 0
                  ? cream
                  : red
                : cream
    const c = new T.Color(tint)
    for (let n = 0; n < 3; n++) colors.push(c.r, c.g, c.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geo
}
export class Art {
  private shapes = {
    box: new T.BoxGeometry(),
    cone: new T.ConeGeometry(1, 1, 8),
    post: new T.CylinderGeometry(1, 1, 1, 10),
    stone: new T.DodecahedronGeometry(1),
    orb: new T.SphereGeometry(1, 10, 7),
    disc: new T.CircleGeometry(1, 14),
    bottle: bottleGeometry(),
  }
  private paint = new T.MeshStandardMaterial({ roughness: 0.72, flatShading: true })
  private glass = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 })
  private shade = flat(0x10213a, 0.22)
  private bins = new Map<T.BufferGeometry, { matrix: T.Matrix4; color: T.Color }[]>()
  private dummy = new T.Object3D()
  // Queue scenery in local coordinates; flush into a handful of instance draws per moving group.
  part(
    kind: keyof Art['shapes'],
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rz = 0,
    ry = 0,
    rx = 0,
  ) {
    const geo = this.shapes[kind],
      o = this.dummy
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.rotation.set(rx, ry, rz, 'YXZ')
    o.updateMatrix()
    if (!this.bins.has(geo)) this.bins.set(geo, [])
    this.bins.get(geo)!.push({ matrix: o.matrix.clone(), color: new T.Color(color) })
  }
  box(c: number, x: number, y: number, z: number, w: number, h: number, d: number, rz = 0, ry = 0) {
    this.part('box', c, x, y, z, w, h, d, rz, ry)
  }
  blob(x: number, z: number, w: number, d: number, y = 0.012) {
    this.part('disc', 0xffffff, x, y, z, w, d, 1, 0, 0, -Math.PI / 2)
  }
  bottle(parent: T.Object3D, x: number, y: number, z: number, size: number) {
    const m = put(parent, this.shapes.bottle, this.glass, x, y, z)
    m.scale.setScalar(size)
    return m
  }
  flush(parent: T.Object3D) {
    for (const [geo, items] of this.bins) {
      const material = geo === this.shapes.disc ? this.shade : geo === this.shapes.bottle ? this.glass : this.paint
      const mesh = new T.InstancedMesh(geo, material, items.length)
      items.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      })
      mesh.computeBoundingSphere()
      parent.add(mesh)
    }
    this.bins.clear()
  }
}
export function pine(a: Art, x: number, z: number, s: number) {
  a.blob(x + 0.32 * s, z, s * 1.35, s * 0.91)
  a.part('post', 0x70413a, x, 1.15 * s, z, 0.17 * s, 2.3 * s, 0.17 * s)
  for (let i = 0; i < 3; i++) {
    const r = (1.24 - i * 0.22) * s
    a.part('cone', [0x12514e, 0x147457, 0x42a760][i], x, s * (2.08 + i * 0.89), z, r, s * 2.35, r, 0, i * 0.7)
  }
}
export function flags(a: Art, z: number, width: number, y: number) {
  for (const x of [-width, width]) a.box(ink, x, y / 2, z, 0.085, y, 0.085)
  for (let i = -12; i <= 12; i++) {
    const x = (i * width) / 12,
      h = y - 0.32 + 0.32 * (i / 12) ** 2
    a.box(ink, x, h, z, width / 11, 0.025, 0.025, (0.65 * i) / 144)
    a.part('cone', [red, cream, teal, gold][i & 3], x, h - 0.16, z, 0.175, 0.34, 0.045, Math.PI)
  }
}
