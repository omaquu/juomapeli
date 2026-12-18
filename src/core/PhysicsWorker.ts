import R from '@dimforge/rapier3d-compat'
import { idle, dt } from '../modes/BaseMode'
import { capacity, PhysicsSimulation } from './PhysicsSimulation'
import type { PhysicsCommand, PhysicsSnapshot } from './PhysicsClient'

const worker = self as unknown as {
  onmessage: (e: MessageEvent<PhysicsCommand>) => void
  postMessage: (s: PhysicsSnapshot, t: Transferable[]) => void
}
const pool = Array.from({ length: 3 }, () => new ArrayBuffer(capacity * 4))
let sim: PhysicsSimulation | undefined,
  epoch = 0,
  input = { ...idle },
  rises = 0
let held=false
let last = 0,
  elapsed = 0
function publish() {
  if (!sim || !pool.length) return
  const buffer = pool.pop()!
  worker.postMessage({ epoch, frame: sim.frame(buffer) }, [buffer])
}
function advance() {
  if (!sim||held) return
  const now = performance.now()
  elapsed += Math.min(0.15, (now - last) / 1000)
  last = now
  if (elapsed < dt) return
  while (elapsed >= dt) {
    input.rise = rises > 0
    if (rises) rises--
    sim.tick(input)
    input.jump = input.boost = false
    input.tap = input.mouse = undefined
    elapsed -= dt
  }
  publish()
}
function handle(cmd: PhysicsCommand) {
  switch (cmd.type) {
    case 'hold':
      held = cmd.value
      input = { ...idle }
      rises = elapsed = 0
      last = performance.now()
      break
    case 'reset':
      held=false
      sim?.dispose()
      sim = new PhysicsSimulation(cmd.setup)
      input = { ...idle }
      rises = 0
      epoch = cmd.epoch
      last = performance.now()
      elapsed = 0
      publish()
      break
    case 'input':
      if (held) break
      if (cmd.c.rise) rises = Math.min(5, rises + 1)
      // Many render samples may arrive before one tick. Keep the first key
      // edge, sum displacement, and take only the newest held controls.
      input = { ...cmd.c, jump: cmd.c.jump || input.jump, boost: cmd.c.boost || input.boost,
        tap: input.tap ?? cmd.c.tap, mouse: (input.mouse ?? 0) + (cmd.c.mouse ?? 0) }
      break
    case 'push':
      sim?.push(cmd.x, cmd.z)
      break
    case 'recycle':
      pool.push(cmd.buffer)
      break
  }
}
// Listener must be active while WASM is compiling: a reset and the first
// button edge can both arrive before init resolves.
const pending: PhysicsCommand[] = []
worker.onmessage = (e) => pending.push(e.data)
void R.init().then(() => {
  worker.onmessage = (e) => handle(e.data)
  for (const cmd of pending) handle(cmd)
  pending.length = 0
  setInterval(advance, 5)
})