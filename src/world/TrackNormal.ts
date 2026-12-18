import * as T from 'three'
import { seeded } from '../core/MathUtils'
// Tileable central differences of a deterministic sand height field.
export function trackNormal() {
  const size = 256,
    n = size * size,
    r = seeded(275),
    field = Float32Array.from({ length: n }, () => r()),
    pixels = new Uint8Array(n * 4)
  const h = (x: number, y: number) => field[(x & 255) + size * (y & 255)]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = 4 * (x + y * size)
      pixels[i] = 128 + 48 * (h(x - 1, y) - h(x + 1, y))
      pixels[i + 1] = 128 + 48 * (h(x, y - 1) - h(x, y + 1))
      pixels[i + 2] = 251
      pixels[i + 3] = 255
    }
  const tex = new T.DataTexture(pixels, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
