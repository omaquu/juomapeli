import * as T from 'three'
import { tone } from '../../core/Sound'
import { art, ball, box, cyl, dark, glow, gold, group, hoop, lit, metal, mint, print, red, sign, tau, text } from './props'
import { reels } from './reels'
import type { Arena } from '../Contracts'

function wheel(p: T.Group, random: () => number, taps: Set<string>) {
  const brass = metal(gold),
    step = tau / 12
  box(p, '#1c3447', 1.97, 2.25, 0.43, 0, 1.14, -0.27, 0.1)
  box(p, brass, 2.12, 0.12, 0.87, 0, 0.26, -0.12, 0.05)
  box(p, dark, 1.87, 0.24, 0.84, 0, 0.12, -0.07, 0.028)
  const wheel = group(p, 0, 1.36, 0.108)
  cyl(wheel, metal('#89203a'), 0.846, 0.26, 0, 0, 0).rotation.x = Math.PI / 2
  hoop(wheel, brass, 0.824, 0.042, 0, 0, 0.139)
  const multiplier = (i: number) => [1, 2, 2, 1, 3, 2, 2, 3, 1, 2, 2, 1][i]
  const color = (i: number) => (i % 2 ? 'Musta' : 'Punainen')
  const image = art(1024, 1024, (c) => {
    c.translate(512, 512)
    for (let i = 0; i < 12; i++) {
      c.beginPath()
      c.moveTo(0, 0)
      c.arc(0, 0, 512, (-Math.PI - step) / 2, (-Math.PI + step) / 2)
      c.closePath()
      c.fillStyle = i % 2 ? '#0c1020' : '#ed2844'
      c.fill()
      c.strokeStyle = '#ffcb73'
      c.lineWidth = 7
      c.stroke()
      text(c, '×' + multiplier(i), 0, -378, 83, '#fff6d8')
      text(c, '♦', 0, -232, 56, gold)
      c.rotate(step)
    }
  })
  const face = print(wheel, image, 1.64, 1.64, 0, 0, 0.134, true)
  face.material.alphaTest = 0.5
  for (let i = 0; i < 12; i++)
    ball(wheel, brass, 0.023, 0.82 * Math.sin((i + 0.5) * step), 0.82 * Math.cos((i + 0.5) * step), 0.183)
  cyl(wheel, brass, 0.169, 0.145, 0, 0, 0.17).rotation.x = Math.PI / 2
  ball(wheel, metal('#f95546'), 0.113, 0, 0, 0.214)
  const pointer = group(p, 0, 2.2, 0.389)
  cyl(pointer, lit(mint), 0.099, 0.19, 0, -0.076, 0, 0, 4)
  ball(pointer, brass, 0.059, 0, 0.016, 0)
  const buttons = [-1, 1].map((s, i) => {
    const b = group(p, s * 0.445, 0.401, 0.198)
    box(b, brass, 0.841, 0.235, 0.17, 0, 0, 0, 0.048)
    sign(b, i ? 'MUSTA  →' : '←  PUNAINEN', 0.789, 0.189, 0, 0, 0.092, '#fff8dd', i ? '#090c1a' : red)
    return b
  })
  let choice = 0,
    time = 0,
    start = 0,
    end = 0,
    index = 0
  return {
    start() {
      time = 0
      start = wheel.rotation.z
      index = Math.floor(random() * 12)
      end = (Math.ceil(start / tau) + 3) * tau + step * index
    },
    update(dt: number, active: boolean) {
      if (!active) {
        if (taps.has('ArrowLeft') || taps.has('KeyA')) choice = 0
        if (taps.has('ArrowRight') || taps.has('KeyD')) choice = 1
      }
      buttons.forEach((b, i) => {
        b.position.z = i === choice ? 0.325 : 0.16
        b.scale.setScalar(i === choice ? 1 : 0.87)
      })
      if (!active) return
      time = Math.min(1, time + dt / 3.15)
      const prev = Math.round(wheel.rotation.z / step)
      wheel.rotation.z = end - (end - start) * (1 - time) ** 3
      if (Math.round(wheel.rotation.z / step) !== prev) {
        tone(860, 0.045, 0, 0.024)
        pointer.rotation.z = 0.36
      }
      pointer.rotation.z *= Math.exp(-dt * 21)
      if (time === 1) {
        const win = index % 2 === choice,
          tokens = win ? multiplier(index) : 0
        return {
          points: tokens * 100,
          tokens,
          line: `${color(index)} ×${multiplier(index)} · ${win ? 'Osuma!' : 'Ei osumaa'}`,
        }
      }
    },
    prompt: () => `Valinta: ${color(choice).toLowerCase()}`,
  }
}

export function arcade(a: Arena, root: T.Group) {
  const slot = a.activity === 'slots',
    machine = group(root)
  let seed = a.seed | 0
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const game = slot ? reels(machine, random) : wheel(machine, random, a.taps)
  const title = slot ? 'HEDELMÄPELI' : 'KALJARULETTI'
  box(machine, metal('#c32647'), 2.17, 0.423, 0.72, 0, 2.4, -0.052, 0.085)
  sign(machine, '★  ' + title + '  ★', 1.96, 0.28, 0, 2.406, 0.319, '#ffec92', '#71203a')
  const bulbs = Array.from({ length: 15 }, (_, i) => ball(machine, lit(gold), 0.028, (i - 7) * 0.135, 2.586, 0.301))
  const aura = glow(machine, gold, 1.2, 0, 2.58, 0.35)
  aura.scale.y = 0.21
  const display = art(896, 96, () => {})
  print(machine, display, 1.62, 0.174, 0, slot ? 2.075 : 0.115, slot ? 0.24 : 0.358)
  let last = ''
  function show(msg: string) {
    if (last === msg) return
    last = msg
    const c = display.image.getContext('2d')!
    c.fillStyle = '#11162a'
    c.fillRect(0, 0, 896, 96)
    text(c, msg, 448, 52, 61, mint, 856)
    display.needsUpdate = true
  }
  let rounds = 0,
    score = 0,
    tokens = 0,
    delay = 0,
    time = 0,
    active = false,
    result = '',
    finished = false
  a.hint(
    slot
      ? 'Välilyönti: pyöräytä ja pysäytä kelat yksi kerrallaan. Tavoittele kolmea samaa.'
      : '← / → valitse väri · Välilyönti pyöräyttää · Osuma: kerroin × 100 p',
  )
  return (dt: number) => {
    if (finished) return
    time += dt
    bulbs.forEach((b, i) =>
      (b.material as T.MeshBasicMaterial).color.set((i + Math.floor(time * (active ? 12 : 5))) % 3 ? '#ffbf3e' : '#fffee0'),
    )
    const tap = a.taps.has('Space') || a.taps.has('Enter')
    if (delay > 0) {
      delay -= dt
      if (delay <= 0 && rounds === 3) {
        finished = true
        a.finish(score, `${score} p · ${result} · Pelimerkit: ${tokens}`, tokens)
      }
      return
    }
    const payout = game.update(dt, active, tap)
    if (!active && tap) {
      tone(342)
      game.start()
      active = true
    }
    if (payout) {
      active = false
      rounds++
      score += payout.points
      tokens += payout.tokens
      result = payout.line
      delay = 1.6
      tone(payout.tokens ? 660 : 180, 0.32)
      if (payout.tokens) {
        tone(880, 0.3, 0.1)
        tone(1320, 0.31, 0.2)
      }
      show(`+${payout.points} P     /     MERKIT +${payout.tokens}`)
      a.status(result, `+${payout.points} p · Yhteensä ${score} p · Merkit: ${tokens}`, rounds / 3)
      return
    }
    const prompt = slot && !active ? 'Pyöräytä' : game.prompt()
    show(prompt.toUpperCase())
    a.status(`${title}  ${rounds + 1}/3`, `${prompt} · ${score} p · Merkit: ${tokens}`, rounds / 3)
  }
}
