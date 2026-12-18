import * as T from 'three'
import { Art, cream, flags, gold, group, ink, pine, red, ring, sign, teal } from './art'
import { clamp, Play, random } from './play'
import { toast } from './sip'

export function maze(q: Play) {
  const { root, art: a, p, target } = q,
    r = random(q.a.seed),
    lane = [0, -2.4, 1.8, 2.4, -1.8, -2.4, 1.8, 0]
  if (r() > 0.5) lane.forEach((v, i) => (lane[i] = -v))
  const end = -47
  q.light(0xffc780, 0xffd5a4, 55, 0xffdea6)
  // Summer dance pier. Rope rails, bunting, staggered board joints and brass nails.
  a.box(0x298d9e, 0, -0.55, -22, 140, 0.18, 140)
  for (let i = 0; i < 580; i++)
    a.box(i % 2 ? 0x82d0c4 : 0xffe6a9, (r() - 0.5) * 68, -0.45, 7 - r() * 90, 0.2 + r() * 2, 0.01, 0.04 + r() * 0.08)
  for (const s of [-1, 1]) {
    a.box(0x558052, 21 * s, 0.05, -24, 8, 0.95, 86)
    for (let i = 0; i < 58; i++) pine(a, s * (17 + r() * 6), 10 - r() * 86, 0.75 + r())
    for (let i = 0; i < 21; i++) {
      const z = 4 - i * 3
      a.part('post', ink, s * 4.85, 0.02, z, 0.12, 1.35, 0.12)
      a.part('post', cream, s * 4.85, 0.65, z, 0.125, 0.11, 0.125)
      a.box(cream, s * 4.85, 0.44, z - 1.5, 0.04, 0.055, 3)
    }
  }
  for (let i = 0; i < 125; i++) {
    const z = 4 - i * 0.5,
      x = (r() - 0.5) * 5
    for (const s of [-1, 1]) {
      const w = 4.8 - x * s
      a.box([0xd99966, 0xe9b47a, 0xd78e58, 0xdfa068][Math.floor(r() * 4)], x + (s * w) / 2, -0.12, z, w - 0.025, 0.24, 0.485)
      a.part('post', ink, s * 4.29, 0.005, z, 0.028, 0.012, 0.028)
      a.box(i % 4 < 2 ? cream : red, s * 4.53, 0.012, z, 0.23, 0.02, 0.49)
    }
  }
  for (let z = -5; z >= -45; z -= 12) flags(a, z, 4.87, 4.1)
  for (const s of [-1, 1]) a.box(teal, s * 4, 1.75, end, 0.2, 3.5, 0.2)
  sign(root, 'MAALI', 0, 3.37, end, 8.2, 1.05, red)
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 2; j++) a.box((i + j) % 2 ? ink : cream, (i - 11.5) * 0.39, 0.012, end + j * 0.39, 0.39, 0.02, 0.39)
  const bottles: { m: T.Mesh; x: number; z: number; fall: number; side: number }[] = []
  const tokens: T.Group[] = [],
    coin = new Art()
  const add = (x: number, z: number) => {
    const m = a.bottle(root, x, 0.02, z, 1.28)
    bottles.push({ m, x, z, fall: 0, side: 1 })
    a.blob(x, z, 0.29, 0.26)
  }
  for (let i = 0; i < lane.length; i++) {
    const z = -4 - 5.65 * i,
      x = lane[i]
    for (let j = -7; j <= 7; j++) if (Math.abs(j * 0.6 - x) > 1.21) add(j * 0.6, z)
    // Short spurs make the in-between turns readable from above.
    if (i > 0 && i < 7) for (let k = 1; k < 5; k++) add(x - Math.sign(x) * 1.8, z - k * 0.6)
    const g = group(root, x, 0, z)
    tokens.push(g)
    ring(g, 0.81, 0xffea65)
    coin.part('post', gold, 0, 0.8, 0, 0.36, 0.1, 0.36, 0, 0, Math.PI / 2)
    coin.part('post', 0xffef6f, 0, 0.8, 0.052, 0.29, 0.015, 0.29, 0, 0, Math.PI / 2)
    coin.box(0xc6670b, 0, 0.8, 0.066, 0.12, 0.33, 0.016)
    coin.flush(g)
  }
  const intro = toast(q)
  const start = 1.65
  let vx = 0,
    vz = 0,
    broken = 0,
    tokensWon = 0,
    row = 0,
    flash = 0
  q.a.hint('WASD / nuolet · Shift tasapainottaa · kerää kultamerkit, väistä pullot')
  return (dt: number) => {
    const t = q.time - start
    if (t < 0) {
      q.yaw = 0.57
      q.pose(dt, 0, 0)
      intro(t)
      q.a.status('Alkuhörppy · 0,0 %', 'Hahmo hörppää – valmiina lähtöön!', 1 + t / start)
      q.camera(dt, 1.15, 3.7, 0, 1.13)
      return
    }
    intro(t)
    const sway = Math.sin(t * 2.83) + 0.44 * Math.sin(t * 5.2),
      speed = q.slow ? 2.45 : 5.25
    const k = 1 - Math.exp(-dt * (q.slow ? 13 : 7))
    vx += (q.dx * speed + sway * (q.slow ? 0.27 : 1.75) * Math.hypot(q.dx, q.dz) - vx) * k
    vz += (q.dz * speed - vz) * k
    p.x = clamp(p.x + vx * dt, -4.24, 4.24)
    p.z = clamp(p.z + vz * dt, end - 1, 2)
    q.roll = 0.145 * sway * (q.slow ? 0.4 : 1)
    q.pose(dt, vx, vz)
    for (const b of bottles) {
      if (!b.fall && Math.hypot(b.x - p.x, b.z - p.z) < 0.47) {
        broken++
        b.fall = 0.01
        b.side = b.x < p.x ? 1 : -1
        flash = t + 0.68
        vx *= 0.54
        vz *= 0.48
      }
      if (b.fall > 0 && b.fall < 1) {
        b.fall = Math.min(1, b.fall + dt * 3.4)
        b.m.rotation.z = b.side * b.fall * 1.53
        b.m.rotation.y = -b.side * 0.68
        b.m.position.y = 0.02 + 0.21 * Math.sin(b.fall * 1.6)
      }
    }
    tokens.forEach((g, i) => {
      g.rotation.y = t * 2
      g.children.slice(1).forEach((o) => (o.position.y = Math.sin(t * 4 + i) * 0.12))
      if (g.visible && g.position.distanceTo(p) < 1.17) {
        tokensWon++
        g.visible = false
      }
    })
    while (row < tokens.length && p.z < tokens[row].position.z - 0.65) row++
    target.position.copy(tokens[row]?.position ?? new T.Vector3(0, 0, end))
    q.camera(dt, Math.min(7.5, 1.15 + 6 * t), Math.min(6.7, 3.7 + 3 * t), Math.min(3.2, t * 3), 0.4, 0.64)
    q.a.status(
      t < flash ? 'Kops!  +2 s' : `Maaliin ${Math.max(0, Math.ceil(p.z - end))} m`,
      `${t.toFixed(1)} s · kaatui ${broken} · hörppymerkit ${tokensWon}/${tokens.length}`,
      clamp(p.z / end, 0, 1),
    )
    if (p.z <= end || t >= 65) {
      const total = t + broken * 2
      q.end(
        p.z <= end ? Math.max(120, 1300 - total * 16 + tokensWon * 38) : Math.max(0, -p.z * 2),
        `${p.z <= end ? total.toFixed(1) + ' s' : 'Aika loppui'} · ${broken} kaatunutta (+${broken * 2} s) · ${tokensWon} merkkiä`,
        broken,
      )
    }
  }
}