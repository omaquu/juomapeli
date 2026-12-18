import * as T from 'three'
import {
  art,
  at,
  ball,
  box,
  can,
  cyl,
  dark,
  glow,
  gold,
  group,
  hoop,
  lit,
  mesh,
  metal,
  mint,
  print,
  sign,
  tau,
  text,
} from './props'

export function saunaSet(root: T.Group) {
  const iron = metal('#323044'),
    wood = '#e19959'
  for (const s of [-1, 1]) {
    const light = group(root, 2.52 * s, 1.83, -1.23)
    box(light, lit('#ffe393'), 0.3, 0.57, 0.25, 0, 0, 0)
    for (let i = 0; i < 6; i++) box(light, wood, 0.37, 0.056, 0.34, 0, 0.285 - i * 0.115, 0, 0.009)
    glow(light, '#ff9943', 1.22, 0, 0, 0.18)
  }
  for (let i = 0; i < 3; i++) {
    const y = 0.86 - i * 0.29,
      z = -1.24 + i * 0.5
    for (let j = 0; j < 3; j++) box(root, j % 2 ? '#c2794b' : wood, 3.54, 0.085, 0.157, -1.22, y, z + 0.17 * j, 0.01)
    box(root, '#8e4834', 3.53, 0.155, 0.05, -1.22, y - 0.112, z + 0.38)
    for (const x of [-2.84, -1.34, 0.4]) box(root, '#a85c34', 0.12, y, 0.12, x, y * 0.5, z + 0.311)
  }
  // Fir whisk with split birch handle.
  const bundle = group(root, -2.07, 0.924, -0.79)
  bundle.rotation.z = 0.29
  for (let i = 0; i < 17; i++) {
    const b = group(bundle)
    b.rotation.z = 0.6 * Math.sin(i * 37)
    b.rotation.x = 0.3 * Math.cos(i * 13)
    cyl(b, wood, 0.007, 0.59, 0, 0.294, 0)
    ball(b, ['#7ba447', '#54813b', '#314d32'][i % 3], 0.099, 0, 0.51 + i * 0.009, 0).scale.set(0.64, 2.21, 0.44)
  }
  cyl(bundle, '#d7c292', 0.059, 0.095, 0, 0.091, 0)
  const stove = group(root, 1.22, 0, 0.04)
  box(stove, iron, 1.14, 0.083, 1.06, 0, 0.045, 0, 0.032)
  cyl(stove, iron, 0.112, 3.3, 0.21, 2.1, -0.289)
  for (let i = 0; i < 4; i++) cyl(stove, metal('#74616a'), 0.125, 0.046, 0.21, 1.36 + i * 0.51, -0.289)
  box(stove, iron, 0.926, 1.037, 0.793, 0, 0.604, 0, 0.05)
  for (const y of [0.15, 0.88, 1.104]) box(stove, metal('#988587'), 0.97, 0.057, 0.83, 0, y, 0, 0.014)
  box(stove, dark, 0.72, 0.575, 0.09, 0, 0.539, 0.409, 0.047)
  box(stove, lit('#ea3f1e'), 0.56, 0.357, 0.01, 0, 0.543, 0.461)
  const flames = Array.from({ length: 10 }, (_, i) =>
    ball(stove, lit(i % 2 ? '#ff9b28' : '#ffe386'), 0.062, (i - 4.5) * 0.05, 0.439, 0.47),
  )
  for (let i = -3; i <= 3; i++) box(stove, iron, 0.023, 0.383, 0.03, i * 0.075, 0.544, 0.532)
  const fire = at(stove, new T.PointLight('#ff4c11', 1.5, 2), 0, 0.46, 0.74)
  glow(stove, '#ff5816', 1.36, 0, 0.556, 0.539).material.opacity = 0.57
  sign(stove, 'K I U A S', 0.578, 0.111, 0, 1, 0.41, '#ffe7b0')
  for (let i = 0; i < 31; i++) {
    const a = 2.4 * i,
      r = 0.356 * Math.sqrt(i / 31)
    const rock = mesh(
      stove,
      new T.DodecahedronGeometry(0.118),
      ['#3a3541', '#55454d', '#75605e'][i % 3],
      r * Math.cos(a),
      1.26 - r * 0.375,
      r * Math.sin(a),
    )
    rock.rotation.set(i, 0, i * 3)
    rock.scale.set(1, 0.83, 1.1)
  }
  const mist = art(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 63)
    g.addColorStop(0, 'white')
    g.addColorStop(0.64, '#ffffff8a')
    g.addColorStop(1, '#ffffff00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const vapor = Array.from({ length: 21 }, () => print(stove, mist, 1, 1, 0, 0, 0.18, true))
  const tub = group(root, 0.24, 0.637, -0.421)
  cyl(tub, wood, 0.215, 0.34, 0, 0.17, 0, 0.185, 16)
  cyl(tub, lit('#50bfca'), 0.196, 0.012, 0, 0.341, 0)
  for (const y of [0.06, 0.29]) cyl(tub, iron, 0.19 + y * 0.098, 0.029, 0, y, 0)
  const ladle = group(root)
  cyl(ladle, wood, 0.103, 0.08, 0, 0, 0, 0.084)
  cyl(ladle, lit('#84ebee'), 0.091, 0.007, 0, 0.041, 0)
  box(ladle, wood, 0.44, 0.037, 0.04, -0.257, 0.11, 0, 0.009).rotation.z = -0.29
  const drops = Array.from({ length: 15 }, () => ball(root, lit('#7ef8ff'), 0.024, 0, 0, 0))
  const gauge = group(root, 0.322, 1.917, -1.35)
  cyl(gauge, wood, 0.36, 0.15, 0, 0, 0).rotation.x = Math.PI / 2
  const dial = art(384, 384, (c) => {
    c.fillStyle = '#ffedbb'
    c.beginPath()
    c.arc(192, 192, 192, 0, tau)
    c.fill()
    text(c, 'LÖYLY', 192, 279, 45, dark)
    for (let i = 0; i <= 24; i++) {
      c.save()
      c.translate(192, 192)
      c.rotate(-2 + i / 6)
      c.fillStyle = i > 17 ? '#d94428' : dark
      c.fillRect(-4, -168, 8, i % 3 ? 20 : 34)
      c.restore()
    }
  })
  print(gauge, dial, 0.63, 0.63, 0, 0, 0.081, true)
  const needle = group(gauge, 0, 0, 0.087)
  box(needle, '#be1730', 0.017, 0.252, 0.02, 0, 0.125, 0)
  ball(gauge, dark, 0.034, 0, 0, 0.105)
  box(root, '#9b462e', 1.533, 0.72, 0.39, -0.684, 0.408, 0.628, 0.047)
  box(root, wood, 1.69, 0.105, 0.48, -0.684, 0.796, 0.628, 0.021)
  const cans = Array.from({ length: 6 }, (_, i) => {
    const drink = can(root, -1.325 + 0.254 * i, 1, 0.628, '#e67225')
    drink.g.scale.setScalar(1.48)
    return drink
  })
  return (time: number, heat: number, throwAge: number, cooling: number[], index: number) => {
    needle.rotation.z = 2 - heat * 0.04
    fire.intensity = 1.38 + Math.sin(time * 22) * 0.16
    flames.forEach((f, i) => {
      f.scale.y = 1.67 + 0.55 * Math.sin(time * 11 + i)
    })
    const lift = Math.sin(Math.PI * Math.min(1, throwAge / 0.97))
    ladle.position.set(0.204 + 0.573 * lift, 1.012 + 0.692 * lift, -0.421 + 0.493 * lift)
    ladle.rotation.z = -0.86 * lift
    drops.forEach((o, i) => {
      const t = (throwAge - 0.319 - i * 0.012) * 3.2
      o.visible = t >= 0 && t < 1
      if (o.visible)
        o.position.set(0.785 + t * 0.43, 1.62 + 0.14 * Math.sin(t * Math.PI) - 0.354 * t * t, 0.093 * Math.cos(i))
    })
    vapor.forEach((o, i) => {
      const t = (time * 0.54 + i * 0.311) % 1,
        burst = Math.max(0, 1 - Math.abs(throwAge - 1.09) / 0.65)
      o.position.x = 0.234 * Math.sin(i * 39) + Math.sin(time * 2 + i) * 0.16 * t
      o.position.y = 1.29 + t * (1.39 + burst)
      o.scale.setScalar(0.31 + 0.6 * t + burst * 0.51)
      o.material.opacity = (0.26 + burst * 0.32) * Math.sin(t * Math.PI)
    })
    cans.forEach(({ body, g }, i) => {
      body.color.set([gold, '#0095df', mint][cooling[i]])
      g.position.y = 1 + (i === index ? 0.059 + 0.025 * Math.sin(time * 7) : 0)
    })
  }
}
