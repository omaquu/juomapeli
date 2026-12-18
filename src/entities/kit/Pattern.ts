import * as T from 'three'
import type { Look } from '../../core/Types'
import { bell, measures, shape } from './Shape'
export { bell }

const { smoothstep: ramp } = T.MathUtils
export type Pin = {
  chart?: T.Vector3
  course?: number
  fold?: number
  flare?: number
  pos: T.Vector3
  normal: T.Vector3
  joints: number[]
  weights: number[]
}
export type Pattern = ReturnType<typeof draft>
type Draft = { source: Pattern; standard?: Pattern; last?: { key: string; pattern: Pattern } }
const patterns = new WeakMap<T.BufferGeometry, Draft>()

// Clones share a geometry but not necessarily a build. Bound the editor cache
// to the neutral athlete and the last edited shape, excluding colours and kit.
export function patternFor(mesh: T.SkinnedMesh, female: boolean, look?: Look) {
  let cache = patterns.get(mesh.geometry)
  if (!cache || cache.source.female !== female) {
    cache = { source: draft(mesh, female) }
    patterns.set(mesh.geometry, cache)
  }
  const size = measures(look)
  const values = Object.values(size)
  if (!values.some(Boolean)) return (cache.standard ??= shape(cache.source, size))
  const key = values.join('/')
  if (cache.last?.key === key) return cache.last.pattern
  let source = cache.source
  // Thin tape can lie between two rows of the source FBX. Subdivide only
  // on the selected pattern, and weld midpoints before clipping.
  if(size.trousers===12||size.upperCut===12||size.trousers===9&&female){
    const pins=source.pins.slice()
    let indices=source.faces
    for(let i=0;i<2;i++) indices=subdivide(pins,indices,pins.map(({pos:p})=>
      (size.trousers===12||size.trousers===9) && p.y>.812 && p.y<.965 && Math.abs(p.x)<.066 ||
      size.trousers===12 && p.y>.665 && p.y<1.057 && (i===0||p.y<.793||p.z>.01 && Math.abs(p.x)<.17) ||
      size.upperCut===12 && p.y>1.335 && p.y<1.54 && Math.abs(p.x)<.14 && i===0))
    source={...source,pins,faces:indices}
  }
  const pattern = shape(source, size)
  cache.last = { key, pattern }
  return pattern
}

// Keep the source profile, including its lumbar curve. Apply broad offsets, not
// replacement ellipses: preserve the armholes, shoulder slopes and limb pivots.
function fit(p: T.Vector3) {
  const { x, y, z } = p,
    ax = Math.abs(x)
  if (ax > 0.24 || y < 0.58 || y > 1.44) return
  const hip = bell(y - 0.935, 0.168)
  const waist = bell(y - 1.17, 0.082)
  p.x += x * (0.07 * hip + 0.081 * waist + 0.04 * bell(y - 0.715, 0.114))
  p.z += hip * z * 0.062
  const front = ramp(z, 0.02, 0.108)
  p.z -= front * (0.016 * bell(y - 1.128, 0.126) + 0.008 * bell(y - 1.212, 0.065))
  const support = bell(y - 1.303, 0.087) * (1 - ramp(ax, 0.071, 0.138)) * front
  p.z += (0.022 + 0.017 * bell(x, 0.037)) * support
  p.x += x * support * 0.056
}

export function between(a: Pin, b: Pin, t: number): Pin {
  const map = new Map<number, number>()
  for (const p of [a, b]) {
    for (let k = 0; k < 4; k++) {
      const j = p.joints[k]
      if (p.weights[k]) map.set(j, (map.get(j) ?? 0) + p.weights[k] * (p === a ? 1 - t : t))
    }
  }
  const sorted = [...map].sort((a, b) => b[1] - a[1]).slice(0, 4)
  while (sorted.length < 4) sorted.push([0, 0])
  const sum = sorted.reduce((s, p) => s + p[1], 0)
  return {
    chart: a.chart || b.chart ? (a.chart??a.pos).clone().lerp(b.chart??b.pos,t) : undefined,
    pos: a.pos.clone().lerp(b.pos, t),
    course: a.course === undefined && b.course === undefined ? undefined : T.MathUtils.lerp(a.course ?? a.pos.y, b.course ?? b.pos.y, t),
    fold: T.MathUtils.lerp(a.fold ?? 0,b.fold ?? 0,t),
    normal: a.normal.clone().lerp(b.normal, t).normalize(),
    joints: sorted.map((p) => p[0]),
    weights: sorted.map((p) => p[1] / sum),
  }
}

function subdivide(pins: Pin[], faces: number[], dense: boolean[]) {
  const refined: number[] = [],
    split = new Map<number, number>()
  const count = pins.length
  function midpoint(a: number, b: number) {
    const key = Math.min(a, b) * count + Math.max(a, b)
    let id = split.get(key)
    if (id === undefined) {
      id = pins.length
      split.set(key, id)
      pins.push(between(pins[a], pins[b], 0.5))
    }
    return id
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i],
      b = faces[i + 1],
      c = faces[i + 2]
    // Split only edges with both endpoints in the garment zone. A face-only
    // cutoff creates T-junctions which open when the wrist bends.
    const d = dense[a] && dense[b] ? midpoint(a, b) : -1
    const e = dense[b] && dense[c] ? midpoint(b, c) : -1
    const f = dense[c] && dense[a] ? midpoint(c, a) : -1
    if (d >= 0 && e >= 0) refined.push(a, d, f, d, b, e, e, c, f, d, e, f)
    else if (d >= 0) refined.push(a, d, c, d, b, c)
    else if (e >= 0) refined.push(b, e, a, e, c, a)
    else if (f >= 0) refined.push(c, f, b, f, a, b)
    else refined.push(a, b, c)
  }
  return refined
}

// The GLB root translation is already in its inverse binds; the scene's
// extra 92 mm is a pose correction, not part of the metre-space pattern.
function draft(mesh: T.SkinnedMesh, female: boolean) {
  const world = mesh.matrixWorld.clone()
  if (!female) world.elements[14] -= 0.092
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes
  const pins: Pin[] = [],
    faces: number[] = []
  const weld = new Map<string, number>(),
    v = new T.Vector3()
  function read(i: number) {
    v.fromBufferAttribute(position, i).applyMatrix4(world)
    const key = `${Math.round(v.x * 1e6)},${Math.round(v.y * 1e6)},${Math.round(v.z * 1e6)}`
    const known = weld.get(key)
    if (known !== undefined) return known
    const index = pins.length
    weld.set(key, index)
    if (female) fit(v)
    pins.push({
      pos: v.clone(),
      normal: new T.Vector3(),
      joints: [0, 1, 2, 3].map((k) => skinIndex.getComponent(i, k)),
      weights: [0, 1, 2, 3].map((k) => skinWeight.getComponent(i, k)),
    })
    return index
  }
  const ab = new T.Vector3(),
    ac = new T.Vector3(),
    idx = mesh.geometry.index
  for (let i = 0; i < (idx?.count ?? position.count); i += 3) {
    const a = read(idx?.getX(i) ?? i),
      b = read(idx?.getX(i + 1) ?? i + 1),
      c = read(idx?.getX(i + 2) ?? i + 2)
    const A = pins[a],
      B = pins[b],
      C = pins[c]
    const y = (A.pos.y + B.pos.y + C.pos.y) / 3
    if (y >= (female ? 1.54 : 1.591) || y <= (female ? 0.063 : 0.05) || a === b || b === c || a === c) continue
    faces.push(a, b, c)
    ab.subVectors(B.pos, A.pos).cross(ac.subVectors(C.pos, A.pos))
    A.normal.add(ab)
    B.normal.add(ab)
    C.normal.add(ab)
  }
  for (const p of pins) p.normal.normalize()
  // One shared mid-edge pin per cloth span. This keeps bent elbow/knee
  // interpolation consistent between liner and outer pieces on the sparse FBX.
  let refined = subdivide(pins, faces, pins.map(({pos}) => Math.abs(pos.x)<.578 && pos.y<1.465))
  // A tighter sampling of the folded panel is shared by the body and every cut.
  // Keep the vertex order independent of the sliders for live swaps and replays.
  if (female) refined = subdivide(pins, refined, pins.map(({pos}) =>
    Math.abs(pos.x)<.131 && pos.z>.052 && pos.y>1.237 && pos.y<1.324))
  // Resolve the T-pose and diagonal A-pose axes from the actual inverse binds.
  // Cached axes must never capture live bones (the skeleton belongs to a clone).
  const frame = world.clone().multiply(mesh.bindMatrix.clone().invert())
  function pivot(name: string) {
    const i = mesh.skeleton.bones.findIndex((b) => b.name === name)
    return new T.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert()).applyMatrix4(frame)
  }
  const arms = ['L', 'R'].map((side) => {
    const suffix = female ? side : '_' + side.toLowerCase()
    const shoulder = pivot((female ? 'upper_arm' : 'upperarm') + suffix)
    const elbow = pivot((female ? 'forearm' : 'lowerarm') + suffix)
    const wrist = pivot('hand' + suffix)
    return [new T.Line3(shoulder, elbow), new T.Line3(elbow, wrist)]
  })
  // Store indices only: the source is shared across cloned skeletons.
  const bust = female ? ['tits_L', 'tits_R'].map(name => mesh.skeleton.bones.findIndex(b => b.name === name)) : []
  const spine = mesh.skeleton.bones.findIndex(b => b.name === 'spine003')
  return { pins, faces: refined, local: world.invert(), female, arms, bust, spine }
}

// Positive inside. Measure the male sleeve along his diagonal A-pose, not
// horizontally: a vertical plane makes an oblique cuff across the elbow.
export function sleeve(p: T.Vector3, female: boolean) {
  const ax = Math.abs(p.x)
  if (female) return p.y > 1.32 ? Math.max(0, ax - 0.138) : 0
  if (ax < 0.193 || (p.y < 1.19 && ax < 0.31)) return 0
  return Math.max(0, (ax - 0.191) * 0.802 + (1.445 - p.y) * 0.597)
}
export function boundary(p: T.Vector3, female: boolean, part: string, cut: number) {
  const arm = sleeve(p, female),
    x = Math.abs(p.x),
    y = p.y
  if (part === 'skin') return 1
  if (part === 'socks') {
    const knee = female ? 0.504 : 0.448
    return (cut === 10 ? .435 : cut === 0 || cut === 9 ? 0.226 : [3,7,8].includes(cut) ? knee : 0.75) - y
  }
  if (part === 'lower') {
    if (arm > 0.04) return -0.1
    const end = [0.689, 0.135, 0.173, 0.715, 0.178][cut]
    return Math.min(1.087 - y, y - end + (cut === 0 ? 0.016 * bell(x - 0.18, 0.047) : 0))
  }
  const cuff = [0.15, 0.452, 0.428, 0.079, 0.095][cut]
  const bottom = [1.045, 1.008, 1.031, 1.061, 1.057][cut]
  const h = y + (female ? 0.062 : 0)
  const neck = [1.475, 1.526, 1.503, 1.463, 1.477][cut]
  const opening = Math.max(x - 0.081,neck - h + Math.min(0.044, 0.54 * x) + 0.035 * (1 - ramp(p.z, 0, 0.06)))
  return Math.min(cuff - arm, opening, y - bottom)
}