import { MathUtils as M } from 'three'
import { tone } from '../../core/Sound'
import type { Arena } from '../Contracts'
import { Runner } from './athlete'
import { Stadium } from './stadium'
import { Meter, dec, metres } from './meter'
import { barX, mat, measure, sample, type Flight, type Launch } from './flight'

export function jumps(a: Arena) {
  const high = a.activity === 'high',
    field = new Stadium(a),
    runner = new Runner(field.root, a.look),
    meter = new Meter(a)
  const start = high ? -13 : -19,
    wind = a.weather === 'wind' ? 0.16 : a.weather === 'storm' ? -0.19 : 0
  let phase: 'ready' | 'run' | 'takeoff' | 'flight' | 'land' | 'done' = 'ready'
  let x = start,
    y = 0,
    speed = 0,
    clock = 0,
    bar = 165,
    best = 0,
    fallTime = 0,
    air = -1,
    readyAt = 0
  const marks: string[] = []
  let launch: Launch, flight: Flight | undefined, worker: Worker | undefined
  try {
    worker = new Worker(new URL('./trajectory.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e) => {
      if (phase === 'takeoff' && e.data.id === marks.length) flight = e.data.flight
    }
    worker.onerror = () => {
      worker?.terminate()
      worker = undefined
    }
  } catch {
    worker = undefined
  }
  function jump(missed = false) {
    launch = { x, speed, bar: bar / 100, high, wind, missed }
    phase = 'takeoff'
    readyAt = performance.now()
    clock = 0
    worker?.postMessage({ id: marks.length, launch })
    tone(504, 0.11)
  }
  function land() {
    const f = flight!
    best = Math.max(best, f.points)
    marks.push(f.points ? metres(f.points) : '×')
    phase = 'land'
    speed = 0
    clock = 0
    if (!high && f.distance >= 1) {
      field.mark.visible = true
      field.mark.position.x = f.distance
    }
    tone(89, 0.22)
    tone(f.foul ? 153 : 660, 0.24, 0.1)
    if (!f.foul) tone(880, 0.35, 0.23)
  }
  function next() {
    if (high && flight?.points) bar = Math.min(215, bar + 15)
    phase = 'ready'
    flight = undefined
    air = -1
    clock = 0
    fallTime = 0
    x = start
    y = 0
    speed = 0
    field.mark.visible = false
  }
  function update(dt: number) {
    if (phase === 'done') return
    const tap = (k: string) => a.taps.has(k),
      space = tap('Space')
    if (phase === 'ready') {
      if (high) bar = M.clamp(bar + 5 * (+tap('ArrowUp') - +tap('ArrowDown')), 125, 215)
      if (space || tap('KeyW')) {
        phase = 'run'
        tone(880, 0.15)
      }
    } else if (phase === 'run') {
      if (space) jump()
      else {
        // Slow the final strides for human reaction time, not the take-off velocity.
        const pace = 1 - 0.6 * M.smoothstep(x, -3.6, -1.7),
          d = dt * pace
        const boost = a.keys.has('KeyW'),
          top = (high ? 6.6 : 9.25) - (boost ? 0 : high ? 0.32 : 0.73)
        speed = M.damp(speed, top, 1.92, d)
        x += speed * d
        if (x > (high ? 0.79 : 0.46)) jump(true)
      }
    } else if (phase === 'takeoff') {
      if (!flight && (!worker || performance.now() - readyAt > 650)) flight = measure(launch)
      if (flight) phase = 'flight'
    } else if (phase === 'flight') {
      const f = flight!
      clock = Math.min(f.duration, clock + dt * (high ? 0.54 : 0.64))
      const pos = sample(f, clock)
      x = pos.x
      y = pos.y
      air = clock / f.duration
      if (f.hit >= 0 && clock >= f.hit) {
        if (!fallTime) tone(208, 0.26)
        fallTime += dt
      }
      if (clock >= f.duration) land()
    } else if (phase === 'land') {
      clock += dt
      if (fallTime) fallTime += dt
      if (marks.length === 3 && clock >= 1.55) {
        phase = 'done'
        a.finish(best, `${best ? 'Paras ' + metres(best) : 'Ei tulosta'} · ${marks.join(' / ')}`)
        return
      }
      if (marks.length < 3 && (clock > 2.65 || (space && clock > 0.46))) next()
    }
    const landed = phase === 'land',
      run = phase === 'run',
      ready = phase === 'ready',
      attempt = marks.length + (landed ? 0 : 1)
    field.shoe.visible = run || phase === 'takeoff'
    field.shoe.position.x = x
    field.bar.position.set(barX + 0.34 * Math.min(0.66, fallTime), Math.max(mat + 0.05, bar / 100 - 4.9 * fallTime ** 2), 0)
    field.bar.rotation.x = fallTime ? 0.16 * Math.sin(Math.min(Math.PI, fallTime * 5.7)) : 0
    const floor = high && x >= barX - 0.23 ? mat : 0
    const rebound = landed && high ? 0.079 * Math.sin(Math.min(Math.PI, clock * 8)) : 0
    const strideDt = run ? dt * (1 - 0.6 * M.smoothstep(x, -3.6, -1.7)) : dt
    runner.pose.emotion = landed ? (flight?.foul ? (attempt===3 ? 'cry':'sad') : 'smile') : 'auto'
    runner.draw(strideDt, x, speed, 0, 0, 0, air, high, y + rebound, floor)
    field.view(x, Math.max(0, y), ready ? 0.62 : 1.26 - 1.6 * Math.max(0, air))
    const foul = flight?.foul || '',
      summary = landed ? foul || `${high ? 'Yli!' : 'Tulos'} ${marks.at(-1)}` : ''
    const record = best ? metres(best) : '—',
      header = `${high ? 'Rima ' + metres(bar) : 'Pituus'}  ·  ${attempt}/3`
    const progress = ready ? 0 : run ? M.clamp(1 - x / start, 0, 1) : 1
    a.status(header, `Paras ${record}  ·  ${landed ? marks.join(' / ') : dec(speed, 1) + ' m/s'}`, progress)
    if (ready) {
      meter.show('␣', 'Aloita vauhdinotto')
      a.hint(`${high ? '↑ ↓ säädä rimaa  ·  ' : ''}Välilyönti: lähtö ja ponnistus  ·  W pohjassa: lisävauhti`)
    } else if (run) {
      const green = high ? 1.12 : 1.03,
        now = x >= -green && x <= 0
      meter.show(
        '␣',
        now ? 'Ponnista nyt!' : x > 0 ? 'Myöhässä!' : `${dec(-x, 1)} m  ·  ${high ? 'ponnistukseen' : 'lankulle'}`,
        (x + 4.4) / 4.85,
        (4.4 - green) / 4.85,
        4.4 / 4.85,
        x > 0,
      )
      a.hint(
        high
          ? 'Ponnista vihreällä välilyönnillä, jotta lakipiste osuu riman kohdalle.'
          : 'Paina välilyöntiä juuri ennen punaista viivaa. Yliastuttu hyppy hylätään.',
      )
    } else if (landed) {
      meter.show(foul ? '×' : '✓', summary, 1, 0, 1, !!foul)
      a.hint(
        attempt === 3
          ? 'Kilpailu päättyi'
          : `Välilyönti: seuraava yritys  ·  ${high ? 'Rima ' + metres(bar) : `${launch.x > 0 ? 'Yli' : 'Lankkuun'} ${dec(Math.abs(launch.x))} m`}`,
      )
    } else {
      meter.show('↗', high ? `Ylitys  ·  ${metres(bar)}` : `Ilmalento  ·  ${dec(Math.max(0, x - launch.x))} m`, Math.max(0, air), 0, 1)
      a.hint(`${high ? 'Ponnistus rimasta' : 'Etäisyys lankkuun'} ${dec((high ? barX : 0) - launch.x)} m`)
    }
  }
  return {
    update,
    dispose() {
      worker?.terminate()
      runner.dispose()
    },
  }
}