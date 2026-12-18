import * as T from 'three'
import { tone } from '../../core/Sound'
import { art, ball, box, cyl, dark, gold, group, lit, metal, mint, print, red, sign, tau, text } from './props'

// Draw originals on a single continuous strip, with a pay line through the front face.
const names = ['Kirsikka', 'Sitruuna', 'Mustikka', 'Appelsiini', 'Vesimeloni', 'Tähti']
const n = names.length,
  pitch = tau / n
function ribbon() {
  return art(256, 256 * n, (c) => {
    c.fillStyle = '#ffefd2'
    c.fillRect(0, 0, 256, n * 256)
    function oval(x: number, y: number, a: number, b: number, color: string, rot = 0, line = 7) {
      c.fillStyle = color
      c.beginPath()
      c.ellipse(x, y, a, b, rot, 0, tau)
      c.fill()
      if (line) {
        c.lineWidth = line
        c.stroke()
      }
    }
    function leaf() {
      oval(159, -69, 43, 19, '#32c77f', 0.36)
    }
    const white = '#fff7da'
    c.strokeStyle = dark
    c.lineCap = 'round'
    for (let i = 0; i < n; i++) {
      c.save()
      c.translate(0, 128 + 256 * i)
      c.scale(1, -1)
      c.fillStyle = '#e7c49c'
      c.fillRect(0, -128, 256, 5)
      if (!i) {
        c.beginPath()
        c.moveTo(71, 32)
        c.quadraticCurveTo(120, -18, 136, -87)
        c.lineTo(180, 12)
        c.lineWidth = 12
        c.stroke()
        leaf()
        for (const [x, y] of [
          [78, 42],
          [176, 26],
        ]) {
          oval(x, y, 47, 50, '#c4164b')
          oval(x - 3, y - 9, 41, 37, red, 0, 0)
          oval(x - 13, y - 22, 15, 9, white, -0.6, 0)
        }
      } else if (i === 1 || i === 3) {
        oval(128, 12, i === 1 ? 101 : 86, i === 1 ? 66 : 85, i === 1 ? '#ffcd17' : '#ff7514', -0.47)
        leaf()
        oval(87, -9, 24, 10, white, -0.75, 0)
        oval(71, 15, 6, 6, white, 0, 0)
      } else if (i === 2) {
        leaf()
        for (const [x, y] of [
          [81, -22],
          [167, 0],
          [105, 51],
        ]) {
          oval(x, y, 52, 52, '#4653b7')
          text(c, '★', x + 9, y - 7, 50, dark)
          oval(x - 25, y - 17, 14, 7, white, -0.84, 0)
        }
      } else if (i === 4) {
        c.translate(123, -17)
        c.rotate(-0.43)
        for (const [r, m] of [
          [105, '#11b27c'],
          [88, white],
          [76, red],
        ] as const) {
          c.fillStyle = m
          c.beginPath()
          c.arc(0, 0, r, 0, Math.PI)
          c.closePath()
          c.fill()
          if (r === 105) c.stroke()
        }
        for (let j = -1; j < 2; j++) oval(j * 37, 42 - 16 * j * j, 5, 10, dark, j * 0.8, 0)
      } else {
        c.beginPath()
        for (let j = 0; j < 10; j++) {
          const r = j % 2 ? 54 : 111
          c.lineTo(128 + Math.sin((j * tau) / 10) * r, -Math.cos((j * tau) / 10) * r)
        }
        c.closePath()
        c.fillStyle = '#ffc516'
        c.fill()
        c.stroke()
        text(c, '7', 128, 9, 86, red)
      }
      c.restore()
    }
    const light = c.createLinearGradient(0, 0, 256, 0)
    light.addColorStop(0, '#74292881')
    light.addColorStop(0.14, '#74292800')
    light.addColorStop(0.85, '#74292800')
    light.addColorStop(1, '#74292881')
    c.fillStyle = light
    c.fillRect(0, 0, 256, n * 256)
  })
}
function drum(p: T.Group, x: number, map: T.CanvasTexture) {
  const geo = new T.CylinderGeometry(0.42, 0.42, 0.446, 96, 1, true)
  geo.rotateZ(-Math.PI / 2)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 + uv.getX(i) - 0.5 / n)
  map.wrapT = T.RepeatWrapping
  const body = new T.Mesh(geo, new T.MeshBasicMaterial({ map, toneMapped: false }))
  body.position.set(x, 1.35, 0.034)
  p.add(body)
  return { body, position: 0, velocity: 0, brake: 0, start: 0, end: 0 }
}
export function reels(p: T.Group, random: () => number) {
  const map = ribbon(),
    brass = metal(gold),
    casing = metal('#165560')
  box(p, casing, 2.13, 2.43, 0.67, 0, 1.215, -0.27, 0.13)
  box(p, brass, 2.01, 1.31, 0.15, 0, 1.34, 0.101, 0.065)
  box(p, dark, 1.92, 1.21, 0.23, 0, 1.34, 0.15, 0.06)
  for (const s of [-1, 1]) {
    box(p, metal(red), 0.16, 2.32, 0.93, s * 0.995, 1.22, -0.064, 0.075)
    box(p, lit(mint), 0.022, 1.94, 0.04, s * 0.992, 1.29, 0.403, 0.01)
    box(p, casing, 1.78, 0.185, 0.27, 0, 1.35 + s * 0.405, 0.331, 0.042)
    box(p, brass, 1.8, 0.042, 0.034, 0, 1.35 + s * 0.319, 0.459, 0.013)
    box(p, brass, 0.036, 0.65, 0.1, s * 0.241, 1.35, 0.41, 0.018)
    cyl(p, lit('#ff3d38'), 0.084, 0.15, s * 0.792, 1.35, 0.39, 0, 3).rotation.z = (s * Math.PI) / 2
  }
  box(p, casing, 2.15, 0.42, 1.22, 0, 0.61, -0.028, 0.06)
  box(p, brass, 2.09, 0.04, 1.24, 0, 0.49, -0.02, 0.016)
  sign(p, 'PARI  × 1     •     KOLME  × 2     •     777  × 3', 1.72, 0.152, 0, 0.599, 0.59, '#ffe9a6')
  const lights = [lit(red), lit(red), lit(red)]
  const buttons = [-0.48, 0, 0.48].map((x,i) => {
    cyl(p, dark, 0.124, 0.046, x, 0.831, 0.463)
    return cyl(p, lights[i], 0.095, 0.055, x, 0.862, 0.463)
  })
  const stick = group(p, 1.138, 1.032, 0.17)
  stick.rotation.x = 0.24
  ball(stick, brass, 0.135, 0, 0, 0)
  cyl(stick, brass, 0.038, 0.61, 0, 0.32, 0)
  ball(stick, metal(red), 0.119, 0, 0.65, 0)
  const drums = [-0.48, 0, 0.48].map((x, i) => {
    const d = drum(p, x, map)
    d.position = i
    return d
  })
  let time = 0,
    count = 0
  function stop() {
    const d = drums[count++]
    d.start = d.position
    d.end = Math.ceil(d.start + 0.82)
    d.brake = 1
    tone(196 + count * 110, 0.11)
    lights[count - 1].color.set(mint)
  }
  return {
    start() {
      count = time = 0
      drums.forEach((d, i) => {
        d.velocity = 4.2 + random() * 1.7
        lights[i].color.set(red)
      })
    },
    update(dt: number, active: boolean, tap: boolean) {
      if (active) {
        time += dt
        stick.rotation.x = 0.24 + 1.12 * Math.sin(Math.PI * Math.min(1, time * 2.35))
        if (count < 3 && (tap || time > 3.1 + count * 0.71)) stop()
      }
      drums.forEach((d, i) => {
        if (active) {
          if (d.brake > 0) {
            d.brake = Math.max(0, d.brake - dt / 0.42)
            d.position = d.end - (d.end - d.start) * d.brake ** 2
            if (!d.brake) tone(680 + i * 170, 0.12)
          } else if (i >= count) d.position += dt * d.velocity
        }
        d.body.rotation.x = d.position * pitch
        buttons[i].position.y = i < count ? 0.831 : 0.862
      })
      if (active && count === 3 && drums.every((d) => !d.brake)) {
        const vals = drums.map((d) => d.end % n),
          distinct = new Set(vals).size
        const tokens = distinct === 1 ? (vals[0] === 5 ? 3 : 2) : distinct === 2 ? 1 : 0
        return { points: [0, 100, 300, 500][tokens], tokens, line: vals.map((v) => names[v]).join(' · ') }
      }
    },
    prompt: () => (count < 3 ? `Pysäytä kela ${count + 1}/3` : 'Kelat pysähtyvät'),
  }
}
