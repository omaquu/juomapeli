import * as T from 'three'

// A repeating mask, not a pre-dyed material. Mipmaps filter the actual ink
// coverage; the two dyes are mixed in linear light by the kit shader.
export function swatch(id: number) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 256
  const c = tile.getContext('2d')!
  c.fillStyle = '#000'
  c.fillRect(0, 0, 256, 256)
  c.fillStyle = c.strokeStyle = '#fff'
  const disk = (r: number) => {
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.fill()
  }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++) {
      c.save()
      c.translate(i * 128, j * 128)
      switch (id) {
        case 2:
          c.fillRect(0, 20, 128, 44)
          c.fillRect(0, 77, 128, 9)
          break
        case 3:
          if (!i && !j)
            for (let k = 0; k <= 512; k += 128) {
              c.beginPath()
              c.moveTo(-40, k + 40)
              c.lineTo(k + 40, -40)
              c.lineWidth = 37
              c.stroke()
            }
          break
        case 4:
          if (i === j) c.fillRect(0, 0, 128, 128)
          break
        case 5:
          c.translate(32 + 64 * (j % 2), 64)
          disk(28)
          break
        case 6:
          c.translate(60, 64)
          c.rotate((i + j) * 0.5)
          for (let k = 0; k < 6; k++) {
            c.rotate(Math.PI / 3)
            c.beginPath()
            c.ellipse(0, 29, 12, 20, 0, 0, 7)
            c.fill()
          }
          c.fillStyle = '#000'
          disk(14)
          c.fillStyle = '#fff'
          disk(8)
          break
        case 7:
          for (let k = 0; k < 2; k++) {
            c.globalAlpha = 0.38
            c.fillRect(18, 0, 51, 128)
            c.globalAlpha = 0.9
            c.fillRect(76, 0, 6, 128)
            c.fillRect(102, 0, 3, 128)
            c.translate(128, 0)
            c.rotate(Math.PI / 2)
          }
          break
        case 8:
          c.beginPath()
          c.moveTo(64, 0)
          c.lineTo(121, 64)
          c.lineTo(64, 128)
          c.lineTo(7, 64)
          c.fill()
          c.translate(64, 64)
          c.fillStyle = '#000'
          disk(12)
          break
        case 9:
          if (!i) {
            c.beginPath()
            c.moveTo(-128, 64)
            for (let x = -128; x <= 256; x += 128) c.bezierCurveTo(x + 32, -40, x + 96, 168, x + 128, 64)
            c.lineWidth = 32
            c.stroke()
          }
          break
        case 10:
          c.translate(64, 64)
          c.rotate(0.35 * (i - j))
          c.beginPath()
          for (let k = 0; k < 10; k++) {
            c.lineTo(0, k % 2 ? -21 : -54)
            c.rotate(Math.PI / 5)
          }
          c.fill()
          break
        case 11:
          c.beginPath()
          c.moveTo(64, 111)
          c.bezierCurveTo(-48, 24, 52, 1, 64, 43)
          c.bezierCurveTo(76, 1, 176, 24, 64, 111)
          c.fill()
          break
      }
      c.restore()
    }
  const map = new T.CanvasTexture(tile)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

// All coordinates are rest metres. Alternate warp/weft crowns, recessed
// needle holes and an arched lockstitch disappear before they alias.
export const weave = `
  vec2 yarn=clothUV/.00165;
  vec2 widths=fwidth(yarn);
  float resolved=1.-smoothstep(.15,.55,max(widths.x,widths.y));
  vec2 crown=cos(yarn*6.2831853);
  float warp=.5+.5*cos(3.141593*(yarn.x+yarn.y));
  float thread=mix(crown.x,crown.y,warp);
  float pitch=dot(clothUV,vec2(1.,.72))/.005;
  float s=fract(pitch);
  float stitch=4.*s*(1.-s)*(1.-smoothstep(.25,.68,fwidth(pitch)));
  float aa=max(.0004,fwidth(d));
  float seam=1.-smoothstep(.00035,.00065+aa,abs(d-.009));
  cloth*=1.+.105*resolved*thread-.17*exp(-abs(d-.011)*650.)-.21*exp(-d*360.);
  cloth=mix(cloth,mix(cloth*.5,vec3(1.),.67*stitch),seam*min(1.,.0016/aa));
`
