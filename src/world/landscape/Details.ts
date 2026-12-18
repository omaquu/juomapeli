import * as T from 'three'
import { Build, paint, rand, pick } from './Build'
import { cel } from '../../core/ShaderLibrary'

export function details(root: T.Group, b: Build) {
  const r = rand(64),
    iron = 0x342931,
    white = 0xffedd5
  // Paired café curtains: solid fluted cloth with a woven check.
  const fabric = paint(512, 512, (g) => {
    g.fillStyle = '#ffefda'
    g.fillRect(0, 0, 512, 512)
    g.fillStyle = '#d447339e'
    for (let i = 0; i < 512; i += 64) {
      g.fillRect(i, 0, 32, 512)
      g.fillRect(0, i, 512, 32)
    }
  })
  fabric.wrapT = T.RepeatWrapping
  fabric.repeat.y = 2.7
  const material = cel(0xffffff, { map: fabric, side: T.DoubleSide })
  for (const s of [-1, 1]) {
    b.line(iron, [s * 4.812, 2.994, -1.15], [s * 4.812, 2.994, 2.709], 0.049)
    for (const k of [-1, 1]) {
      const g = new T.PlaneGeometry(0.76, 1.8, 24, 18),
        pos = g.attributes.position
      for (let j = 0; j < pos.count; j++) {
        const u = g.attributes.uv.getX(j),
          v = g.attributes.uv.getY(j)
        const phase = u * 8 * Math.PI + v * 0.54
        const tie = 1 - 0.69 * Math.exp(-32 * (v - 0.325) ** 2)
        pos.setXYZ(
          j,
          s * (4.823 - 0.071 * Math.cos(phase)),
          1.996 + pos.getY(j) + 0.023 * Math.cos(phase) * (1 - v),
          0.78 + k * 1.584 + pos.getX(j) * tie,
        )
      }
      g.computeVertexNormals()
      root.add(new T.Mesh(g, material))
      for (let j = 0; j < 5; j++)
        b.put('ring', iron, s * 4.82, 2.953, 0.78 + k * 1.584 + (j - 2) * 0.164, 0.163, 0.17, 0.205, 0, 0, 0)
      b.box(0xffbc2c, 4.806 * s, 1.69, 0.78 + k * 1.584, 0.21, 0.091, 0.285)
    }
  }
  // Sauna towels, a striped bobble hat and a straw hat on the entrance pegs.
  for (const [x, tint] of [
    [-3.63, 0x68b5c3],
    [-3.242, 0xffac42],
  ]) {
    b.put('round', tint, x, 1.16, 4.097, 0.349, 0.988, 0.138, 0, 0, 0.026)
    for (const y of [0.79, 0.855]) b.box(white, x + 0.012, y, 4.023, 0.323, 0.026, 0.034)
  }
  b.put('orb', 0xb64932, -2.085, 1.564, 4.058, 0.44, 0.416, 0.326)
  b.put('pole', white, -2.085, 1.448, 4.031, 0.446, 0.113, 0.39)
  b.put('orb', white, -2.085, 1.8, 4.052, 0.128, 0.145, 0.116)
  b.put('pole', 0xf3b754, -2.88, 2.244, 4.068, 0.734, 0.074, 0.734, Math.PI * 0.5)
  b.put('pole', 0xe8a347, -2.88, 2.244, 3.951, 0.398, 0.224, 0.398, Math.PI * 0.5)
  b.put('pole', 0x973723, -2.88, 2.244, 4.001, 0.416, 0.066, 0.416, Math.PI * 0.5)
  // Split logs and a basket beside the firebox.
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4 - i; j++) {
      const x = 3.88 + j * 0.196 + i * 0.098,
        y = 0.122 + i * 0.174
      b.line(0x653622, [x, y, -1.35], [x, y, -0.73], 0.2)
      b.line(0xffbb63, [x, y, -0.73], [x, y, -0.72], 0.161)
    }
  for (const x of [3.744, 4.619]) b.box(iron, x, 0.306, -1.06, 0.051, 0.591, 0.514)
  // Window-side birch whisk in an enamel pail, several actual twig forks.
  const x = -4.19,
    z = -1.52
  b.put('stem', 0x448894, x, 0.236, z, 0.53, 0.472, 0.53, Math.PI)
  b.put('pole', white, x, 0.441, z, 0.55, 0.051, 0.55)
  b.put('pole', 0x2d3e42, x, 0.472, z, 0.48, 0.016, 0.48)
  b.put('ring', iron, x, 0.536, z, 0.529, 0.527, 0.29)
  for (let i = 0; i < 21; i++) {
    const a = 2.4 * i,
      h = 0.78 + r() * 0.744,
      dx = Math.sin(a) * 0.38,
      dz = Math.cos(a) * 0.38
    b.line(0x877345, [x, 0.4, z], [x + dx, h, z + dz], 0.019, 'stem')
    for (let j = 0; j < 5; j++) {
      const f = 1 - 0.089 * j
      b.put(
        'pebble',
        pick(r, [0x54862c, 0x8db239, 0xaac53f]),
        x + dx * f,
        0.4 + (h - 0.4) * f,
        z + dz * f,
        0.21,
        0.339,
        0.183,
        0.47,
        a,
        ((j % 2) - 0.5) * 0.8,
      )
    }
  }
  // Filament festoon lights alternating with the pennants.
  const bulbs = new Build()
  for (let i = -11; i < 11; i++) {
    const x = (i + 0.5) * 0.4,
      y = 2.93 + 0.37 * (x / 4.5) ** 2
    if (x > 1.98 && x < 3.86) continue
    b.put('pole', iron, x, y - 0.044, -2.122, 0.05, 0.077, 0.05)
    bulbs.put('orb', 0xffe6a1, x, y - 0.116, -2.122, 0.079, 0.102, 0.079)
  }
  bulbs.finish(root, false, new T.MeshBasicMaterial({ toneMapped: false }))
}
