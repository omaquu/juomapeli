import * as T from 'three'
import type { Arena } from '../Contracts'
import { tone, clink } from '../../core/Sound'
import { art, box, dark, gold, mint, print, sign, text } from './props'
import { saunaSet } from './sauna'
import { player } from './player'

function rail(a: Arena, root: T.Group) {
  const map = art(1024, 152, () => {}),
    c = map.image.getContext('2d')!
  map.generateMipmaps = false
  map.minFilter = T.LinearFilter
  const strip = print(root, map, 1, 1, 0, 0, 0, true)
  strip.material.depthTest = false
  strip.renderOrder = 999
  return (
    notes: number[],
    next: number,
    clock: number,
    accent: (i: number) => boolean,
    caption: string,
    feedback: string,
  ) => {
    const cam = a.camera,
      h = 2 * Math.tan((cam.fov * Math.PI) / 360),
      w = Math.min(1.05, h * cam.aspect * 0.9, h * 1.14)
    strip.scale.set(w, (w * 152) / 1024, 1)
    strip.position
      .set(0, -h * 0.244, -1)
      .applyQuaternion(cam.quaternion)
      .add(cam.position)
    strip.quaternion.copy(cam.quaternion)
    c.clearRect(0, 0, 1024, 152)
    c.beginPath()
    c.roundRect(0, 0, 1024, 152, 28)
    c.fillStyle = '#10132bf1'
    c.fill()
    text(c, caption, 315, 30, 34, '#ffffff', 578)
    text(c, feedback, 815, 30, 35, gold, 374)
    c.fillStyle = '#6d7189'
    c.fillRect(22, 99, 980, 5)
    c.fillStyle = '#54ffcc4a'
    c.fillRect(170, 55, 120, 91)
    c.strokeStyle = mint
    c.lineWidth = 5
    c.strokeRect(170, 55, 120, 91)
    c.fillStyle = mint
    c.fillRect(228, 54, 4, 91)
    c.save()
    c.beginPath()
    c.rect(15, 53, 994, 96)
    c.clip()
    for (let i = next; i < notes.length; i++) {
      const x = 230 + (notes[i] - clock) * 318
      if (x > 1070) break
      c.beginPath()
      c.roundRect(x - 48, 65, 96, 72, accent(i) ? 33 : 12)
      c.fillStyle = accent(i) ? gold : '#83dbff'
      c.fill()
      text(c, accent(i) ? 'E' : '⎵', x, accent(i) ? 104 : 92, accent(i) ? 54 : 66, dark, 80)
    }
    c.restore()
    map.needsUpdate = true
  }
}
export function rhythm(a: Arena, root: T.Group, dispose: (() => void)[]) {
  const sauna = a.activity === 'sauna',
    draw = rail(a, root),
    steam = sauna ? saunaSet(root) : null
  const me = sauna
    ? player(root, a.look, -0.94, 0.294, -0.127, 0.28, 1, dispose)
    : player(root, a.look, -0.486, 0, 0, 0.32, 1, dispose)
  const ai = sauna
    ? null
    : player(
        root,
        {
          ...a.look,
          body: a.look.body === 'male' ? 'female' : 'male',
          outfit: 2,
          bottom: 2,
          hair: 1,
          hat: 0,
          decor: 0,
          hairColor: '#d98438',
          color: '#006adc',
        },
        0.486,
        0,
        0,
        -0.32,
        -1,
        dispose,
      )
  if (!sauna) {
    box(root, '#8e4835', 4.4, 0.849, 0.881, 0, 0.464, 0.665, 0.033)
    for (let i = 0; i < 6; i++) box(root, i % 2 ? '#b66a40' : '#cd8050', 4.4, 0.055, 0.15, 0, 0.92, 0.289 + i * 0.153, 0.009)
    for (const s of [-1, 1]) {
      sign(root, s < 0 ? 'SINÄ' : 'SISU', 0.273, 0.084, s * 0.838, 1.085, 0.658, s < 0 ? mint : gold)
      box(root, dark, 0.651, 0.058, 0.031, s * 0.668, 1.005, 0.65)
    }
  }
  const bars = sauna ? [] : [-1, 1].map((s) => box(root, s < 0 ? mint : gold, 0.628, 0.036, 0.035, s * 0.668, 1.005, 0.654))
  const accent = (i: number) => (i + 1) % (sauna ? 3 : 4) === 0
  const notes = Array.from({ length: 18 }, (_, i) => 1.2 + i * (sauna ? 0.7 : 0.6))
  const cooling = Array<number>(6).fill(0)
  let time = 0,
    clock = 0,
    hit = -5,
    throwAt = -5,
    rivalHit = -5,
    next = 0,
    rival = 0,
    heat = 47,
    score = 0,
    units = 0,
    bot = 0
  let message = 'Aloita: välilyönti',
    played = false,
    end = -1,
    summary = '',
    finished = false,
    beat = 0
  const goal = 14
  a.hint(
    sauna
      ? 'Välilyönti: jäähdytä · E: löyly · Osu vihreään ruutuun. Vain pelihahmo juo.'
      : 'Välilyönti: perusisku · E: tuplaisku · Osu vihreään ruutuun ennen Sisua. Vain pelihahmot juovat.',
  )
  function judge(i: number, ok: boolean) {
    const quality = 1 - Math.abs(notes[i] - clock) / 0.19,
      strong = accent(i),
      amount = strong ? 2 : 1
    if (!ok) {
      message = 'Ohi'
      tone(134, 0.11)
      heat += sauna ? 4 : 0
      return
    }
    const points = Math.round((60 + 40 * quality) * amount)
    message = (quality > 0.59 ? 'Nappiin! ' : 'Osuma! ') + '+' + points
    score += points
    units += amount
    if (sauna && strong) {
      throwAt = time
      heat += 15
      tone(320, 0.28)
      tone(490, 0.19, 0.075)
    } else {
      hit = time
      clink(quality)
      tone(strong ? 880 : 575, 0.11)
      if (sauna) {
        cooling[Math.floor(i / 3)]++
        heat = Math.max(15, heat - 13)
      }
    }
  }
  return (dt: number) => {
    if (finished) return
    time += dt
    const space = a.taps.has('Space'),
      e = a.taps.has('KeyE')
    if (!played && space) {
      played = true
      message = 'Valmiina!'
      tone(392)
    } else if (played && end < 0) {
      clock += dt
      if (sauna) heat += dt * 5
      if (beat < notes.length && clock >= notes[beat]) tone(accent(beat++) ? 490 : 226, 0.085, 0, 0.027)
      while (next < notes.length && clock > notes[next] + 0.19) judge(next++, false)
      if ((space || e) && next < notes.length) {
        if (clock >= notes[next] - 0.19) {
          judge(next, space !== e && e === accent(next))
          next++
        } else {
          message = score ? 'Aikaisin −20 p' : 'Liian aikaisin'
          score = Math.max(0, score - 20)
          tone(125, 0.068)
        }
      }
      if (!sauna && rival < notes.length && clock >= notes[rival] + 0.09) {
        if (rival % 5 !== 2) {
          bot = Math.min(goal, bot + (accent(rival) ? 2 : 1))
          rivalHit = time
        }
        rival++
      }
      if (sauna && heat >= 100) {
        heat = 100
        end = time
        summary = 'Kiuas ylikuumeni'
      } else if (sauna && next === notes.length) {
        end = time
        summary = 'Löylyt valmiit'
      } else if (!sauna && (units >= goal || bot >= goal)) {
        end = time
        const win = units >= goal
        if (win) score += Math.round(100 * (14 - clock))
        summary = `${win ? 'Voitto' : 'Sisu voitti'} · ${clock.toFixed(2).replace('.', ',')} s · ${Math.min(goal, units)}–${bot}`
      }
    }
    const cold = cooling.filter((n) => n === 2).length
    if (end >= 0 && time - end > 1.17) {
      finished = true
      a.finish(score, `${score} p · ${summary}` + (sauna ? ` · ${cold}/6 kylmää tölkkiä` : ''))
      return
    }
    const lift = (since: number) => Math.sin(Math.PI * Math.min(1, since / 0.56)) ** 0.61
    me(dt, lift(time - hit))
    ai?.(dt, lift(time - rivalHit))
    steam?.(time, heat, time - throwAt, cooling, Math.floor(next / 3))
    bars.forEach((b, i) => {
      b.scale.x = Math.max(0.001, Math.min(1, (i ? bot : units) / goal))
      b.position.x = (i ? 1 : -1) * 0.668 - 0.314 * (1 - b.scale.x)
    })
    const detail = sauna
      ? `Kylmät ${cold}/6   •   Lämpö ${Math.round(heat)} %`
      : `Sinä ${Math.min(units, goal)}/${goal}   •   Sisu ${bot}/${goal}`
    draw(notes, next, clock, accent, end >= 0 ? summary : detail, message)
    a.status(
      `${sauna ? 'Löylykisa' : 'Kaljaduelli'} · ${score} p`,
      played ? detail : 'Aloita painamalla välilyöntiä',
      sauna ? next / 18 : Math.min(1, units / goal),
    )
  }
}
