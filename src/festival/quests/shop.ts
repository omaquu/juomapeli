import * as T from 'three'
import { Art, cream, flags, flat, gold, group, ink, pine, put, red, ring, shadow, sign, teal } from './art'
import { Play, random } from './play'

export const shelves = [-6, -2, 2, 6]
export function market(q: Play) {
  const { art: a, root, target } = q,
    r = random(q.a.seed)
  target.position.set(4, 0, -13)
  const colors = [0xda4235, 0xfba814, 0x099379, 0x44a5e8, 0xffd170, 0x8c4a99]
  a.box(0x7d969e, 0, -0.17, -6, 20, 0.25, 22)
  for (let x = -10; x < 10; x++)
    for (let z = -16; z < 5; z++) a.box((x + z) % 2 ? 0xe5e7d2 : 0xbed8d5, x + 0.5, -0.03, z + 0.5, 0.98, 0.06, 0.98)
  for (const s of [-1, 1]) {
    a.box(0xfaf0ce, s * 10, 1.8, -6, 0.3, 3.6, 21)
    a.box(teal, s * 9.79, 2.74, -6, 0.18, 0.84, 21)
    a.box(teal, s * 7.55, 1.6, -16, 5.1, 3.2, 0.23)
    sign(root, s < 0 ? 'SÄMPYLÄT' : 'MALLAS', s * 7.55, 2.3, -15.86, 4.7, 0.98, red)
  }
  for (const x of shelves) {
    a.box(ink, x, 0.81, -7, 1.12, 1.62, 7.8)
    for (let tier = 0; tier < 4; tier++) {
      const y = 0.18 + 0.49 * tier
      a.box(cream, x, y, -7, 1.75, 0.09, 8.14)
      a.box(tier % 2 ? teal : red, x, y, -2.9, 1.76, 0.09, 0.07)
      for (const s of [-1, 1])
        for (let i = 0; i < 25; i++) {
          const u = x + s * 0.674,
            z = -10.8 + i * 0.315,
            c = colors[(tier + Math.floor(i / 5) + x + 6) % colors.length]
          if (tier === 3 && i >= 5 && i <= 19) a.part('bottle', 0xffffff, u, y + 0.05, z, 0.46, 0.54, 0.46)
          else {
            a.box(c, u, y + 0.23, z, 0.34, 0.36, 0.28)
            a.box(cream, u, y + 0.28, z, 0.35, 0.085, 0.29)
          }
        }
    }
    sign(root, ['LEIPÄ', 'MEHU', 'SIPSIT', 'KARKIT'][(x + 6) / 4], x, 0.99, -2.85, 1.65, 0.53, teal)
    a.blob(x + 0.1, -6.8, 1.33, 4.55)
  }
  a.flush(root)
  const arch = group(target, -4, 0, -2.95)
  for (let i = 0; i < 26; i++) {
    const x = (r() - 0.5) * 18
    a.box(i % 2 ? gold : red, x, 2.85, 0.15, 0.44, 0.14, 0.12)
  }
  a.flush(arch)
  sign(arch, 'KYLÄKAUPPA', 0, 3.28, 0, 9.9, 1.12, teal)
  ring(target, 1.12)
  sign(target, '6-PACK', 0, 1.96, 0, 2.12, 0.61, red)
  const crate = group(target, 0, 0.58, 0),
    pack = new Art()
  pack.box(gold, 0, 0, 0, 0.72, 0.28, 0.44)
  pack.box(red, 0, 0, 0, 0.73, 0.11, 0.45)
  pack.flush(crate)
  const beers = []
  for (let i = 0; i < 6; i++) beers.push(a.bottle(crate, ((i % 3) - 1) * 0.21, 0.045, i < 3 ? -0.1 : 0.1, 0.49))
  crate.scale.setScalar(1.6)
  return { crate, beers }
}
export function street(q: Play) {
  const { art: a, root } = q
  a.box(0x637382, 0, -0.19, -70, 11, 0.36, 108)
  for (let i = 0; i < 35; i++) a.box(cream, 0, 0.005, -17 - 3 * i, 0.1, 0.02, 1.55)
  for (const s of [-1, 1]) {
    a.box(0x8fbd60, s * 17, -0.2, -70, 24, 0.34, 110)
    a.box(0xc8bcaf, s * 6, -0.1, -70, 2, 0.33, 108)
    for (let j = 0; j < 12; j++) {
      const x = s * 12,
        z = -21 - j * 8.4
      pine(a, s * 7.5, z + 3.46, 1.28)
      a.box([0xb43734, 0xffba57, 0x35848b][j % 3], x, 1.8, z, 6, 3.6, 6)
      a.part('cone', ink, x, 4.5, z, 4.94, 2.2, 4.94, 0, Math.PI / 4)
      for (const dz of [-1.6, 1.6]) {
        a.box(cream, x - s * 3, 2, z + dz, 0.18, 1.57, 1.47)
        a.box(0x44708f, x - s * 3.1, 2, z + dz, 0.1, 1.32, 1.23)
      }
    }
  }
  flags(a, -86, 5, 4)
  sign(root, 'TURVA', 0, 3.21, -86, 5.25, 0.84, teal)
  return [0, 2.2, -1.7, 0, -2.4, 2.1, 0].map((x, i) => {
    const z = -25 - i * 9,
      g = group(root, x, 0, z),
      obj = new Art()
    for (const s of [-1, 1]) obj.box(ink, s * 0.91, 0.38, 0, 0.13, 0.76, 0.35)
    obj.box(cream, 0, 0.69, 0, 2.62, 0.49, 0.21)
    for (let k = -3; k <= 3; k++) obj.box(red, k * 0.38, 0.69, 0.113, 0.18, 0.49, 0.02, -0.26)
    obj.blob(0, 0, 1.48, 0.34)
    obj.flush(g)
    return g
  })
}
export function cast(root: T.Group) {
  const a = new Art(),
    seller = group(root),
    car = group(root)
  a.part('orb', teal, 0, 0.78, 0, 0.48, 0.59, 0.39)
  a.box(cream, 0, 0.75, 0.32, 0.6, 0.74, 0.1)
  a.part('orb', 0xffae79, 0, 1.57, 0, 0.51, 0.51, 0.5)
  a.part('post', red, 0, 1.98, 0, 0.53, 0.27, 0.53)
  a.part('orb', red, 0, 1.9, 0.38, 0.53, 0.063, 0.38)
  for (const s of [-1, 1]) {
    a.part('orb', ink, s * 0.155, 1.65, 0.47, 0.055, 0.086, 0.055)
    a.part('orb', ink, s * 0.14, 1.455, 0.46, 0.18, 0.084, 0.085, s * -0.2)
    a.part('orb', ink, s * 0.24, 0.15, 0, 0.19, 0.16, 0.32)
    a.part('orb', 0xffae79, s * 0.46, 0.75, 0, 0.16, 0.17, 0.16)
  }
  a.flush(seller)
  shadow(seller, 0, 0, 0.66, 0.48)
  const sight = put(seller, new T.CircleGeometry(5, 32, Math.PI / 2 - 0.6, 1.2), flat(0xff8a15, 0.35), 0, 0.028, 0)
  sight.rotation.x = Math.PI / 2
  sight.material.side = T.DoubleSide
  a.box(0x1467da, 0, 0.49, 0, 1.59, 0.48, 1.98)
  a.box(cream, 0, 0.74, 0, 1.65, 0.23, 2.05)
  a.box(0x29466c, 0, 1.04, 0.15, 1.36, 0.51, 1.2)
  a.box(cream, 0, 1.31, 0.15, 1.49, 0.1, 1.33)
  for (const s of [-1, 1]) {
    for (const dz of [-0.67, 0.67]) a.part('post', ink, s * 0.76, 0.32, dz, 0.31, 0.21, 0.31, Math.PI / 2)
    a.part('orb', gold, s * 0.53, 0.73, -1.01, 0.18, 0.15, 0.07)
  }
  a.flush(car)
  sign(car, 'POLIISI', 0, 0.54, 1.015, 1.24, 0.3, 0x0755b5)
  shadow(car, 0, 0, 1.2, 1.5)
  sign(car, 'POLIISI', 0, 1.37, 0.51, 1.38, 0.49, 0x0755b5).rotation.x = -Math.PI / 2
  const lamps = [-1, 1].map((s) => put(car, new T.BoxGeometry(0.52, 0.21, 0.22), flat(s > 0 ? red : 0x35bbff), s * 0.32, 1.48, 0))
  car.visible = false
  return { car, seller, sight, lamps }
}
