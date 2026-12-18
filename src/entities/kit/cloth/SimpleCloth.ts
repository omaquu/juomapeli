// three-simplecloth 0.0.6 (bandinopla, MIT; public/LICENSE-three-simplecloth.txt).
// CPU port of calculateRestLengths, updateSkinningPoints, computeSpringForces
// and computeVertexForces. Solve residuals in the moving bind frame, not
// absolute world positions: a delayed worker frame cannot detach a garment.
import { calculateGeometry } from './Geometry'
export type ClothData = {
  points: Float32Array
  triangles: Uint32Array
  shell: Float32Array
  zones: Uint8Array
  fabric: Float32Array
}
export type Drive = { dt: number; push: Float32Array; reset: boolean; wind: number; speed: number; strength: number }
export type Command = { id: number } & ({ init: ClothData } | { tick: Drive; buffer: Float32Array } | { drop: true })
export const step = 1 / 90
export class SimpleCloth {
  private graph: ReturnType<typeof calculateGeometry>
  private current: Float32Array
  private force: Float32Array
  private bounds: Float32Array
  private zones: Uint8Array
  private fabric: Float32Array
  private previous: Float32Array
  private remainder = 0
  private clock = 0
  private degree: Float32Array
  constructor(data: ClothData) {
    const g = (this.graph = calculateGeometry(data.points, data.triangles))
    this.current = g.vPos.slice()
    this.force = new Float32Array(g.vPos.length)
    this.bounds = new Float32Array(g.vPos.length)
    this.previous = g.vPos.slice()
    this.fabric = data.fabric
    this.zones = new Uint8Array(3 * g.uniqueCount)
    this.degree = new Float32Array(g.uniqueCount)
    for (let i = 0; i < g.indices.length; i++) {
      const j = g.indices[i]
      for (let k = 0; k < 3; k++) this.zones[3 * j + k] = data.zones[3 * i + k]
      for (let k = 0; k < 4; k++) this.bounds[j * 4 + k] = data.shell[4 * i + k]
    }
    const s = g.springs,
      rest = new Float32Array(s.buffer),
      p = g.vPos
    for (let i = 0; i < s.length; i += 4) {
      const a = s[i] * 4,
        b = s[i + 1] * 4
      rest[i + 2] = Math.max(0.000001, Math.hypot(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]))
      this.degree[a / 4]++
      this.degree[b / 4]++
    }
    for (let i = 0; i < s.length; i += 4)
      rest[i + 3] = this.fabric[3] * Math.min(1, 7 / Math.max(this.degree[s[i]], this.degree[s[i + 1]]))
  }
  private solve(d: Drive, rest: Float32Array) {
    const { springs: s, vPos: p } = this.graph,
      x = this.current,
      f = this.force,
      bounds = this.bounds
    this.previous.set(x)
    this.clock += step
    const [travel, air, drag] = this.fabric
    const gust = air * d.wind * (0.72 + 0.34 * Math.sin(this.clock * 4.3) + 0.19 * Math.sin(this.clock * 9.1))
    const dt2 = step * step
    for (let i = 0; i < x.length; i += 4) {
      const mask = p[i + 3]
      if (mask === 1) continue
      const z = 3 * (i >> 2),
        a = this.zones[z],
        b = this.zones[z + 1],
        mix = this.zones[z + 2] / 255
      for (let k = 0; k < 3; k++) {
        x[i + k] += (p[i + k] - x[i + k]) * mask * 0.59
        const inertia = d.push[a + k] + (d.push[b + k] - d.push[a + k]) * mix
        f[i + k] = drag * f[i + k] + inertia * dt2
      }
      // The drafted hanging shape already includes its own weight. Aerodynamic
      // pressure ripples across the surface, strongest on a free crosswind edge.
      const ripple = Math.sin(15 * this.clock + p[i] * 22 + p[i + 1] * 17 + p[i + 2] * 12)
      const flow = air * d.speed * (0.93 + 0.37 * ripple)
      const lift = (Math.abs(gust * bounds[i]) + Math.abs(flow * bounds[i + 2])) * (0.26 + 0.32 * ripple)
      f[i] += (gust + lift * bounds[i]) * dt2
      f[i + 1] += (lift * 0.52 - 2.7) * dt2
      f[i + 2] += (lift * bounds[i + 2] - flow) * dt2
    }
    for (let i = 0; i < s.length; i += 4) {
      const a = s[i] * 4,
        b = s[i + 1] * 4
      if (p[a + 3] === 1 && p[b + 3] === 1) continue
      const u = x[b] - x[a],
        v = x[b + 1] - x[a + 1],
        w = x[b + 2] - x[a + 2]
      const dist = Math.max(0.000001, Math.sqrt(u * u + v * v + w * w))
      const k = ((dist - rest[i + 2]) * rest[i + 3]) / dist
      // Resist shear in thin piping triangles too. Scatter a small bending
      // term in residual space; it cannot iron out a pleat in the rest cut.
      const bend = 0.26 * rest[i + 3]
      const du = u * k + (u - (p[b] - p[a])) * bend
      const dv = v * k + (v - (p[b + 1] - p[a + 1])) * bend
      const dw = w * k + (w - (p[b + 2] - p[a + 2])) * bend
      if (p[a + 3] !== 1) {
        f[a] += du
        f[a + 1] += dv
        f[a + 2] += dw
      }
      if (p[b + 3] !== 1) {
        f[b] -= du
        f[b + 1] -= dv
        f[b + 2] -= dw
      }
    }
    for (let i = 0; i < x.length; i += 4) {
      const free = 1 - p[i + 3]
      if (!free) continue
      const length2 = f[i] ** 2 + f[i + 1] ** 2 + f[i + 2] ** 2
      const m = length2 * free * free > 0.0001 ? 0.01 / Math.sqrt(length2) : free
      let u = x[i] - p[i] + (f[i] *= m),
        v = x[i + 1] - p[i + 1] + (f[i + 1] *= m),
        w = x[i + 2] - p[i + 2] + (f[i + 2] *= m)
      // A per-pin body tangent plane follows the very same skin weights as the panel.
      const clearance = bounds[i + 3]
      const penetration = Math.min(0, u * bounds[i] + v * bounds[i + 1] + w * bounds[i + 2] + clearance * 0.42)
      u -= penetration * bounds[i]
      v -= penetration * bounds[i + 1]
      w -= penetration * bounds[i + 2]
      // Separate tangent travel from the inward stop. Remove momentum into
      // the body instead of storing an impulse that snaps out on reversal.
      if (penetration < 0) {
        const into = Math.min(0, f[i] * bounds[i] + f[i + 1] * bounds[i + 1] + f[i + 2] * bounds[i + 2])
        for (let k = i; k < i + 3; k++) f[k] -= into * bounds[k]
      }
      const max = travel * free,
        dist2 = u * u + v * v + w * w
      const cap = 1 / Math.sqrt(1 + dist2 / (max * max))
      for (let k = i; k < i + 3; k++) f[k] *= cap
      x[i] = p[i] + u * cap
      x[i + 1] = p[i + 1] + v * cap
      x[i + 2] = p[i + 2] + w * cap
    }
  }
  update(d: Drive, out: Float32Array) {
    const g = this.graph
    if (d.reset || !d.strength) {
      this.force.fill(0)
      this.current.set(g.vPos)
      this.previous.set(g.vPos)
      this.clock = 0
      this.remainder = 0
      out.fill(0)
      return
    }
    this.remainder += Math.min(0.09, d.dt)
    const rest = new Float32Array(g.springs.buffer)
    while (this.remainder >= step) {
      this.remainder -= step
      this.solve(d, rest)
    }
    const alpha = this.remainder / step
    for (let i = 0; i < g.indices.length; i++) {
      const j = 4 * g.indices[i]
      for (let k = 0; k < 3; k++) {
        const t = j + k
        out[i * 3 + k] = (this.previous[t] - g.vPos[t] + alpha * (this.current[t] - this.previous[t])) * d.strength
      }
    }
  }
}