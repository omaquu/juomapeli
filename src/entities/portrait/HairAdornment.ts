import * as T from 'three'
import { cel } from '../../core/AnimeShader'
import { seatLocks } from './ScalpFit'

// The pack keeps no OBJ materials. Each range is a run of *whole* connected
// islands in decoded samor.bin (see tools/hat48Parts.mjs), not a height cut:
// bangs intersect the opening and pom-pom cords extend past the jaw.
type Panel = [first: number, end: number, color: number]
interface Pattern {
  count: number
  panels: Panel[]
  trim?: boolean
  ease?: number
  rise?: number
}
const gold = 0xffc45b,
  ivory = 0xffedd6
const bonnet: Panel[] = [
  [0, 193, ivory],
  [193, 239, gold],
  [239, 467, 0x316f92],
  [467, 1061, gold],
]
const patterns: Record<number, Pattern> = {
  24: {
    count: 4467,
    panels: [
      [3906, 4226, 0x176597],
      [4226, 4467, 0xf6b345],
    ],
    ease: 1.12,
  }, // visor and rear tie
  26: {
    count: 4720,
    trim: true,
    panels: [
      [0, 129, 0xcc3655],
      [129, 317, gold],
    ],
  }, // bow
  38: {
    count: 3270,
    trim: true,
    panels: [
      [583, 647, gold],
      [647, 931, 0xcf4260],
    ],
  }, // pins and band
  40: {
    count: 2804,
    panels: [
      [0, 283, 0xa53559],
      [283, 624, ivory],
    ],
  }, // twin pompoms
  47: {
    count: 4998,
    trim: true,
    panels: [
      [3143, 4860, 0xe94e70],
      [4860, 4998, ivory],
    ],
  }, // flowers
  58: { count: 2813, panels: bonnet, rise: 1.8 }, // open crown, pearl chain
  94: { count: 3105, panels: [[2897, 3105, 0xac2347]] },
  103: {
    count: 2634,
    panels: [
      [0, 706, 0xf5dfcb],
      [706, 1036, 0xffadbc],
    ],
  },
  105: {
    count: 3109,
    panels: [
      [0, 333, 0x483461],
      [333, 408, gold],
    ],
    rise: 1.7,
  }, // brim, cone, buckle
  109: {
    count: 2460,
    panels: [
      [0, 252, 0x344962],
      [252, 646, 0x40758a],
      [646, 834, ivory],
    ],
  },
  110: {
    count: 2258,
    panels: [
      [1622, 2070, 0x855039],
      [2070, 2258, ivory],
    ],
  },
  112: { count: 2812, panels: bonnet },
  115: { count: 2812, panels: bonnet },
}

// Keep one indexed draw per textile, including contrasting trim. Compact both
// vertex sets: the fringe tracer, bounds, tuck and spring must see hair only.
export function detachAdornment(g: T.BufferGeometry, id: number, female: boolean, covered: boolean) {
  const pattern = patterns[id],
    p = g.attributes.position
  if (!pattern || p.count !== pattern.count) return
  const { panels, ease = 1.05, rise = 0 } = pattern
  const first = panels[0][0],
    end = panels[panels.length - 1][1],
    n = end - first
  const hair: number[] = [],
    cloth: number[] = []
  const index = g.index!.array
  const inside = (k: number) => k >= first && k < end
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i],
      b = index[i + 1],
      c = index[i + 2]
    if (inside(a) !== inside(b) || inside(b) !== inside(c)) return // changed pack: never tear a shell
    if (inside(a)) cloth.push(a - first, b - first, c - first)
    else hair.push(a < first ? a : a - n, b < first ? b : b - n, c < first ? c : c - n)
  }
  const locks = new Float32Array((p.count - n) * 3)
  locks.set(p.array.subarray(0, first * 3))
  locks.set(p.array.subarray(end * 3), first * 3)
  g.setAttribute('position', new T.BufferAttribute(locks, 3))
  g.setIndex(hair)
  // An explicit wardrobe choice replaces the integral hat; never crush a
  // second, dyed hat into the inside of the selected one.
  if (covered) return
  const piece = new T.BufferGeometry(),
    rgb = new Float32Array(n * 3)
  piece.setAttribute('position', new T.Float32BufferAttribute(p.array.subarray(first * 3, end * 3), 3))
  piece.setIndex(cloth)
  for (const [a, b, color] of panels) {
    const c = new T.Color(color)
    for (let i = a; i < b; i++) c.toArray(rgb, 3 * (i - first))
  }
  piece.setAttribute('color', new T.BufferAttribute(rgb, 3))
  // No fringe lift, shoulder sweep or tail bend on the shell. Size belongs
  // solely to the parent socket; this is the neutral OBJ-to-rig conversion.
  const sy = female ? 0.01055 : 0.00935
  piece.scale((female ? 0.00972 : 0.00745) * ease, sy, (female ? 0.01105 : 0.00895) * ease)
  piece.translate(0, (female ? 0.033 : 0.01) + rise * sy, female ? -0.024 : -0.021)
  // The bonnet's lower return is narrower than its shell. Give the ear
  // tips their own allowance, not a larger opening around the forehead.
  const pos = piece.attributes.position
  if (panels === bonnet || id === 110 || id === 109) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i)
      const side = T.MathUtils.smoothstep(Math.abs(x), 0.05, female ? 0.094 : 0.073)
      const band =
        (1 - T.MathUtils.smoothstep(Math.abs(y + 0.034), 0.04, 0.1)) *
        (1 - T.MathUtils.smoothstep(Math.abs(z + 0.035), 0.038, 0.103))
      const w = side * band
      pos.setX(i, x * (1 + w * (panels === bonnet ? (female ? 0.14 : 0.07) : 0.055)))
      if (panels === bonnet && female) pos.setY(i, y - 0.009 * w)
    }
  }
  seatLocks(piece, female)
  const mesh = new T.Mesh(piece, cel(0xffffff, { side: T.DoubleSide, vertexColors: true, roughness: 0.94 }))
  mesh.name = pattern.trim ? 'Hiuskoriste' : 'Kampauksen päähine'
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}
