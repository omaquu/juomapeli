import R from '@dimforge/rapier3d-compat'
import { Simulation } from './Simulation'
import { Hz, moves, type Input, type Update, type Setup } from './Rules'

const worker = self as unknown as {
  onmessage: (e: MessageEvent<Input>) => void
  postMessage: (u: Update, t: Transferable[]) => void
}
let masks: number[] = [],
  last = 0,
  elapsed = 0
const dash: boolean[] = []
const ready = R.init()
worker.onmessage = ({ data }) => {
  if ('setup' in data) {
    void ready.then(() => run(data.setup))
    return
  }
  masks = data.masks
  masks.forEach((v, i) => {
    if (v >= 0 && v & moves.dash) dash[i] = true
  })
}
function run(setup: Setup) {
  const game = new Simulation(setup)
  const send = () => {
    const state = game.state()
    worker.postMessage({ state, results: game.done ? game.results() : undefined }, [state.buffer])
  }
  send()
  last = performance.now()
  const timer = setInterval(() => {
    const now = performance.now()
    elapsed += Math.min(0.15, (now - last) / 1000)
    last = now
    if (elapsed < 1 / Hz) return
    while (elapsed >= 1 / Hz && !game.done) {
      game.step(masks.map((v, i) => (dash[i] && v >= 0 ? v | moves.dash : v)))
      if (game.tick > 0) dash.fill(false)
      elapsed -= 1 / Hz
    }
    send()
    if (game.done) {
      clearInterval(timer)
      game.dispose()
    }
  }, 6)
}
