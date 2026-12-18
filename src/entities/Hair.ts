import * as T from 'three'
import { followTemples, seatLocks } from './portrait/ScalpFit'
import { ids, variations } from './portrait/Cuts'
import { style } from './portrait/Coiffure'
import { hairSpring } from './portrait/HairSpring'
import { hatFit } from './portrait/HatFit'
import { detachAdornment } from './portrait/HairAdornment'
import { silk } from './portrait/Silk'
import type { Look } from '../core/Types'
import { cut, skull } from './portrait/Pack'
export { preloadHair } from './portrait/Pack'

export { hairNames } from './portrait/Cuts'
const smooth = T.MathUtils.smoothstep

// A narrow root lining follows the actual temples and occiput. Clip triangles
// on the hairline, rather than dressing both skulls with the same sphere.
function lining(f: boolean) {
  const g = skull(f),
    p = g.attributes.position,
    idx = g.index!
  const verts: number[] = [],
    tri: number[] = [],
    a = new T.Vector3()
  const dist = (i: number) => {
    const x = (Math.abs(p.getX(i)) * 1000) / (f ? 1 : 0.75),
      z = (p.getZ(i) * 1000 + (f ? 28 : 23)) / (f ? 1 : 0.79)
    const angle = Math.atan2(x, z)
    const line = 61 - 53 * smooth(angle, 0.54, 1.25) - 83 * smooth(angle, 1.62, 2.38) + 4 * Math.sin(5 * angle)
    return p.getY(i) * 1000 - (f ? line : line * 0.87 - 10)
  }
  function corner(i: number) {
    return a
      .fromBufferAttribute(p, i)
      .addScaledVector(new T.Vector3().fromBufferAttribute(g.attributes.normal, i), 0.0025)
      .clone()
  }
  for (let i = 0; i < idx.count; i += 3) {
    const start = verts.length / 3
    for (let j = 0; j < 3; j++) {
      const u = idx.getX(i + j),
        v = idx.getX(i + ((j + 1) % 3)),
        s = dist(u),
        t = dist(v)
      if (s >= 0) verts.push(...corner(u).toArray())
      if (s >= 0 !== t >= 0)
        verts.push(
          ...corner(u)
            .lerp(corner(v), s / (s - t))
            .toArray(),
        )
    }
    for (let k = start + 2; k < verts.length / 3; k++) tri.push(start, k - 1, k)
  }
  g.dispose()
  const out = new T.BufferGeometry()
  out.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  out.setIndex(tri)
  out.computeVertexNormals()
  return out
}

export function hair(head: T.Group, l: Look, _renderer: T.WebGLRenderer) {
  const f = l.body === 'female',
    variant = variations[l.hair - ids.length],
    id = variant?.source ?? ids[l.hair] ?? ids[0],
    fit = l.hat ? hatFit(l.hat, f) : undefined
  const group = new T.Group()
  group.name = 'Hiukset'
  head.add(group)
  const root = new T.Mesh(lining(f), silk(l.hairColor, f))
  root.material.color.multiplyScalar(.9)
  root.name = 'Hiusjuuri'
  group.add(root)
  const g = cut(id)
  if (variant) style(g, variant.shape, id)
  // 58, 112 and 115 are translated copies in the OBJ. Keep their source
  // identities, but fit one mirrored part and one side-swept tail.
  if (id === 112) {
    g.scale(-1, 1, 1)
    const index = g.index!
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i)
      index.setX(i, index.getX(i + 1))
      index.setX(i + 1, a)
    }
  }
  const adornment = detachAdornment(g, id, f, !!fit)
  const p = g.attributes.position
  g.computeBoundingBox()
  const long = g.boundingBox!.min.y < -15
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const fringe = smooth(z, 4, 8) * (1 - smooth(Math.abs(x), 5.6, 8.5))
    const lift = smooth(z, 4, 10) * (1 - smooth(Math.abs(x), 6, 9))
    const h = y + Math.max(0, -y - (f ? 2.5 : 0.6)) * fringe * 0.97
    const length = smooth(-y, 10, 26)
    const ears = smooth(Math.abs(x), 7, 10) * (1 - smooth(Math.abs(z + 2), 1, 6)) * (1 - smooth(Math.abs(y + 5), 1, 6))
    const side = id === 115 ? length * 67 : 0
    const X = x * (f ? 9.72 : 7.45) * (1 + (long ? 0.136 : 0.1) * ears) + side
    const Y = (f ? 33 : 10) + h * (f ? 10.55 : 9.35) + Math.max(0, -y - 15) * 2.7 - (f ? 17 : 8) * lift * smooth(h, -3, 3)
    const depth = (f ? -23 : -21) + z * (f ? 11.05 : 8.95) - length * (f ? 36 : 62)
    // Feed the side lengths behind the shoulder line of each rig. Keep
    // depth variation between neighbouring locks instead of a flat clamp.
    const shoulder = smooth(-Y, 65, f ? 190 : 204) * (1 - smooth(Math.abs(X), f ? 165 : 224, f ? 225 : 294))
    const Z = depth - shoulder * 0.84 * Math.max(0, depth + (f ? 132 : 226))
    // +Z is forward. Fit the outer cut 1 mm farther back before tucking
    // and recording spring rest positions. The scalp lining stays on the skull.
    // The short centre tuft on the Surffitukka base sticks out below the
    // lining. Turn it into the nape, not the separate ponytail behind it.
    const tuck = f && id === 85 ? (1 - smooth(Math.abs(X), 15, 47)) *
      (1 - smooth(Math.abs(Z + 78), 13, 36)) * smooth(-Y, 60, 98) : 0
    p.setXYZ(i, X * 0.001, (Y + 13 * tuck) * 0.001, (Z - (f ? 1 : 0) + 15 * tuck) * 0.001)
  }
  seatLocks(g, f)
  const mat = silk(l.hairColor, f)
  const locks = new T.Mesh(g, mat)
  locks.name = `samor_1125_${String(id).padStart(2, '0')}`
  locks.castShadow = true
  group.add(locks)
  if (adornment) group.add(adornment)
  const textile = adornment?.geometry
  const shell = root.geometry, neutral = g
  function install(mesh: T.Mesh, source: T.BufferGeometry, next: Look) {
    const shape = source.clone()
    followTemples(shape, next)
    if (fit) fit.tuck(shape)
    else shape.computeVertexNormals()
    shape.computeBoundingBox()
    shape.computeBoundingSphere()
    if (f && mesh !== adornment) shape.setAttribute('silkRest', new T.Float32BufferAttribute(shape.attributes.position.array, 3))
    if (mesh.geometry !== source) mesh.geometry.dispose()
    mesh.geometry = shape
  }
  let width = NaN, length = NaN
  let spring: ReturnType<typeof hairSpring>
  function refit(next: Look) {
    if (width === (next.faceWidth ?? 0) && length === (next.faceLength ?? 0)) return
    width = next.faceWidth ?? 0
    length = next.faceLength ?? 0
    install(root, shell, next)
    install(locks, neutral, next)
    if (adornment && textile) install(adornment, textile, next)
    spring = hairSpring(head, locks.geometry, l)
  }
  refit(l)
  let placed = !fit
  return Object.assign((time: number, dt: number, v: number) => {
    if (!placed) {
      const gear = head.getObjectByName('Päähine')
      if (gear) {
        fit!.place(gear)
        placed = true
      }
    }
    spring(time, dt, v)
  }, { refit })
}