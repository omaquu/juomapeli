import * as T from 'three'
import { cel } from '../../core/ShaderLibrary'
import {
  art,
  at,
  ball,
  box,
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
  red,
  sign,
  tau,
} from './props'
import type { Arena } from '../Contracts'

function grain(n: number) {
  const map = art(1024, 64, (c) => {
    const shade = c.createLinearGradient(0, 0, 0, 64)
    shade.addColorStop(0, '#908583')
    shade.addColorStop(0.13, '#fff')
    shade.addColorStop(0.94, '#ece2d8')
    shade.addColorStop(1, '#a59890')
    c.fillStyle = shade
    c.fillRect(0, 0, 1024, 64)
    const k = 70 + ((n * 251) % 920),
      y0 = 20 + ((n * 13) % 24)
    for (let i = 0; i < 32; i++) {
      c.beginPath()
      c.lineWidth = i % 5 === 0 ? 1.8 : 0.65
      c.strokeStyle = i % 3 ? '#5c160e2a' : '#ffffff77'
      for (let x = 0; x <= 1024; x += 4) {
        const y =
          2 * i +
          1.6 * Math.sin(0.024 * x + n + i * 0.17) +
          (2 * i > y0 ? 10 : -10) * Math.exp(-((x - k) ** 2 / 1700 + (2 * i - y0) ** 2 / 240))
        c.lineTo(x, y)
      }
      c.stroke()
    }
    c.fillStyle = '#65352760'
    c.beginPath()
    c.ellipse(k, y0, 14, 4, 0, 0, tau)
    c.fill()
  })
  return map
}
function windowLake(p: T.Group, x: number, y: number) {
  const g = group(p, x, y, -1.45)
  const lake = art(1024, 640, (c) => {
    const sky = c.createLinearGradient(0, 0, 0, 640)
    ;['#385797', '#fa9698', '#ffd28b', '#6692a4', '#17396a'].forEach((v, i) =>
      sky.addColorStop([0, 0.36, 0.57, 0.59, 1][i], v),
    )
    c.fillStyle = sky
    c.fillRect(0, 0, 1024, 640)
    c.fillStyle = '#fff9bf'
    c.beginPath()
    c.arc(700, 300, 53, 0, tau)
    c.fill()
    for (let i = 0; i < 85; i++) {
      c.fillStyle = i % 2 ? '#ffffff52' : '#ffb29357'
      c.fillRect((i * 149) % 1024, (i * 59) % 285, 12 + i * 2, 2 + (i % 4))
      c.fillRect(700 + Math.sin(i * 9) * i - 22, 394 + i * 3, 48, 3)
    }
    for (let k = 0; k < 3; k++) {
      c.fillStyle = ['#a56074', '#634f77', '#233452'][k]
      for (let i = 0; i < 180; i++) {
        const x = i * 6,
          b = 373 + k * 14,
          h =
            (6 + Math.sin(x * 0.012 + k) * 13 + 20 + 12 * Math.sin(i * 52)) *
            (0.4 + (3 * Math.abs(x - 700)) / 700) *
            (1 - k * 0.12)
        c.beginPath()
        c.moveTo(x - 15, b)
        c.lineTo(x, b - h)
        c.lineTo(x + 15, b)
        c.fill()
      }
    }
    for (const x of [70, 130, 916, 982])
      for (let i = 0; i < 9; i++) {
        const h = 65 + Math.cos(x) * 55 + 37 * i,
          w = 20 + i * 9
        c.fillStyle = '#102039'
        c.beginPath()
        c.moveTo(x - w, h + 112)
        c.lineTo(x, h)
        c.lineTo(x + w, h + 112)
        c.fill()
      }
  })
  print(g, lake, 2.1, 1.31, 0, 0, 0)
  for (const s of [-1, 0, 1]) {
    box(g, '#492433', s ? 0.085 : 0.038, 1.43, 0.09, s * 1.065, 0, 0.03, 0.008)
    box(g, '#4e2531', 2.24, s ? 0.09 : 0.035, 0.1, 0, s ? s * 0.675 : 0.235, 0.04, 0.008)
  }
  box(g, '#cd8554', 2.4, 0.09, 0.26, 0, -0.725, 0.055, 0.012)
}
function prizes(root: T.Group, x: number) {
  const g = group(root, x, 1.02, -1.29)
  box(g, '#311625', 1.45, 1.68, 0.17, 0, 0.5, -0.13)
  for (const s of [-1, 1]) box(g, '#58302d', 0.08, 1.7, 0.34, s * 0.75, 0.5, 0)
  for (let i = 0; i < 3; i++) box(g, '#925033', 1.6, 0.074, 0.39, 0, i * 0.8 - 0.31, 0, 0.012)
  box(g, lit('#ff9a54'), 1.42, 0.022, 0.03, 0, 1.23, 0.14)
  for (let i = 0; i < 3; i++) {
    const cup = group(g, (i - 1) * 0.46, 0.53, 0),
      m = metal(['#c28d68', gold, '#afe0ff'][i])
    cup.scale.setScalar(i === 1 ? 1 : 0.73)
    box(cup, dark, 0.31, 0.095, 0.24, 0, 0.05, 0, 0.012)
    box(cup, m, 0.22, 0.059, 0.02, 0, 0.05, 0.12)
    cyl(cup, m, 0.041, 0.19, 0, 0.19, 0, 0.082)
    cyl(cup, m, 0.165, 0.29, 0, 0.39, 0, 0.062)
    for (const s of [-1, 1]) hoop(cup, m, 0.083, 0.012, 0.123 * s, 0.419, 0)
    cyl(cup, m, 0.18, 0.022, 0, 0.535, 0)
  }
  for (let i = 0; i < 7; i++) {
    const b = group(g, i * 0.2 - 0.6, -0.27, 0),
      m = ['#206350', '#76304a', '#652a2b'][i % 3]
    cyl(b, m, 0.069, 0.31, 0, 0.155, 0)
    cyl(b, m, 0.033, 0.08, 0, 0.35, 0, 0.069)
    cyl(b, m, 0.033, 0.12, 0, 0.45, 0)
    cyl(b, gold, 0.037, 0.03, 0, 0.51, 0)
    cyl(b, i % 2 ? red : '#f8d18b', 0.07, 0.15, 0, 0.17, 0)
  }
  sign(g, 'MÖKKISARJA', 1.48, 0.21, 0, 1.47, 0, mint)
}
export function cabin(a: Arena, root: T.Group) {
  const sauna = a.activity === 'sauna',
    duel = a.activity === 'duel'
  a.scene.background = new T.Color('#291a24')
  const key = at(root, new T.DirectionalLight('#ffebd4', 2.05), -3, 5, 4)
  key.target.position.set(0, 1, 0)
  root.add(key.target)
  root.add(new T.HemisphereLight('#d4ecff', '#ff997c', 1.32))
  at(root, new T.PointLight(sauna ? '#ffa543' : '#ff4774', sauna ? 3 : 4, 4), 2, 2.1, 0.2)
  at(root, new T.PointLight('#67e6ff', 3.2, 4), -1.6, 1.9, -0.6)
  const boards = Array.from({ length: 7 }, (_, i) =>
    cel((sauna ? ['#c36e40', '#b36238', '#d8824b'] : ['#673141', '#743841', '#572d39'])[i % 3], { map: grain(i) }),
  )
  for (let i = 0; i < 18; i++) box(root, boards[i % 7], 8, 0.211, 0.12, 0, i * 0.214 + 0.104, -1.6, 0.012)
  for (let i = 0; i < 28; i++) box(root, boards[i % 7], 8, 0.11, 0.217, 0, -0.058, i * 0.22 - 1.44, 0.008)
  for (const s of [-1, 1]) {
    box(root, '#462133', 0.18, 4, 6, s * 3.4, 1.85, 1.3)
    box(root, '#603334', 0.18, 4, 0.21, s * 2.99, 1.85, -1.4)
  }
  box(root, '#3b1a26', 8, 0.17, 0.22, 0, 2.86, -1.4)
  windowLake(root, duel ? 0 : -1.67, 1.72)
  if (sauna) return
  prizes(root, duel ? 2.08 : 1.9)
  if (duel) prizes(root, -2.08)
  const curve = []
  for (let i = 0; i <= 22; i++) {
    const x = (i - 11) * 0.29,
      y = 2.61 - 0.23 * Math.cos(x * 2.38)
    curve.push(new T.Vector3(x, y, -1.03))
    cyl(root, dark, 0.028, 0.088, x, y - 0.044, -1.03)
    const color = [mint, '#ffd397', '#fa658b', '#ffeda3'][i % 4]
    ball(root, lit(color), 0.052, x, y - 0.122, -1.03)
    glow(root, color, 0.38, x, y - 0.122, -0.99)
  }
  mesh(root, new T.TubeGeometry(new T.CatmullRomCurve3(curve), 66, 0.01, 6), dark, 0, 0, 0)
}
