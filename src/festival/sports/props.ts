import * as T from 'three'
import { cel } from '../../core/ShaderLibrary'

export function mesh(parent: T.Object3D, g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function lettering(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  width: number,
) {
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.font = `900 ${size}px Arial, sans-serif`
  c.fillText(text, x, y, width)
}
function birch() {
  const map = paint(512, 256, (c) => {
    c.fillStyle = '#ffcb85'
    c.fillRect(0, 0, 512, 256)
    for (let i = 0; i < 80; i++) {
      c.strokeStyle = i % 3 ? '#ac51212b' : '#ffe6b4a1'
      c.lineWidth = 1 + (i % 4)
      c.beginPath()
      c.moveTo(i * 7, 0)
      c.bezierCurveTo(i * 7 - 18, 90, i * 7 + 20, 148, i * 7 - 6, 256)
      c.stroke()
    }
  })
  return cel('#ffffff', { map })
}
export function skittles() {
  const wood = birch(),
    red = cel('#bd341c'),
    blue = cel('#114982')
  const baton = new T.Group()
  mesh(baton, new T.CylinderGeometry(0.119, 0.119, 0.88, 32), wood)
  for (const s of [-1, 1]) {
    mesh(baton, new T.CylinderGeometry(0.121, 0.121, 0.052, 32), blue, 0, s * 0.368)
    mesh(baton, new T.CylinderGeometry(0.121, 0.121, 0.021, 32), red, 0, s * 0.31)
  }
  const body = new T.CylinderGeometry(0.164, 0.164, 0.59, 32, 1, true)
  const p = body.attributes.position
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, 0.295 - p.getZ(i) * 0.83)
  body.computeVertexNormals()
  const targets = Array.from({ length: 12 }, (_, i) => {
    const o = new T.Group()
    mesh(o, body, wood)
    mesh(o, new T.CylinderGeometry(0.165, 0.165, 0.04, 32), i > 8 ? red : blue, 0, -0.238)
    const map = paint(160, 160, (c) => {
      c.fillStyle = '#ffdf9a'
      c.fillRect(0, 0, 160, 160)
      for (let j = 0; j < 7; j++) {
        c.strokeStyle = '#e7ae65'
        c.lineWidth = 1.5
        c.beginPath()
        c.arc(51, 64, 10 + j * 14, 0, Math.PI * 2)
        c.stroke()
      }
      c.lineWidth = 7
      c.strokeStyle = '#924624'
      c.beginPath()
      c.arc(80, 80, 76, 0, Math.PI * 2)
      c.stroke()
      lettering(c, String(i + 1), 80, 87, 104, '#351c22', 123)
    })
    const face = mesh(o, new T.CircleGeometry(0.164, 32), new T.MeshBasicMaterial({ map, toneMapped: false }), 0, 0.295)
    face.scale.y = Math.hypot(0.83, 1)
    face.rotation.x = -Math.atan2(1, 0.83)
    return o
  })
  return [baton, ...targets]
}
export function bottle(green: boolean) {
  const o = new T.Group()
  const points = [
    [0, -0.44],
    [0.125, -0.44],
    [0.153, -0.417],
    [0.155, -0.38],
    [0.155, 0.064],
    [0.147, 0.101],
    [0.09, 0.178],
    [0.072, 0.226],
    [0.062, 0.375],
    [0.076, 0.385],
    [0.076, 0.412],
    [0, 0.412],
  ]
  mesh(
    o,
    new T.LatheGeometry(
      points.map((p) => new T.Vector2(...p)),
      32,
    ),
    cel(green ? '#046353' : '#843316', { roughness: 0.22 }),
  )
  const label = paint(1024, 320, (c) => {
    c.fillStyle = '#ffeab4'
    c.fillRect(0, 0, 1024, 320)
    c.fillStyle = green ? '#064054' : '#a92424'
    c.fillRect(0, 18, 1024, 284)
    for (const x of [256, 768]) {
      c.fillStyle = '#ffc644'
      c.beginPath()
      c.arc(x, 106, 65, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#ffeab4'
      c.beginPath()
      c.moveTo(x - 110, 122)
      c.lineTo(x - 42, 71)
      c.lineTo(x - 10, 94)
      c.lineTo(x + 36, 54)
      c.lineTo(x + 110, 122)
      c.fill()
      c.fillStyle = green ? '#064054' : '#a92424'
      c.fillRect(x - 120, 122, 240, 52)
      lettering(c, 'KUOHU', x, 190, 103, '#fffada', 348)
      lettering(c, 'SAIMAA  •  0,0 %', x, 264, 31, '#ffde87', 290)
    }
  })
  const sleeve = mesh(o, new T.CylinderGeometry(0.157, 0.157, 0.306, 36, 1, true), cel('#ffffff', { map: label }), 0, -0.16)
  sleeve.rotation.y = -Math.PI / 2
  const cap = cel('#ffbc22', { metalness: 0.25, roughness: 0.32 })
  mesh(o, new T.CylinderGeometry(0.075, 0.085, 0.043, 28), cap, 0, 0.419)
  mesh(o, new T.CylinderGeometry(0.068, 0.073, 0.051, 24), cap, 0, 0.291)
  mesh(o, new T.CylinderGeometry(0.156, 0.156, 0.013, 32), cap, 0, -0.346)
  const glint = mesh(
    o,
    new T.SphereGeometry(1, 8, 6),
    new T.MeshBasicMaterial({ color: '#fffde6', transparent: true, opacity: 0.66 }),
    -0.106,
    0.047,
    0.107,
  )
  glint.scale.set(0.011, 0.059, 0.011)
  return o
}
export function shadowMaterial() {
  const map = paint(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 12, 64, 64, 64)
    g.addColorStop(0, '#1c1126ac')
    g.addColorStop(1, '#291c3900')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
}
export function clean(root: T.Object3D) {
  const resources = new Set<T.Material | T.Texture | T.BufferGeometry>()
  root.traverse((o) => {
    if (o instanceof T.Mesh) {
      resources.add(o.geometry)
      resources.add(o.material)
      if (o.material.map) resources.add(o.material.map)
    }
  })
  resources.forEach((r) => r.dispose())
  root.removeFromParent()
}
