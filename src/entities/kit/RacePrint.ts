import * as T from 'three'
import type { Look } from '../../core/Types'
import { ink, mix } from '../../customization/Trim'

export function printKit(l: Look) {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const ctx = c.getContext('2d')!,
    main = l.color,
    white = '#fffef1',
    dark = '#192748',
    blue = '#215cad'
  const band = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const accent = l.accent ?? mix(main, ink, 0.56),
    suit = l.outfit === 1,
    fin = l.outfit === 2,
    flowers = l.outfit === 3
  band(0, 0, 1024, 1024, fin ? white : main)
  // NetShirt cuts the actual openings. A second printed grid creates moiré.
  for (let j = 0; j < 2; j++) {
    const mid = 256 + j * 512
    ctx.save()
    ctx.translate(mid, 0)
    ctx.beginPath()
    ctx.rect(-256, 0, 512, 1024)
    ctx.clip()
    if (flowers)
      for (let y = 10; y < 1000; y += 93)
        for (let x = -270; x < 280; x += 102) {
          ctx.save()
          ctx.translate(x + Math.sin(y) * 22, y)
          ctx.rotate(x * y)
          ctx.fillStyle = l.accent ?? white
          for (let i = 0; i < 5; i++) {
            ctx.rotate((Math.PI * 2) / 5)
            ctx.beginPath()
            ctx.ellipse(0, 19, 12, 17, 0, 0, 7)
            ctx.fill()
          }
          ctx.fillStyle = '#ffae13'
          ctx.beginPath()
          ctx.arc(0, 0, 10, 0, 7)
          ctx.fill()
          ctx.restore()
        }
    if (fin) {
      band(-255, 300, 510, 74, blue)
      band(-110, 0, 74, 700, blue)
    } else if (!flowers) {
      for (const s of [-1, 1]) {
        ctx.save()
        ctx.scale(s, 1)
        ctx.beginPath()
        ctx.moveTo(0, 245)
        ctx.lineTo(260, 97)
        ctx.lineTo(260, 256)
        ctx.lineTo(0, 347)
        ctx.fillStyle = suit ? (l.accent ?? dark) : accent
        ctx.fill()
        ctx.restore()
      }
      if (suit && !j) {
        band(-6, 0, 12, 800, dark)
        band(-2, 0, 4, 800, white)
      }
    }
    for (const s of [-1, 1]) {
      ctx.save()
      ctx.scale(s, 1)
      ctx.rotate(-0.08)
      band(164, 0, 100, 850, fin ? blue : dark)
      band(148, 0, 10, 850, fin ? main : white)
      ctx.restore()
    }
    const y = j ? 258 : 314
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (flowers && !j) {
      ctx.restore()
      continue
    }
    if (j || !suit) {
      // Leave space for the lifted front hem and the lower return.
      if (!j && l.body === 'female') {
        const fullness = T.MathUtils.smoothstep((l.chest ?? 0) + Math.max(l.chestLeft ?? 0,l.chestRight ?? 0), 0, 1.45)
        ctx.translate(0, 366 - fullness*116)
        ctx.scale(0.79 - fullness*.17, 0.79 - fullness*.18)
        ctx.translate(0, 40 - y)
      }
      ctx.fillStyle = white
      ctx.beginPath()
      ctx.roundRect(-101, y - 40, 202, 192, 11)
      ctx.fill()
      band(-100, y - 30, 200, 42, dark)
      ctx.fillStyle = white
      ctx.font = 'bold 33px Arial'
      ctx.fillText('SUOMI', 0, y - 7)
      ctx.fillStyle = dark
      ctx.font = 'italic 1000 126px Arial'
      ctx.fillText(['24', '07', '10', '88'][l.outfit] ?? '42', -6, y + 75)
    } else {
      band(39, 234, 79, 49, white)
      band(61, 234, 13, 49, blue)
      band(39, 252, 79, 13, blue)
    }
    ctx.restore()
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}