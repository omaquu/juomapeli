import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { cel } from '../../core/ShaderLibrary'

export const tau = Math.PI * 2,
  gold = '#ffb640',
  dark = '#14172e',
  mint = '#53ffcc',
  red = '#ef3153'
export const lit = (color: string) => new T.MeshBasicMaterial({ color, toneMapped: false })
export const metal = (color: string) => cel(color, { metalness: 0.27, roughness: 0.27 })
export function at<O extends T.Object3D>(p: T.Object3D, o: O, x: number, y: number, z: number) {
  p.add(o)
  o.position.set(x, y, z)
  return o
}
export const group = (p: T.Object3D, x = 0, y = 0, z = 0) => at(p, new T.Group(), x, y, z)
export type Paint = string | T.Material
export function mesh(p: T.Object3D, g: T.BufferGeometry, m: Paint, x: number, y: number, z: number) {
  return at(p, new T.Mesh(g, typeof m === 'string' ? cel(m) : m), x, y, z)
}
export function box(p: T.Object3D, m: Paint, w: number, h: number, d: number, x: number, y: number, z: number, r = 0) {
  return mesh(p, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
}
export function cyl(p: T.Object3D, m: Paint, r: number, h: number, x: number, y: number, z: number, bottom = r, n = 32) {
  return mesh(p, new T.CylinderGeometry(r, bottom, h, n), m, x, y, z)
}
export function ball(p: T.Object3D, m: Paint, r: number, x: number, y: number, z: number) {
  return mesh(p, new T.SphereGeometry(r, 16, 10), m, x, y, z)
}
export function hoop(p: T.Object3D, m: Paint, r: number, d: number, x: number, y: number, z: number) {
  return mesh(p, new T.TorusGeometry(r, d, 8, 64), m, x, y, z)
}
export function art(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const a = document.createElement('canvas')
  a.width = w
  a.height = h
  draw(a.getContext('2d')!)
  const map = new T.CanvasTexture(a)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function print(
  p: T.Object3D,
  map: T.CanvasTexture,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  alpha = false,
) {
  const mat = new T.MeshBasicMaterial({ map, toneMapped: false, transparent: alpha, depthWrite: !alpha })
  return at(p, new T.Mesh(new T.PlaneGeometry(w, h), mat), x, y, z)
}
export function text(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, max = 1000) {
  c.font = `900 ${size}px Arial, sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(s, x, y, max)
}
export function sign(
  p: T.Object3D,
  s: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  color = gold,
  bg = dark,
) {
  const width = Math.round((128 * w) / h)
  return print(
    p,
    art(width, 128, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, width, 128)
      c.strokeStyle = color
      c.lineWidth = 4
      c.strokeRect(7, 7, width - 14, 114)
      text(c, s, width / 2, 68, 85, color, width - 46)
    }),
    w,
    h,
    x,
    y,
    z,
  )
}
export function glow(p: T.Object3D, color: string, size: number, x: number, y: number, z: number) {
  const map = art(64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#ffffffe0')
    g.addColorStop(0.38, '#ffffff50')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 64, 64)
  })
  const o = print(p, map, size, size, x, y, z, true)
  o.material.blending = T.AdditiveBlending
  o.material.color.set(color)
  return o
}
export function can(p: T.Object3D, x: number, y: number, z: number, color: string) {
  const g = group(p, x, y, z),
    body = metal(color),
    rim = metal('#ecfaff')
  cyl(g, body, 0.054, 0.167, 0, 0, 0)
  for (const s of [-1, 1]) {
    cyl(g, body, s > 0 ? 0.046 : 0.054, 0.014, 0, 0.09 * s, 0, s > 0 ? 0.054 : 0.046)
    cyl(g, rim, 0.048, 0.006, 0, 0.099 * s, 0)
    cyl(g, lit('#ffe396'), 0.0546, 0.005, 0, 0.071 * s, 0)
  }
  ball(g, dark, 0.018, 0, 0.103, -0.022).scale.set(0.8, 0.09, 1)
  hoop(g, rim, 0.011, 0.003, 0, 0.104, 0.007).rotation.x = Math.PI / 2
  const badge = art(256, 320, (c) => {
    c.fillStyle = '#ffedb9'
    c.beginPath()
    c.ellipse(128, 160, 119, 150, 0, 0, tau)
    c.fill()
    text(c, '★', 128, 80, 76, '#d95536')
    text(c, 'KISA', 128, 165, 83, dark, 211)
    text(c, '0,0', 128, 243, 57, dark)
  })
  print(g, badge, 0.085, 0.112, 0, 0, 0.055, true)
  return { g, body }
}
