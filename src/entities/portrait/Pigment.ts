import * as T from 'three'

// Albedo and relief share one drawing coordinate system. R = absolute
// height, G = perceptual roughness. Never derive height from skin luminance.
const N = 512
function sheet(size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return c.getContext('2d', { willReadFrequently: size === N })!
}
export function pigment() {
  const art = sheet(1024),
    relief = sheet(N)
  const map = new T.CanvasTexture(art.canvas),
    roughnessMap = new T.CanvasTexture(relief.canvas)
  const data = new Uint8Array(N * N * 4),
    normalMap = new T.DataTexture(data, N, N)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  normalMap.flipY = true
  normalMap.minFilter = T.LinearMipmapLinearFilter
  normalMap.magFilter = T.LinearFilter
  normalMap.generateMipmaps = true
  // The unpainted margins never change, including the mirrored nape UVs.
  for (let i = 0; i < data.length; i += 4) {
    data[i] = data[i + 1] = 128
    data[i + 2] = data[i + 3] = 255
  }
  // Signed finite differences. Canvas Y increases downward, UV V upward.
  function upload() {
    // Only the eye band, cheek cosmetics and lips have relief. Include
    // a one-texel guard and regenerate even on a blink that removes a dome.
    const top = 149,
      end = 490,
      row = N * 4
    const h = relief.getImageData(0, top - 1, N, end - top + 2).data
    for (let y0 = top; y0 < end; y0++) {
      const pad = y0 < 440 ? 24 : 180
      for (let i = (y0 - top + 1) * row + pad * 4; i < (y0 - top + 2) * row - pad * 4; i += 4) {
        const x = (h[i - 4] - h[i + 4]) * 0.027,
          y = (h[i + row] - h[i - row]) * 0.027,
          k = 127 / Math.sqrt(1 + x * x + y * y)
        const at = i + (top - 1) * row
        data[at] = 128 + Math.round(k * x)
        data[at + 1] = 128 + Math.round(k * y)
        data[at + 2] = 128 + Math.round(k)
      }
    }
    normalMap.needsUpdate = roughnessMap.needsUpdate = map.needsUpdate = true
  }
  return { art, relief, map, normalMap, roughnessMap, upload }
}
export type Ink = ReturnType<typeof brushes>
export function brushes(c: CanvasRenderingContext2D, surface: boolean, skin: string) {
  c.resetTransform()
  c.fillStyle = surface ? '#80cf00' : skin
  c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  const half = c.canvas.width / 2
  c.translate(half, half)
  c.scale((half * 4.5) / 512, (-half * 4.5) / 512)
  c.lineCap = c.lineJoin = 'round'
  type Paint = string | CanvasGradient
  function pigment(color: Paint, data?: Paint) {
    return surface ? data : color
  }
  function fill(d: string, color: Paint, data?: Paint) {
    const paint = pigment(color, data)
    if (!paint) return
    c.fillStyle = paint
    c.fill(new Path2D(d))
  }
  function line(d: string, color: string, w: number, data?: string) {
    const paint = pigment(color, data)
    if (!paint) return
    c.strokeStyle = paint
    c.lineWidth = w
    c.stroke(new Path2D(d))
  }
  function dot(x: number, y: number, w: number, h: number, color: Paint, data?: Paint) {
    const paint = pigment(color, data)
    if (!paint) return
    c.fillStyle = paint
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  function glow(x: number, y: number, w: number, h: number, color: string, data?: string) {
    const tone = surface ? data : color
    if (!tone) return
    c.save()
    c.translate(x, y)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, tone)
    g.addColorStop(1, tone.slice(0, 7) + '00')
    dot(0, 0, 1, 1, g, g)
    c.restore()
  }
  return { c, fill, line, dot, glow, surface }
}
