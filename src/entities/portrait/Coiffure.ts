import * as T from 'three'

type Point = [number, number, number]
const { sin, cos, PI, abs } = Math
const tau = PI * 2
const sides = [-1, 1]
// Scalp coordinates in the pack's neutral fit, before adapting to either rig.
// Azimuth zero is the forehead. Start inside the lining, never on a loose tip.
function root(u: number, v: number): Point {
  return [9.6 * sin(u) * cos(v), 10.1 * sin(v), 10 * cos(u) * cos(v)]
}

// Sweep a tapered, fluted oval through a transported frame. Append to the
// original indexed mesh so extra locks share its ink, shadows and spring pass.
export function style(g: T.BufferGeometry, shape: number, source: number) {
  const pos = Array.from(g.attributes.position.array),
    index = Array.from(g.index!.array)
  const seam = pos.length
  // Echo the front parting at the back, rather than attaching the same
  // identical tail to every cut. Vary fall, arc, length and edge texture.
  const [fall, sweep, curl, rake] =
    source === 20
      ? [0.77, 3.8, 0, -0.7]
      : source === 85
        ? [1.12, -2.5, 2.4, 0.8]
        : source === 36
          ? [0.85, 0, 0, 0.4]
          : source === 104
            ? [1, 3, 1.3, 1]
            : [1.1, -4.5, 0, -0.3]
  const V = T.Vector3
  function lock(path: Point[], width: number, depth = width * 0.7, twist = 0, solid = false) {
    const curve = new T.CatmullRomCurve3(path.map((p) => new V(...p)))
    const steps = Math.max(12, path.length * 3)
    const tangent = curve.getTangent(0)
    const side = Math.abs(tangent.x) < 0.94 ? new V(1, 0, 0) : new V(0, 0, 1)
    const normal = new V(),
      offset = new V()
    const n = 8,
      start = pos.length / 3
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        center = curve.getPoint(t)
      curve.getTangent(t, tangent)
      side.addScaledVector(tangent, -side.dot(tangent)).normalize()
      normal.crossVectors(tangent, side)
      const profile = solid ? 1 : Math.sin((0.15 + 0.85 * t) * PI) ** 0.68
      for (let k = 0; k < n; k++) {
        const a = (k * tau) / n + twist * t,
          r = profile * (k % 2 ? 0.93 : 1)
        offset
          .copy(center)
          .addScaledVector(side, width * cos(a) * r)
          .addScaledVector(normal, depth * sin(a) * r)
        const i = pos.length / 3,
          next = k === n - 1 ? i + 1 - n : i + 1
        pos.push(offset.x, offset.y, offset.z)
        if (j) index.push(i - n, next - n, i, i, next - n, next)
      }
    }
    for (let k = 2; k < n; k++) {
      index.push(start, start + k, start + k - 1)
      if (solid) {
        const end = start + n * steps
        index.push(end, end + k - 1, end + k)
      }
    }
  }
  const series = (steps: number, point: (t: number) => Point) =>
    Array.from({ length: steps + 1 }, (_, i) => point(i / steps))
  // Three interwoven lobes: double frequency in depth gives alternating crossings.
  function braid(path: Point[], turns: number, radius: number, vertical = true) {
    const spine = new T.CatmullRomCurve3(path.map((p) => new V(...p)))
    for (let i = 0; i < 3; i++)
      lock(
        series(turns * 10, (t) => {
          const p = spine.getPoint(t),
            a = tau * (turns * t + i / 3),
            r = radius * (1 - 0.38 * t)
          if (vertical) p.x += sin(a) * r
          else p.z += sin(a) * r
          p.y += vertical ? 0 : cos(2 * a) * r * 0.58
          p.z += vertical ? cos(2 * a) * r * 0.58 : 0
          return p.toArray()
        }),
        radius * 0.78,
        radius * 0.72,
        0,
        true,
      )
  }
  function pony(s: number, high: boolean) {
    const x = s * (high ? 11 : 8),
      y = high ? 8 : -6,
      z = high ? -9 : -10
    for (let i = -3; i <= 3; i++) {
      const a = i / 3,
        spread = cos(a * 1.6)
      lock(
        [
          root(s ? s * 2.35 : PI, high ? 0.7 : -0.28),
          [x, y, z],
          [x + s * 4 + a * 3, y + 3 * spread, z - 4 - spread * 3],
          [x + s * 6 + a * 4, y - 8 - spread, z - 6 - spread * 3],
          [x + s * 4 + a * 5, y - 21, z - 4 - spread * 4],
          [x + s * 6 + a * 6, y - 30 - 6 * spread, z - 8 + 2 * a],
        ],
        2.25,
        2.1,
        a,
      )
    }
  }
  function bun(s: number) {
    const x = s * 9.3,
      y = s ? 10 : 13,
      z = s ? -4 : -5,
      r = s ? 3.7 : 4.7
    for (let i = 0; i < 5; i++) {
      const phase = (tau * i) / 5
      const path = series(14, (t) => {
        const a = phase + t * tau * 1.1,
          d = r * sin(t * PI)
        return [x + d * cos(a), y - r * cos(t * PI), z + d * sin(a)]
      })
      lock([root(s ? s * 2.1 : PI, 0.93), ...path, [x, y + 1, z]], 2.25, 1.8, 1)
    }
  }
  switch (shape) {
    case 0: // swept roll
      for (let i = -3; i <= 3; i++) {
        const x = i * 2,
          h = 17 - 0.12 * x * x
        lock(
          [root(x * 0.1, 0.6), [x, 9, 10], [x + 1, h - 2, 9], [x + 2, h, 3], [x + 1, 11, -7], [x, 6, -11]],
          2.2,
          2.5,
          -0.4,
        )
      }
      break
    case 1: // pointed ridge, fan back towards the nape
      for (let i = 0; i < 10; i++) {
        const a = 0.52 + i * 0.25,
          h = 19 - i * 0.48 + sin(i * 4)
        lock(
          [
            root(0, a),
            [0, 12 * sin(a), 12 * cos(a)],
            [sin(i * 3), h * sin(a + 0.1), h * cos(a + 0.1)],
            [1.4 * sin(i * 2), (h + 1) * sin(a + 0.3), (h + 1) * cos(a + 0.3)],
          ],
          3.1,
          2.9,
          i * 0.25,
        )
      }
      break
    case 2: // face-framing curtains
      for (const s of sides)
        for (let i = 0; i < 4; i++)
          lock(
            [
              root(0.11 * s, 1.18),
              [s * (2 + i), 11, 7],
              [s * (4 + i), 7, 13.3 - i * 0.7],
              [s * (8 + i), 1, 11 - i],
              [s * (10 + i), -7, 9 - i],
              [s * (8 + i), -19 + i * 2, 8 - i],
            ],
            2.1,
            1.6,
            0.7 * s,
          )
      break
    case 3: // oblique quiff and razor edge
      for (let i = 0; i < 7; i++)
        lock(
          [
            root(-0.85, 0.55),
            [-6, 10, 7 - i],
            [0, 13 + i * 0.36, 10 - i],
            [8, 10 + i * 0.7, 10 - i],
            [13 + i * 0.45, 3 + i * 1.4, 6 - i],
          ],
          2.65,
          2.1,
          0.56,
        )
      break
    case 4:
    case 5:
    case 6:
    case 7:
    case 8:
    case 18: {
      const span = shape === 4 ? 1.13 : shape === 18 ? 1.78 : 1.55
      for (let i = -9; i <= 9; i++) {
        const t = i / 9,
          a = t * span,
          s = sin(a),
          c = cos(a),
          wave = sin(i * 4.4)
        const end =
          shape === 4
            ? -22 + 7 * abs(t)
            : shape === 5
              ? -42 + 22 * abs(t)
              : shape === 6
                ? -35 + wave * 3
                : shape === 7
                  ? -17 - 10 * t
                  : shape === 8
                    ? -13 + 1.6 * wave
                    : -34 + 8 * cos(t * PI) + 3 * wave
        const flare = shape === 8 ? 6 : shape === 4 ? 1 : 2
        const path: Point[] = [
          root(PI - a, 1.04),
          [(9 + wave) * s, 8 + wave, -(10 + wave) * c],
          [(11 + wave * 0.7) * s, 2, -(12 + wave * 0.7) * c],
        ]
        for (let j = 1; j <= 7; j++) {
          const q = j / 7,
            bend = shape === 6 ? 2.45 * sin(10 * q + t * 4) : wave * 0.5
          const w = 12 + flare * q ** 4 + bend + (shape === 18 ? 5 * q : 0)
          path.push([
            s * w + wave * q,
            q * (end + wave * 1.6),
            -c * (13 + bend + flare * q ** 4) - q * (shape === 4 ? 4 : 1),
          ])
        }
        lock(path, 2.65, 1.92, 0.34 * wave)
      }
      break
    }
    case 9:
      pony(0, true)
      break
    case 10:
      sides.forEach((s) => pony(s, true))
      break
    case 11:
      pony(-1, false)
      break
    case 12:
      bun(0)
      break
    case 13:
      sides.forEach(bun)
      break
    case 14:
      braid(
        [
          root(-1.6, -0.36),
          [-12, 0.4, 1],
          [-11, 8, 2],
          [-7, 12, 2],
          [0, 14, 2],
          [7, 12, 2],
          [11, 8, 2],
          [12, 0.4, 1],
          root(1.6, -0.36),
        ],
        5,
        2.35,
        false,
      )
      break
    case 15:
    case 16:
      for (const s of shape === 15 ? sides : [0]) {
        const x = s * 12,
          z = s ? -7 : -16
        braid(
          [
            root(s * 2.23 || PI, s ? 0.24 : 0.8),
            [s * 10, s ? -2 : 8, z],
            [x, -12, z - 2],
            [x + s * 2, -24, z],
            [x, -34, z - 1],
          ],
          5,
          s ? 2.45 : 3.3,
        )
        for (let i = -1; i <= 1; i++)
          lock(
            [
              [x, -32, z - 1],
              [x, -34, z - 1],
              [x + i, -37, z - 1],
              [x + 2 * i, -40 + i, z - 3],
            ],
            1.75,
            1.5,
          )
      }
      break
    case 17:
      for (const s of sides)
        for (let i = 0; i < 3; i++) {
          const path = series(34, (t) => {
            const a = t * tau * 3 + i * 0.63,
              r = 4.2 - t * 2.1
            return [s * (14 + cos(a) * r), 6 - 31 * t - 1.6 * i, -4 + sin(a) * r]
          })
          lock([root(s * 1.94, 0.66), [s * 12, 8, -5], ...path], 2, 1.5, 0.65)
        }
      break
  }
  for (let i = seam; i < pos.length; i += 3) {
    const y = pos[i + 1],
      t = T.MathUtils.smoothstep(-y, 4, 29),
      rise = T.MathUtils.smoothstep(y, 8, 17)
    pos[i] += t * (sweep + curl * sin(0.34 * y)) + rise * rake * 2.7
    pos[i + 1] += Math.min(0, y + 6) * (fall - 1) + rise * rake
    pos[i + 2] += t * curl * cos(0.34 * y) + rise * rake * 1.8
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(index)
}
