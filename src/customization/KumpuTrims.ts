// Port from Kumpukuume / wardrobeBack.ts and wardrobeHats.ts.
import type * as T from 'three'
import { loft, mix, type Ring, gold, sides, type Trim } from './Trim'
const cream = '#fff0d5'
type Look = { primary: string; tail: string }
export function tails(a: Trim, l: Look) {
  // The loft axis runs backwards from the hips. Rings are [reach, vertical
  // radius, lateral radius, rise]; stripe boundaries share exact cross-sections.
  const sweep = (c: string, rows: Ring[], stroke = 2) => a.add(c, loft(rows, 16).rotateZ(Math.PI / 2), stroke)
  if (l.tail === 'raccoon') {
    const rings: Ring[] = [
      [-24, 22, 25, 0],
      [49, 47, 45, -8],
      [102, 63, 60, -31],
      [170, 78, 75, -68],
      [248, 86, 82, -104],
      [328, 91, 89, -124],
      [414, 84, 83, -128],
      [489, 66, 67, -115],
      [554, 38, 46, -84],
      [618, 0, 0, -38],
    ]
    for (let i = 0; i < rings.length - 1; i++) sweep(i % 2 ? '#343249' : i === 8 ? '#fff1db' : '#ad9f99', rings.slice(i, i + 2))
  } else if (l.tail === 'dragon') {
    const jade = mix('#008f80', l.primary, 0.13)
    const rings: Ring[] = [
      [-28, 43, 43, 0],
      [62, 69, 69, -6],
      [163, 76, 71, -40],
      [264, 62, 54, -87],
      [359, 44, 42, -118],
      [462, 38, 36, -119],
      [553, 28, 27, -93],
      [658, 16, 16, -32],
      [736, 0, 0, 41],
    ]
    sweep(jade, rings, 3)
    sweep(
      '#ffdc78',
      rings.map(([x, y, z, h = 0]) => [x, y * 0.4, z * 0.74, h - y * 0.72]),
      1,
    )
    for (const [x, r, , h = 0] of rings.slice(1, -1)) {
      const y = h + r * 0.75
      a.shell(
        '#ff5a37',
        [
          [y - 13, 45, 19, -x],
          [y + 25, 31, 15, -x - 17],
          [y + r + 29, 0, 0, -x - 56],
        ],
        2,
        10,
      )
      for (const s of sides) a.bead('#66ecac', -x, h, s * r * 0.85, 22, 14, 9)
    }
  } else {
    const red = '#e82452'
    a.seam('#680e40', 20, [23, 0, 0], [-114, -26, 0], [-212, -125, 0], [-356, -172, 0], [-496, -125, 0], [-592, 12, 0])
    a.seam(red, 14, [23, 7, 0], [-114, -19, 0], [-212, -118, 0], [-356, -165, 0], [-496, -118, 0], [-591, 16, 0])
    a.shell(
      gold,
      [
        [-31, 27, 24, -571],
        [-6, 27, 24, -587],
      ],
      2,
      14,
    )
    for (const s of sides)
      a.shell(
        red,
        [
          [-54, 1, 1, -580 + s * 94],
          [-3, 40, 25, -580 + s * 40],
          [37, 44, 28, -598 + s * 19],
          [144, 0, 0, -655],
        ],
        2,
        12,
      )
    a.seam('#ff8976', 5, [-611, 8, 23], [-627, 54, 18], [-649, 120, 6])
  }
}
export function fox(a: Trim, head: T.Group, soft: T.Group[]) {
  for (const s of sides)
    soft.push(
      a.pivot(head, `ear${s}`, -12, 235, 79 * s, (b) => {
        b.shell(
          '#ed6321',
          [
            [-18, 24, 45],
            [28, 46, 58],
            [71, 35, 43, -4],
            [123, 19, 21, -8],
            [155, 0, 0, -14],
          ],
          2.5,
          16,
        )
        b.shell(
          '#352336',
          [
            [101, 28, 32, -6],
            [132, 17, 18, -9],
            [162, 0, 0, -15],
          ],
          1.4,
          16,
        )
        b.shell(
          cream,
          [
            [8, 5, 35, 39],
            [39, 9, 42, 38],
            [76, 7, 25, 30],
            [132, 0, 0, 5],
          ],
          1,
          12,
        )
        b.shell(
          '#f78e75',
          [
            [32, 4, 21, 46],
            [60, 5, 18, 39],
            [101, 0, 0, 24],
          ],
          0,
          12,
        )
        for (const d of [-1, 0, 1])
          b.shell(
            cream,
            [
              [6, 7, 17, 43, d * 22],
              [53 - 10 * Math.abs(d), 0, 0, 52, d * 32],
            ],
            0,
            8,
          )
      }),
    )
}
