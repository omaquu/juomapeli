import type { Arena, ActivityGame } from '../Contracts'
import { clamp, hints, Match, meters, windFor, type Result, type Shot } from './rules'
import { view } from './view'

export function createSport(arena: Arena): ActivityGame {
  const { activity: sport, keys, taps } = arena
  if (sport !== 'bowling' && sport !== 'pins' && sport !== 'throw' && sport !== 'curl')
    throw new Error(`Tuntematon heittolaji: ${sport}`)
  const match = new Match(sport),
    stage = view(arena, sport)
  const field = sport === 'throw'
  const wind = field ? windFor(arena.weather, arena.seed) : 0
  const shot: Shot = { sport, rack: match.rack, aim: 0, angle: 36, power: 0.72, wind, target: match.target }
  const worker = new Worker(new URL('./sports.worker.ts', import.meta.url), { type: 'module' })
  let phase: 'ready' | 'waiting' | 'playing' | 'result' | 'done' = 'ready'
  let charging = false,
    held = 0,
    time = 0,
    elapsed = 0,
    failed = false,
    ignore = keys.has('Space')
  let result: Result | undefined
  worker.onmessage = ({ data }: MessageEvent<Result>) => {
    if (phase === 'waiting') result = data
  }
  worker.onerror = () => {
    failed = true
  }
  const down = (key: string) => keys.has(key) || taps.has(key)
  const instructions = '← → tähtää • Pidä välilyöntiä pohjassa ja vapauta. '
  const hint = instructions + hints[sport]
  function ready(dt: number) {
    const side = Number(down('ArrowRight') || down('KeyD')) - Number(down('ArrowLeft') || down('KeyA'))
    const vertical = Number(down('ArrowUp') || down('KeyW')) - Number(down('ArrowDown') || down('KeyS'))
    const max = sport === 'pins' ? 0.66 : field ? 0.3 : 0.34
    shot.aim = clamp(shot.aim + side * dt * (sport === 'pins' ? 0.46 : 0.26), -max, max)
    if (field) shot.angle = clamp(shot.angle + vertical * dt * 32, 12, 74)
    if (!keys.has('Space')) ignore = false
    if (!ignore && down('Space')) charging = true
    if (charging) {
      if (keys.has('Space')) held += dt
      shot.power = 1 - Math.abs(1 - ((held / 1.26) % 2))
    }
    stage.ready(shot, time)
    const extra = field ? ` • ${Math.round(shot.angle)}°${wind ? ` • Tuuli ${wind > 0 ? '→' : '←'}` : ''}` : ''
    const power = charging ? `Vapauta • Voima ${Math.round(shot.power * 100)} %` : 'Lataa välilyönnillä'
    arena.status(match.prompt, power + extra, charging ? shot.power : 0)
    if (charging && !keys.has('Space')) {
      phase = 'waiting'
      elapsed = 0
      charging = false
      worker.postMessage(shot)
    }
  }
  function reset() {
    phase = 'ready'
    held = 0
    ignore = keys.has('Space')
    result = undefined
    shot.rack = match.rack
    shot.target = match.target
    shot.power = 0.72
    arena.hint(hint)
    ready(0)
  }
  function update(dt: number) {
    if (phase === 'done') return
    if (failed) {
      phase = 'done'
      arena.finish(match.points, 'Fysiikan lataus epäonnistui')
      return
    }
    time += dt
    elapsed += dt
    if (phase === 'ready') ready(dt)
    else if (phase === 'waiting') {
      if (result) {
        phase = 'playing'
        elapsed = 0
      } else if (elapsed > 10) failed = true
      else arena.status(match.prompt, 'Heitto lähtee…', shot.power)
    }
    if (phase === 'playing' && result) {
      const finished = stage.replay(shot, result, elapsed * (sport === 'pins' || sport === 'bowling' ? 1.22 : 1))
      const pos = stage.player.position
      const live = field
        ? meters(Math.min(result.distance, Math.hypot(pos.x, pos.z)))
        : sport === 'curl'
          ? 'Pullo liukuu…'
          : 'Lasketaan kaadot…'
      arena.status(match.prompt, live, shot.power)
      if (finished) {
        match.resolve(result)
        phase = 'result'
        elapsed = 0
        arena.status(match.message, match.score, 1)
      }
    } else if (phase === 'result' && elapsed > 0.93) {
      if (match.done) {
        phase = 'done'
        arena.finish(match.points, field ? match.score : `${match.score} • ${match.message}`)
        return
      }
      reset()
    }
    stage.update(dt, time, phase === 'playing' || phase === 'result')
  }
  arena.hint(hint)
  ready(0)
  stage.update(0, 0, false)
  return {
    update,
    dispose() {
      phase = 'done'
      worker.terminate()
      stage.dispose()
    },
  }
}
