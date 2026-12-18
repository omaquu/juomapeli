import * as T from 'three'
import type { Arena } from '../Contracts'
// A camera-facing timing strip. The host owns the separate event and result UI.
export class Meter {
  private canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d')!
  private tex = new T.CanvasTexture(this.canvas)
  private mesh = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }),
  )
  private last = ''
  constructor(private a: Arena) {
    this.canvas.width = 880
    this.canvas.height = 136
    this.tex.colorSpace = T.SRGBColorSpace
    this.tex.generateMipmaps = false
    this.tex.minFilter = T.LinearFilter
    this.mesh.renderOrder = 999
    this.mesh.name = 'Rytmi'
    a.scene.add(this.mesh)
  }
  show(key: string, text: string, fraction = 0, start = 0.7, end = 0.95, fail = false) {
    const c = this.a.camera,
      r = Math.tan((c.fov * Math.PI) / 360),
      w = Math.min(1.25, c.aspect * 1.82) * r
    this.mesh.position
      .set(0, -0.669 * r, -1)
      .applyQuaternion(c.quaternion)
      .add(c.position)
    this.mesh.quaternion.copy(c.quaternion)
    this.mesh.scale.set(w, (w * 136) / 880, 1)
    const x = Math.round(175 + 662 * T.MathUtils.clamp(fraction, 0, 1)),
      id = key + text + x + start + end + fail
    if (id === this.last) return
    this.last = id
    const g = this.ctx,
      ink = '#10263e',
      active = fraction >= start && fraction <= end
    const rect = (x: number, y: number, w: number, h: number, color: string, r = 8) => {
      g.fillStyle = color
      g.beginPath()
      g.roundRect(x, y, w, h, r)
      g.fill()
    }
    g.clearRect(0, 0, 880, 136)
    rect(0, 0, 880, 136, '#0c203af2', 29)
    rect(17, 16, 130, 103, fail ? '#ff785f' : active ? '#60ffc1' : '#ffd350', 18)
    g.textAlign = 'center'
    g.fillStyle = ink
    g.font = '1000 62px Arial'
    if (key === '␣') {
      rect(40, 57, 84, 14, ink, 3)
      rect(40, 42, 12, 24, ink, 3)
      rect(112, 42, 12, 24, ink, 3)
      g.font = '900 22px Arial'
      g.fillText('VÄLI', 82, 101)
    } else g.fillText(key, 82, 89, 110)
    g.fillStyle = '#fff'
    g.textAlign = 'left'
    g.font = '900 41px Arial'
    g.fillText(text, 174, 60, 665)
    rect(175, 85, 662, 17, '#45627d')
    rect(175 + 662 * start, 85, 662 * (end - start), 17, fail ? '#ff785f' : '#42d498')
    rect(x - 6, 73, 12, 41, '#ffffff', 5)
    this.tex.needsUpdate = true
  }
}
export const dec = (v: number, n = 2) => v.toFixed(n).replace('.', ',')
export const metres = (cm: number) => dec(cm / 100) + ' m'
