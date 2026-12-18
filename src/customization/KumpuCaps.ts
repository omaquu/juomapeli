// Adapted from Kumpukuume / wardrobeHats.ts. Dimensions in millimetres.
import type * as T from 'three'
import { ink, mix, navy, onBody, sheet, snow, type Ring, brass, gold, lightGold, sides, type Trim } from './Trim'
type Look = { primary: string; accent: string; head: string }
const tau = Math.PI * 2
const cream = '#fff0d5'
const leather = '#71342c'
const steel = '#8faace'
// Shared draft coordinates for hat construction and the hair clearance envelope.
export const capRows: Ring[] = [
  [172, 154, 144, -5],
  [216, 153, 140, -6],
  [256, 126, 118, -9],
  [285, 88, 84, -10],
  [302, 46, 43, -13],
  [308, 0, 0, -13],
]

export const knitRows: Ring[] = [
  [174, 127, 117, -5],
  [211, 124, 112, -6],
  [246, 99, 89, -7],
  [266, 70, 62, -8],
  [279, 38, 34, -9],
  [283, 0, 0, -9],
]
export function knit(a: Trim, head: T.Group, l: Look, soft: T.Group[]) {
  const panda = l.head === 'panda',
    pom = l.head === 'beanie'
  const wool = pom ? l.primary : panda ? snow : '#bf6438'
  const cuff = pom ? mix(wool, ink, 0.65) : panda ? ink : '#7b3626'
  // Raise the front hem to expose the brow and taper it down over the nape.
  a.browRoom = 0
  const crown = knitRows
  a.add(
    wool,
    sheet(36, crown.length - 1, (u, v) => {
      const i = Math.round(v * (crown.length - 1))
      const p = onBody(crown, u * tau, crown[i][0])
      if (!i) p[1] += 18 * Math.cos(u * tau)
      return p
    }),
  )
  const brim: Ring[] = [
    [167, 121, 111, -5],
    [171, 135, 124, -5],
    [195, 134, 122, -5],
    [201, 126, 116, -5],
  ]
  const fold = (angle: number, y: number, lift = 0) => {
    const p = onBody(brim, angle, y, lift)
    p[1] += 18 * Math.cos(angle)
    return p
  }
  a.add(
    cuff,
    sheet(36, 3, (u, v) => fold(u * tau, brim[Math.round(v * 3)][0])),
    1.5,
  )
  for (let i = 0; i < 36; i++) {
    const t = (i * tau) / 36
    a.seam(mix(cuff, wool, 0.16), 1.85, fold(t, 173), fold(t, 194))
  }
  if (pom) {
    for (let i = 0; i < 16; i++) {
      const t = (i * tau) / 16
      a.seam(
        i % 2 ? cream : l.accent,
        3.4,
        onBody(crown, t, 222, 2),
        onBody(crown, t + 0.098, 236, 2),
        onBody(crown, t + 0.196, 222, 2),
        onBody(crown, t + 0.294, 236, 2),
        onBody(crown, t + 0.393, 222, 2),
      )
    }
    a.shell(
      l.accent,
      [
        [243, 107, 96, -7],
        [250, 101, 90, -7],
      ],
      0,
    )
    soft.push(
      a.pivot(head, 'pompom', -10, 276, 0, (b) => {
        b.bead(l.accent, 0, 28, 0, 33, 34, 33, 1.8)
        for (let i = 0; i < 9; i++)
          b.bead(
            i % 3 ? l.accent : mix(l.accent, snow, 0.4),
            19 * Math.sin(i * 3),
            28 + 22 * Math.sin((i * tau) / 9),
            23 * Math.cos((i * tau) / 9),
            14,
            14,
            14,
            1,
          )
      }),
    )
    soft[soft.length - 1].scale.setScalar(0.85)
    return
  }
  for (const s of sides) {
    soft.push(
      a.pivot(head, 'plush' + s, -12, panda ? 254 : 248, s * (panda ? 77 : 74), (b) => {
        b.bead(panda ? ink : cuff, 0, 15, 0, 26, 41, 38, 2.4)
        b.bead(panda ? navy : '#ffae87', 19, 16, 0, 10, 25, 25, 1)
      }),
    )
    if (panda) a.bead(ink, 95, 235, s * 46, 11, 26, 20, 0, -s * 0.52, -s * 0.43)
    a.bead(panda ? snow : ink, 103, 237, s * 45, 7, 9, 8)
    a.bead(panda ? ink : snow, 109, 239, s * 45, 3, 4, 3)
  }
  a.bead(cream, 112, 228, 0, 15, 17, 28, 1)
  a.bead(ink, 126, 232, 0, 5, 6, 10)
  for (const s of sides) a.seam(ink, 1.9, [128, 229, 0], [126, 222, 5 * s], [125, 224, 11 * s])
}

export function coronet(a: Trim) {
  // Fold an eight-point diadem around the hair. The inside has its own dark amber face.
  for (const inside of [false, true]) {
    a.add(
      inside ? brass : gold,
      sheet(64, 3, (u, v) => {
        const t = (inside ? 1 - u : u) * tau
        const peak = (1 - Math.abs(Math.sin(t * 4))) ** 1.25
        const r = 147 + v * (8 + 13 * peak) - (inside ? 4 : 0)
        return [r * Math.cos(t) - 4, 211 + v * (45 + peak * (75 + 18 * Math.cos(4 * t))), r * 0.94 * Math.sin(t)]
      }),
      1.4,
    )
  }
  a.shell(
    brass,
    [
      [202, 147, 138, -4],
      [219, 153, 144, -4],
    ],
    1.5,
  )
  a.shell(
    lightGold,
    [
      [210, 154, 145, -4],
      [218, 155, 146, -4],
    ],
    0,
  )
  for (let i = 0; i < 8; i++) {
    const t = (i * tau) / 8,
      x = Math.cos(t),
      z = Math.sin(t)
    a.bead(lightGold, x * 166 - 4, 331 + 18 * Math.cos(4 * t), z * 157, 12, 12, 12, 1)
    a.bead(brass, x * 152 - 4, 251, z * 143, 12, 26, 21, 0, 0, -t)
    a.bead(i % 2 ? '#0bdaca' : '#f42360', x * 159 - 4, 251, z * 150, 10, 20, 15, 0, 0, -t)
    a.bead(snow, x * 166 - 4, 259, z * 156, 4)
  }
}

export function pilot(a: Trim) {
  a.shell(leather, capRows)
  a.shell(
    '#381e2b',
    [
      [174, 157, 145, -5],
      [201, 157, 144, -5],
    ],
    1,
  )
  for (const s of sides) {
    a.bead(leather, -8, 144, s * 129, 62, 93, 26, 2)
    a.bead(cream, -9, 109, s * 144, 46, 55, 14, 1)
    a.bead('#412433', -9, 118, s * 156, 39, 39, 8, 1)
    a.bead(brass, -9, 118, s * 163, 26, 26, 5)
    a.bead(gold, -9, 118, s * 167, 12, 12, 4)
    a.seam('#d4834a', 3, [-138, 213, s * 48], [-74, 277, s * 51], [0, 298, s * 46], [85, 266, s * 39])
    // Brass goggles parked above the separate eyewear slot.
    a.bead(ink, 128, 226, 60 * s, 29, 53, 56, 1, 0, -s * 0.46)
    a.bead(gold, 142, 227, 66 * s, 22, 47, 51, 1, 0, -s * 0.46)
    a.bead('#19526e', 150, 228, 70 * s, 18, 39, 43, 0, 0, -s * 0.46)
    a.bead('#69f8ff', 164, 242, 73 * s, 5, 11, 28, 0, 0, -s * 0.46)
    a.bead(snow, 169, 244, 64 * s, 4, 6, 9)
  }
  a.seam(gold, 6, [158, 227, -25], [160, 235, 0], [158, 227, 25])
}
export function headphones(a: Trim, l: Look) {
  const aqua = '#52f5ed',
    violet = '#8054ff'
  // Rounded headband with a strip of coloured enamel over the padded lining.
  const band = (c: string, width: number, r: number, offset: number) =>
    a.add(
      c,
      sheet(12, 36, (u, v) => {
        const arc = (0.5 - v) * Math.PI,
          t = u * tau
        const d = offset + r * Math.sin(t)
        return [-8 + width * Math.cos(t), 139 + (164 + d) * Math.cos(arc), (149 + d) * Math.sin(arc)]
      }),
      0,
    )
  band(ink, 26, 13, 0)
  band(violet, 23, 8, 8)
  band(aqua, 7, 3, 15)
  for (const s of sides) {
    const disc = (c: string, z: number, r: number, d: number) => a.bead(c, -5, 116, s * z, r, r * 1.07, d, 1)
    disc(ink, 138, 64, 30)
    disc(violet, 157, 60, 25)
    disc(aqua, 171, 50, 15)
    disc(navy, 177, 43, 13)
    a.bead(ink, -6, 179, s * 156, 20, 17, 10, 1)
    a.bead(l.accent, -6, 180, s * 165, 12, 7, 4)
    for (let i = -2; i <= 2; i++) {
      const h = [10, 19, 26, 14, 8][i + 2]
      a.seam(i === 0 ? snow : aqua, 3.2, [i * 11 - 5, 116 - h, s * 188], [i * 11 - 5, 116 + h, s * 188])
    }
  }
}
export function cap(a: Trim, p: string, k: string) {
  a.shell(p, capRows)
  for (let i = 0; i < 6; i++) {
    const t = ((i + 0.5) * tau) / 6
    a.seam(mix(p, ink, 0.5), 2, ...[175, 216, 256, 285, 302, 307].map((y) => onBody(capRows, t, y, 1)))
  }
  a.bead(k, -13, 308, 0, 16, 10, 16, 1)
  a.bead(ink, 130, 175, 0, 102, 10, 128, 2)
  a.bead(k, 132, 180, 0, 102, 10, 129, 1)
  // Sew the badge onto the sloping front panel instead of floating it
  // on a vertical plane in front of the cap in profile.
  a.add(
    snow,
    sheet(32, 8, (u, v) => onBody(capRows, 0.28 * v * Math.cos(tau * u), 234 + 31 * v * Math.sin(tau * u), 1.2)),
  )
  const peaks = [222, 249, 238, 245, 222]
  a.add(
    p,
    sheet(4, 3, (u, v) => onBody(capRows, 0.4 * (u - 0.5), 222 + v * (peaks[Math.round(u * 4)] - 222), 3)),
  )
}
export function viking(a: Trim) {
  a.shell(steel, capRows)
  a.shell(
    brass,
    [
      [173, 160, 147, -5],
      [211, 158, 146, -5],
    ],
    2,
  )
  a.shell(
    gold,
    [
      [179, 162, 149, -5],
      [203, 161, 148, -5],
    ],
    0,
  )
  for (let i = 0; i < 14; i++)
    a.bead(lightGold, 161 * Math.cos((i * tau) / 14) - 5, 191, 148 * Math.sin((i * tau) / 14), 7, 7, 7, 1)
  a.seam(gold, 12, [-158, 195, 0], [-100, 282, 0], [-14, 307, 0], [83, 283, 0], [146, 210, 0])
  for (const s of sides) {
    a.bead(brass, -7, 238, s * 129, 56, 59, 39, 2)
    a.bead(gold, -7, 238, s * 151, 50, 51, 34, 1)
    a.shell(
      cream,
      [
        [199, 12, 12, -7, 166 * s],
        [215, 38, 51, -7, 187 * s],
        [246, 42, 70, 4, 211 * s],
        [275, 41, 48, 34, 244 * s],
        [306, 36, 30, 82, 259 * s],
        [346, 18, 15, 147, 244 * s],
        [396, 0, 0, 216, 208 * s],
      ],
      2.6,
      18,
    )
  }
}
