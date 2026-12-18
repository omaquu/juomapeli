import { MathUtils as M } from 'three'
import type { Arena } from '../Contracts'
import { initial } from '../../core/Types'
import { tone, clink } from '../../core/Sound'
import { Runner } from './athlete'
import { Stadium } from './stadium'
import { Meter, dec } from './meter'

export function sprint(a: Arena) {
  const field = new Stadium(a),
    meter = new Meter(a),
    player = new Runner(field.root, a.look)
  const bots = [
    new Runner(field.root, { ...initial, body: 'female', color: '#205cc5', hair: 1, hairColor: '#d08243' }),
    new Runner(field.root, { ...initial, color: '#ffb122', hair: 2, hairColor: '#25274a' }),
  ]
  const rivals = [0, 0],
    pace = [7.48, 6.21]
  let phase: 'ready' | 'run' | 'down' | 'up' | 'finish' | 'done' = 'ready'
  let x = 0,
    elapsed = 0,
    speed = 0,
    momentum = 0,
    gait = 0,
    next = 'A',
    beat = 0,
    period = 0.44,
    miss = 0,
    falls = 0,
    combo = 0
  let recovery = false,
    age = 0,
    feedback = '',
    fall = 0,
    perfect = 0,
    finishTime = 0,
    signal = false
  const windowSize = 0.146
  function crash(why: string) {
    phase = 'down'
    age = 0
    falls++
    combo = 0
    speed = momentum = 0
    feedback = why
    recovery = false
    tone(99, 0.32)
    clink(1)
  }
  function go() {
    phase = 'run'
    age = 0
    miss = 0
    momentum = 3.45
    next = 'D'
    period = 0.44
    beat = elapsed + period
    signal = false
    feedback = 'Matkaan!'
    tone(560, 0.12)
  }
  function step(left: boolean, right: boolean) {
    const delta = elapsed - beat
    if (left || right) {
      if ((left && right) || left !== (next === 'A')) return crash('Väärä jalka')
      if (Math.abs(delta) > windowSize) return crash(delta < 0 ? 'Liian aikaisin' : 'Myöhässä')
      const nice = Math.abs(delta) < 0.061
      if (nice) perfect++
      combo++
      miss = 0
      feedback = nice ? 'Nappiin!' : 'Hyvä!'
      momentum = Math.min(nice ? 10.3 : 9.35, momentum + (nice ? 1.42 : 1.02))
      tone(next === 'A' ? 348 : 435, 0.09, 0, 0.033)
      next = next === 'A' ? 'D' : 'A'
      period = 0.44 - 0.096 * M.smoothstep(x, 12, 86)
      beat += period
      signal = false
    } else if (delta > windowSize) {
      if (++miss >= 2) return crash('Tahti katosi')
      combo = 0
      momentum *= 0.46
      beat += period
      feedback = 'Uusi tahti'
      signal = false
    } else if (!signal && delta >= 0) {
      tone(724, 0.065, 0, 0.035)
      signal = true
    }
  }
  function update(dt: number) {
    if (phase === 'done') return
    const left = a.taps.has('KeyA'),
      right = a.taps.has('KeyD')
    age += dt
    if (phase === 'ready') {
      if (left || a.taps.has('Space')) go()
    } else if (phase === 'run') step(left, right)
    else if (phase === 'down') {
      fall = M.smoothstep(age, 0, 0.34)
      recovery ||= a.taps.has('KeyR')
      if (recovery && age >= 0.47) {
        phase = 'up'
        age = 0
        tone(288, 0.13)
      }
    } else if (phase === 'up') {
      fall = 1 - M.smoothstep(age, 0, 0.51)
      if (age > 0.51) {
        go()
        next = 'A'
        beat = elapsed + 0.54
      }
    } else if (phase === 'finish' && age > 1.1) {
      phase = 'done'
      a.finish(Math.round(1e6 / finishTime), `100 m · ${dec(finishTime)} s · Kaatumiset: ${falls} · Täsmäaskeleet: ${perfect}`)
      return
    }
    if (phase !== 'ready' && phase !== 'finish') elapsed += dt
    if (phase === 'run') {
      momentum = Math.max(0, momentum - 0.68 * dt)
      speed = M.damp(speed, momentum, 5, dt)
      x += speed * dt
      gait += dt * (4.1 + speed * 0.61)
      if (x >= 100) {
        finishTime = elapsed - (x - 100) / speed
        phase = 'finish'
        age = 0
        tone(660, 0.25)
        tone(880, 0.33, 0.2)
      }
    } else if (phase === 'finish') {
      speed *= Math.exp(-dt * 3)
      x += speed * dt
    }
    for (let i = 0; i < 2; i++) {
      const v = phase === 'ready' ? 0 : pace[i] * (1 - Math.exp(-elapsed * 1.35)) * (1 + 0.07 * Math.sin(elapsed * 1.75 + i))
      rivals[i] = Math.min(103, rivals[i] + v * dt)
      bots[i].draw(dt, rivals[i], rivals[i] >= 103 ? 0 : v, -1.34 * (i + 1), 0.064 * Math.sin(elapsed * 7 + i))
    }
    const sway = phase === 'run' ? (0.115 + 0.14 * miss) * Math.sin(gait) + 0.06 * Math.sin(gait * 0.4) : 0
    player.pose.emotion = x>=100 ? 'smile' : fall>0 ? (falls>1 ? 'cry' : 'sad') : combo>=6 ? 'blush' : 'auto'
    player.draw(dt, x, speed, sway * 0.85, sway, fall)
    field.view(x, 0, 1.22)
    a.status(
      `${Math.min(100, Math.floor(x))} / 100 m  ·  ${dec(finishTime || elapsed)} s`,
      `Putki ${combo}  ·  Kaatumiset ${falls}  ·  ${dec(speed, 1)} m/s`,
      Math.min(1, x / 100),
    )
    if (phase === 'ready') {
      meter.show('A', 'Lähde matkaan')
      a.hint('A ja D vuorotellen vihreällä  ·  R nostaa kaatuneen  ·  Vain virtuaalijuoma')
    } else if (phase === 'run') {
      const leftTime = beat - elapsed,
        active = Math.abs(leftTime) <= windowSize
      const scale = period + windowSize * 2
      meter.show(
        next,
        active ? 'Paina nyt!' : `${feedback}   ·   ${dec(Math.max(0, leftTime), 1)} s`,
        1 - (leftTime + windowSize) / scale,
        1 - (2 * windowSize) / scale,
        1,
      )
      a.hint(`Rytmi   ${next}  ›  ${next === 'A' ? 'D' : 'A'}  ›  ${next}    ·    Osu vihreälle`)
    } else if (phase === 'finish') {
      meter.show('✓', `Maalissa  ·  ${dec(finishTime)} s`, 1, 0, 1)
      a.hint('100 metriä täynnä!')
    } else {
      meter.show('R', recovery ? 'Ylös!' : feedback + '  ·  Nouse', 1 - fall, 0, 1, true)
      a.hint('Paina R noustaksesi. Jatka sitten A:lla vihreällä.')
    }
  }
  return {
    update,
    dispose() {
      player.dispose()
      bots.forEach((b) => b.dispose())
    },
  }
}