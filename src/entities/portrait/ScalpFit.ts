import * as T from 'three'
import { skull } from './Pack'
import type { Look } from '../../core/Types'

const { smoothstep: ramp, lerp } = T.MathUtils
const { abs, sin, cos, PI, hypot } = Math
const cols = 36, rows = 24, step = PI / cols
const profiles = new Map<boolean, Float32Array>()

// One meridian table per supplied head. The heads are symmetric above the ears.
// Rays start inside the cranium; use the first surface, not the outer ear.
function profile(f: boolean) {
  const known = profiles.get(f)
  if (known) return known
  const table = new Float32Array((cols + 1) * (rows + 1))
  const mesh = new T.Mesh(skull(f), new T.MeshBasicMaterial({ side: T.DoubleSide }))
  const ray = new T.Raycaster(new T.Vector3(0, f ? .02 : .005, f ? -.025 : -.021))
  for (let j = 0; j <= rows; j++) {
    const t = (j - 6) * step
    for (let i = 0; i <= cols; i++) {
      const a = i * step + .00001
      ray.ray.direction.set(sin(a) * cos(t), sin(t), cos(a) * cos(t))
      const hit = ray.intersectObject(mesh, false)[0]
      const k = j * (cols + 1) + i
      table[k] = hit?.distance ?? table[k-1] ?? (f ? .12 : .093)
    }
  }
  mesh.material.dispose(); mesh.geometry.dispose()
  profiles.set(f, table)
  return table
}

// Only bring embedded ridges out to the surface. Keep their original depth
// ordering, the attached roots, and the existing silhouette of loose lengths.
export function seatLocks(g: T.BufferGeometry, f: boolean) {
  const table = profile(f), p = g.attributes.position
  const cy = f ? .02 : .005, cz = f ? -.025 : -.021
  // Sparse ponytail panels span the dome with chords up to 95 mm long.
  // Allow for the arc sagitta at both endpoints without inflating dense cuts.
  const reach = new Float32Array(p.count), idx = g.index!.array
  for (let j = 0; j < idx.length; j++) {
    const a = idx[j], b = idx[j % 3 === 2 ? j-2 : j+1]
    if (a === b || Math.min(p.getY(a), p.getY(b)) < cy - .01) continue
    const span2 = (p.getX(a)-p.getX(b))**2 + (p.getY(a)-p.getY(b))**2 + (p.getZ(a)-p.getZ(b))**2
    if (span2 < .0025) continue
    const extra = Math.min(.008, span2 / (8 * (f ? .12 : .09)) - .0025)
    reach[a] = Math.max(reach[a], extra)
    reach[b] = Math.max(reach[b], extra)
  }
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) - cy, z = p.getZ(i) - cz
    const r = hypot(x, y, z)
    if (r > (f ? .165 : .133) || r < .045 || y < -.067) continue
    const u = Math.atan2(abs(x), z) / step
    const v = Math.asin(y / r) / step + 6
    if (v <= 0) continue
    const a = Math.min(cols - 1, Math.floor(u)), b = Math.min(rows - 1, Math.floor(v))
    const k = a + b * (cols + 1), l = k + cols + 1
    const surface = lerp(lerp(table[k], table[k+1], u-a), lerp(table[l], table[l+1], u-a), v-b)
    const gap = r - surface
    const blend = ramp(v, .5, 6) * ramp(r / surface, .48, .79)
    const cushion = (f ? .008 : .0065) + reach[i]
    const delta = cushion - gap
    if (delta <= -.003 || !blend) continue
    // Soft maximum with a non-zero slope to preserve thickness of closed locks.
    const lift = .86 * (delta + Math.sqrt(delta * delta + .000009)) * .5
    const scale = 1 + blend * lift / r
    p.setXYZ(i, x * scale, cy + y * scale, cz + z * scale)
  }
}

// Head size is inherited once, on the shared socket. Only local temple and
// brow changes need to be propagated to the hair when the user sculpts a face.
export function followTemples(g: T.BufferGeometry, look: Look) {
  const width = look.faceWidth ?? 0, length = look.faceLength ?? 0
  if (!width && !length) return
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const root = ramp(y, -.086, -.018) * (1-ramp(abs(x), .11, .16))
    const side = ramp(z, -.012, .025) * (1-ramp(y, 0, .045))
    const lift = (y-.022) * .119 * length * (1-ramp(y, 0, .035)) * ramp(z,.004,.043)
    p.setXYZ(i, x * (1 + root * .17 * Math.tanh(.083 * width * side / .17)), y + root * lift, z)
  }
}
