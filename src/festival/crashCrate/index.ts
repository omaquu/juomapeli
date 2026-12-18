import type { Arena, ActivityGame } from '../Contracts'
import { Head, Hz, Slot, Out, row, layout, moves, seats, limit, type Setup, type Update, type Result } from './Rules'
import { view } from './View'

function controls(a: Arena) {
  const key = (a1: string, a2: string) => a.keys.has(a1) || a.keys.has(a2)
  return (
    (key('KeyW', 'ArrowUp') ? moves.up : 0) |
    (key('KeyS', 'ArrowDown') ? moves.down : 0) |
    (key('KeyA', 'ArrowLeft') ? moves.left : 0) |
    (key('KeyD', 'ArrowRight') ? moves.right : 0) |
    (key('ShiftLeft', 'ShiftRight') ? moves.brake : 0) |
    (a.keys.has('Space') || a.taps.has('Space') ? moves.dash : 0)
  )
}
function hud(a: Arena, s: ArrayLike<number>, me: number) {
  const i = row(me),
    tick = s[Head.Tick],
    timer = Math.ceil((limit - Math.max(0, tick)) / Hz),
    out = s[i + Slot.Out]
  const left = s[i + Slot.Held],
    cool = s[i + Slot.Dash]
  const danger = Math.hypot(s[i + Slot.Pose], s[i + Slot.Pose + 2]) > s[Head.Radius] - 2.07
  const action =
    out === Out.Fell
      ? 'Putosit'
      : out
        ? 'Kori tyhjä'
        : danger
          ? 'Varo reunaa!'
          : cool
            ? `Ryntäys ${Math.ceil(cool / Hz)} s`
            : 'Ryntäys valmis'
  const title = tick < 0 ? `Lähtöön ${Math.ceil(-tick / Hz)} s` : `${timer} s · ${out ? 'Katsomossa' : `${left}/24 pulloa`}`
  const ring = tick >= 8 * Hz ? ` · Ø ${Math.ceil(s[Head.Radius] * 2)} m` : ''
  a.status(title, `${s[Head.Active]} mukana${ring} · ${action}`, out ? 0 : left / 24)
}
export function createCrate(a: Arena): ActivityGame {
  const { link } = a,
    me = link?.index ?? 0
  const setup: Setup = { seed: a.seed, weather: a.weather, humans: link?.players.length ?? 1, ...layout(a.field) }
  const scene = view(a, setup, me)
  let worker: Worker | undefined, state: Float32Array | undefined, scores: Result[] | undefined
  let ended = false,
    finishDelay = 0.62,
    burst = 0,
    lastSent = -Infinity
  a.hint('WASD / nuolet: juokse · Välilyönti: ryntää · Shift: jarruta. Suojaa pullot!')
  a.status('Koriralli', me ? 'Odotetaan lähtöä…' : 'Lastataan pulloja…')
  if (!me) {
    worker = new Worker(new URL('./Worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Update>) => {
      if (ended) return
      state = data.state
      scores = data.results
      const now = performance.now()
      if (link && (now - lastSent >= 78 || scores)) {
        link.publish(Array.from(state))
        lastSent = now
      }
    }
    worker.postMessage({ setup })
  }
  const masks = Array(setup.humans).fill(0)
  return {
    update(dt) {
      if (ended) return
      let mask = controls(a)
      if (me && link) {
        // Keep short presses across a peer's render interval.
        if (mask & moves.dash) burst = 0.13
        if (burst > 0) {
          mask |= moves.dash
          burst -= dt
        }
        link.input(mask)
        const latest = link.latest()
        if (latest && latest.length === row(seats(setup)) && (!state || latest[Head.Tick] > state[Head.Tick]))
          state = Float32Array.from(latest)
      } else if (!scores) {
        masks[0] = mask
        if (link) for (let i = 1; i < masks.length; i++) masks[i] = link.read(i)
        worker!.postMessage({ masks })
      }
      if (!state) return
      scene.draw(state, dt)
      hud(a, state, me)
      if (scores && (finishDelay -= dt) <= 0) {
        ended = true
        if (link) link.results(scores)
        else a.finish(scores[0].points, scores[0].detail)
      }
    },
    dispose() {
      ended = true
      worker?.terminate()
      scene.dispose()
    },
  }
}
