import { Line3, Vector3 as V, MathUtils } from 'three'
import type { Field, FieldPoint, Prop } from '../../maps/Fields'
import { course, random } from './course'

// Horizontal capsules: half-length of the centre segment, then physical radius.
const shapes: Record<Prop | 'tree' | 'hut' | 'tower', [number, number]> = {
  tree: [0, 0.22],
  rock: [0, 0.93],
  tires: [0, 0.66],
  barrel: [0, 0.46],
  log: [1.32, 0.36],
  bale: [0.26, 0.79],
  fence: [1.65, 0.16],
  hut: [0.52, 1.78],
  tower: [0, 1.32],
}
const runner = 0.36
export type Solid = FieldPoint & { kind: keyof typeof shapes; half: number; radius: number }
function solid(kind: Solid['kind'], { x, z }: FieldPoint): Solid {
  const [half, radius] = shapes[kind]
  return { x, z, kind, half, radius }
}
function gap(b: Solid, x: number, z: number) {
  return Math.hypot(Math.max(0, Math.abs(b.x - x) - b.half), b.z - z) - b.radius
}

// Keep designer-made fences intact unless they actually seal off a checkpoint.
// A half-metre flood with a clearance margin guarantees traversable grid edges.
function ensureRoute(radius: number, spots: V[], blocks: Solid[]) {
  if (!blocks.length) return blocks
  const side = Math.floor(radius * 4) + 1,
    grid = new Uint8Array(side * side),
    queue = new Int32Array(grid.length),
    index = (v: number) => MathUtils.clamp(Math.round((v + radius) * 2), 0, side - 1),
    cell = (v: V) => index(v.x) + index(v.z) * side
  for (const b of blocks) {
    const r = b.radius + runner + 0.15
    for (let i = index(b.x - b.half - r); i <= index(b.x + b.half + r); i++)
      for (let j = index(b.z - r); j <= index(b.z + r); j++)
        if (gap(b, i / 2 - radius, j / 2 - radius) < runner + 0.15) grid[i + j * side] = 1
  }
  let begin = 0,
    end = 0
  function visit(k: number) {
    if (grid[k] === 0) {
      grid[k] = 2
      queue[end++] = k
    }
  }
  visit(cell(spots[0]))
  while (begin < end) {
    const k = queue[begin++]
    if (k % side) visit(k - 1)
    if (k % side !== side - 1) visit(k + 1)
    visit(k - side)
    visit(k + side)
  }
  // In a sealed area open a narrow corridor to the nearest already reachable cell.
  for (const spot of spots) {
    if (grid[cell(spot)] === 2) continue
    const line = new Line3(spot, new V()),
      tmp = new V()
    let best = Infinity
    for (let i = 0; i < end; i++) {
      const k = queue[i]
      tmp.set((k % side) / 2 - radius, 0, Math.floor(k / side) / 2 - radius)
      if (tmp.distanceToSquared(spot) < best) {
        best = tmp.distanceToSquared(spot)
        line.end.copy(tmp)
      }
    }
    blocks = blocks.filter((b) => {
      const center = new V(b.x, 0, b.z)
      return line.closestPointToPoint(center, true, tmp).distanceTo(center) > b.half + b.radius + 1
    })
  }
  return blocks
}

function finishPoint(radius: number, spots: V[], blocks: Solid[]) {
  // The bottle is an extra leg, never a reinterpretation of the last control.
  let best = -Infinity,
    finish = new V()
  for (let j = -4; j <= 4; j++)
    for (let i = -4; i <= 4; i++) {
      const x = (i * (radius - 4)) / 4,
        z = (j * (radius - 4)) / 4,
        candidate = new V(x, 0, z)
      const distance = Math.min(...spots.map((s) => s.distanceTo(candidate)))
      if (distance <= 3) continue
      const clearance = Math.min(10, distance, ...blocks.map((b) => gap(b, x, z)))
      const score = clearance - (j + 4) * 0.2 - Math.abs(i) * 0.1
      if (score > best) {
        best = score
        finish = candidate
      }
    }
  return finish
}

export function huntCourse(seed: number, field?: Field) {
  const base = course(seed),
    custom = field?.use === 'hunt',
    view = field?.view ?? 'forest',
    season = field?.season ?? 'summer',
    radius = MathUtils.clamp(field?.radius ?? 32, 20, 80),
    bounds = custom
      ? { left: -radius, right: radius, top: -radius, bottom: radius }
      : { left: -25, right: 25, top: -64, bottom: 4 },
    spots = custom ? [new V(0, 0, radius - 3)] : base.spots,
    r = random(seed ^ 4771),
    tmp = new V()
  let trees = base.trees,
    blocks: Solid[] = []
  if (custom) {
    const inside = (n: number) => MathUtils.clamp(n, -radius, radius)
    for (const d of field.dots?.slice(0, 128) ?? []) blocks.push(solid(d.kind, { x: inside(d.x), z: inside(d.z) }))
    if (field.controls?.length) {
      for (const s of field.controls.slice(0, 20)) spots.push(new V(inside(s.x), 0, inside(s.z)))
      spots.push(finishPoint(radius, spots, blocks))
    } else {
      for (const s of base.spots.slice(1)) spots.push(new V((s.x * radius) / 32, 0, radius - 3 + (s.z * (radius - 3)) / 30))
    }
    blocks = blocks.filter((b) => spots.every((s) => gap(b, s.x, s.z) > 1.05))
    blocks = ensureRoute(radius, spots, blocks)
    trees = []
    const spacing = Math.max(view === 'forest' ? 4.1 : view === 'lake' ? 4.9 : 6.5, radius / 13)
    for (let i = -radius - 7; i < radius + 8; i += spacing)
      for (let j = -radius - 7; j < radius + 8; j += spacing) {
        trees.push(new V(i + r() * spacing * 0.52, 0, j + r() * spacing * 0.52))
      }
  }
  const paths = spots.slice(1).map((s, i) => new Line3(spots[i], s)),
    offPath = (v: V, min: number) => paths.every((l) => l.closestPointToPoint(v, true, tmp).distanceTo(v) > min)
  // Prefer sites visible from a leg; keep authored obstacles and approach lanes clear.
  const landmarks = custom ? (['hut', 'tower'] as const) : (['hut', 'rock', 'tower'] as const)
  for (const [j, kind] of landmarks.entries()) {
    const at = custom ? (kind === 'hut' ? spots[0] : spots[spots.length - 1]) : spots[j + 1]
    for (let i = 0; i < 50; i++) {
      const v = new V()
      if (custom) v.set(at.x + (i % 2 ? 1 : -1) * (6 + r() * 8), 0, at.z + (kind === 'hut' ? -1 : 1) * (5 + r() * 10))
      else {
        const angle = r() * 2 * Math.PI,
          offset = 5 + r() * 4
        v.set(at.x + Math.cos(angle) * offset, 0, at.z + Math.sin(angle) * offset)
      }
      if (v.x < bounds.left + 3 || v.x > bounds.right - 3 || v.z < bounds.top + 3 || v.z > bounds.bottom - 3) continue
      if (offPath(v, 4) && blocks.every((b) => gap(b, v.x, v.z) > 4)) {
        blocks.push(solid(kind, v))
        break
      }
    }
  }
  trees = trees.filter(
    (t) =>
      !(view === 'lake' && t.z < bounds.top - 1) &&
      Math.hypot(Math.abs(t.x) - 2.95, t.z - spots[0].z + 2) > 2.35 &&
      (!custom || offPath(t, 2.1)) &&
      blocks.every((b) => gap(b, t.x, t.z) > 2.1),
  )
  const solids = blocks.concat(trees.map((t) => solid('tree', t))),
    distance = paths.reduce((sum, l) => sum + l.distance(), 0),
    limit = custom ? Math.max(75, Math.ceil(distance / 3 + spots.length * 3 + 15)) : 75
  return { spots, trees, blocks, solids, bounds, limit, view, season }
}
export type HuntCourse = ReturnType<typeof huntCourse>

// Integrate small substeps to prevent sprinting through a fence at 10 fps.
export function moveRunner(c: HuntCourse, p: V, dx: number, dz: number) {
  if (!dx && !dz) return
  const { left, right, top, bottom } = c.bounds,
    steps = Math.ceil(Math.hypot(dx, dz) / 0.18)
  for (let i = 0; i < steps; i++) {
    const x = p.x,
      z = p.z
    p.x = MathUtils.clamp(x + dx / steps, left, right)
    p.z = MathUtils.clamp(z + dz / steps, top, bottom)
    for (const b of c.solids) {
      if (Math.abs(p.z - b.z) > b.radius + runner || Math.abs(p.x - b.x) > b.half + b.radius + runner) continue
      const vx = p.x - MathUtils.clamp(p.x, b.x - b.half, b.x + b.half),
        vz = p.z - b.z,
        d = Math.hypot(vx, vz)
      if (d >= runner + b.radius) continue
      if (!d) {
        p.set(x, 0, z)
        break
      }
      p.x = MathUtils.clamp(p.x + vx * ((runner + b.radius) / d - 1), left, right)
      p.z = MathUtils.clamp(p.z + vz * ((runner + b.radius) / d - 1), top, bottom)
      if (gap(b, p.x, p.z) < runner - 1e-6) {
        p.set(x, 0, z)
        break
      }
    }
  }
}