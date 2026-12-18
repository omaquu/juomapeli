// Adapted from Kumpukuume / wardrobeBack.ts: original bat, butterfly and feather profiles.
import { ink, loft, mix, snow, type Ring, gold, sides, type Trim, type XY } from './Trim'
export function angel(a: Trim) {
  // Long flight feathers and two staggered rows of coverts. Each feather
  // curves out of the same shoulder arch; its arched section catches rim light.
  for (let row = 0; row < 3; row++) {
    const count = 7 - row
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1),
        root = 235 - 37 * row - 172 * u,
        y = 178 - 24 * row - 142 * u
      const reach = (476 - 245 * u) * (1 - 0.18 * row),
        drop = 258 - 400 * u - 42 * row
      const c = row === 1 ? '#c1e6ff' : i % 2 ? '#f5feff' : '#e1efff'
      for (const face of row ? sides : [0]) {
        const x = face * row * 18
        const points: Ring[] = [
          [root - 86, 1, 1, x, -y + 54],
          [root, 25, 61, x, -y],
          [root + reach * 0.43, 29, 69, x, -y - drop * 0.32 - 22],
          [root + reach * 0.82, 17, 39, x, -y - drop * 0.73 - 12],
          [root + reach, 0, 0, x, -y - drop],
        ]
        a.add(c, loft(points, 10).rotateX(Math.PI / 2), 2)
      }
    }
  }
  a.bead(snow, 0, 48, 74, 63, 82, 141, 2, -0.5)
  for (const s of sides) {
    a.seam(gold, 7, [s * 54, 39, 62], [s * 60, 106, 144], [s * 62, 149, 264], [s * 52, 193, 347])
    a.bead(gold, 64 * s, 64, 92, 9, 38, 38, 1)
    a.bead('#36c9f3', 72 * s, 64, 92, 8, 26, 26, 1)
  }
}

export function bat(a: Trim, p: string) {
  const membrane = '#7b3896',
    light = mix('#f52f7c', p, 0.22)
  const fingers: XY[] = [
    [713, 137],
    [610, -64],
    [420, -142],
    [221, -173],
    [5, -68],
  ]
  const web: XY[] = [
    [673, 108],
    [538, 53],
    [337, 3],
    [122, -38],
  ]
  const wrist: XY = [330, 261]
  for (let i = 0; i < 4; i++) {
    const [z0, y0] = fingers[i],
      [z1, y1] = fingers[i + 1],
      [z, y] = web[i]
    const arc: XY[] = []
    for (let j = 0; j <= 10; j++) {
      const u = j / 10,
        v = 1 - u
      arc.push([z0 * v * v + 2 * u * v * z + z1 * u * u, y0 * v * v + 2 * u * v * y + y1 * u * u])
    }
    const rim: XY[] =
      i === 0
        ? [
            [514, 260],
            [631, 198],
          ]
        : []
    const inner: XY[] =
      i === 3
        ? [
            [-21, 0],
            [160, 185],
          ]
        : []
    a.patch(i % 2 ? membrane : '#542571', -7, [wrist, ...rim, ...arc, ...inner], 14, 0, 2)
    a.seam(ink, 8, ...arc.map(([z, y]): [number, number, number] => [0, y, z]))
    a.seam(ink, 14, [0, 261, 330], [0, 150 + y0 / 2, (z0 + 330) / 2], [0, y0, z0])
    a.patch(
      light,
      -10,
      [
        [330, 246],
        [z0 * 0.74 + 86, y0 * 0.74 + 70],
        [z0 * 0.61 + z1 * 0.09 + 99, y0 * 0.61 + y1 * 0.09 + 92],
      ],
      20,
    )
  }
  a.seam(ink, 26, [0, 0, 0], [0, 189, 154], [0, 261, 330], [0, 252, 512], [0, 137, 713])
  a.seam(light, 10, [0, 23, 0], [0, 211, 154], [0, 284, 330], [0, 274, 512], [0, 152, 713])
  a.shell(
    '#fff0cb',
    [
      [257, 28, 40, 0, 336],
      [305, 16, 24, 0, 350],
      [370, 0, 0, 0, 386],
    ],
    2,
  )
  a.bead(ink, 0, 254, 334, 39, 46, 46, 2)
  for (const s of sides) a.bead(light, 35 * s, 254, 334, 10, 26, 26)
}

export function butterfly(a: Trim) {
  const cyan = '#49f6f7',
    blue = '#3370eb',
    pink = '#ff56b4',
    violet = '#9538bd'
  // Enamel-like cells set through the wing, readable from the chase camera too.
  const cell = (c: string, points: XY[], d = 10) => a.patch(c, -d, points, d * 2, 0, c === ink ? 2 : 0)
  cell(
    ink,
    [
      [0, -46],
      [57, 124],
      [204, 286],
      [364, 384],
      [529, 433],
      [601, 425],
      [629, 387],
      [612, 269],
      [580, 222],
      [566, 148],
      [539, 126],
      [506, 72],
      [423, 24],
      [484, -16],
      [492, -80],
      [457, -141],
      [429, -151],
      [401, -198],
      [350, -203],
      [293, -242],
      [267, -318],
      [237, -249],
      [159, -205],
      [70, -124],
    ],
    7,
  )
  cell(violet, [
    [46, -5],
    [366, 13],
    [430, -36],
    [418, -98],
    [330, -162],
    [237, -194],
    [137, -142],
  ])
  cell(pink, [
    [66, -20],
    [179, -120],
    [228, -175],
    [281, -186],
    [324, -139],
    [239, -66],
  ])
  cell(blue, [
    [38, 29],
    [90, 134],
    [270, 302],
    [463, 371],
    [524, 300],
    [473, 149],
    [398, 64],
    [245, 39],
  ])
  cell(
    cyan,
    [
      [92, 121],
      [188, 234],
      [346, 318],
      [455, 338],
      [215, 206],
    ],
    12,
  )
  cell(
    '#94cbff',
    [
      [68, 60],
      [298, 98],
      [435, 152],
      [406, 90],
      [324, 62],
    ],
    12,
  )
  cell(
    pink,
    [
      [175, 139],
      [428, 242],
      [468, 197],
      [398, 167],
      [247, 130],
    ],
    12,
  )
  for (const [z, y] of [
    [460, 360],
    [562, 279],
    [513, 170],
    [457, 99],
    [308, -190],
    [409, -130],
    [452, -53],
  ])
    a.seam(ink, 7, [0, 21, 34], [0, y * 0.4 + 3, z * 0.55], [0, y, z])
  for (const s of sides) {
    for (const [z, y, r] of [
      [508, 368, 17],
      [556, 385, 12],
      [576, 330, 16],
      [567, 270, 11],
      [532, 199, 13],
      [501, 138, 10],
      [464, -34, 11],
      [441, -93, 13],
      [370, -154, 12],
      [314, -193, 9],
    ])
      a.bead(snow, 7 * s, y, z, 5, r, r)
    for (const [z, y, r] of [
      [422, 259, 59],
      [319, -86, 67],
    ]) {
      a.bead(ink, 12 * s, y, z, 9, r, r, 1)
      a.bead(z > 400 ? pink : cyan, 18 * s, y, z, 9, r * 0.7, r * 0.7)
      a.bead(ink, 24 * s, y, z, 8, r * 0.43, r * 0.43)
      a.bead(snow, 31 * s, y + 14, z + 9, 4, 10, 10)
    }
  }
}
