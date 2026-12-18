import R from '@dimforge/rapier3d-compat'
import { simulate } from './physics'
import type { Shot } from './rules'

const ready = R.init()
self.onmessage = async ({ data }: MessageEvent<Shot>) => {
  await ready
  const result = simulate(data)
  self.postMessage(result, { transfer: [result.frames.buffer] })
}
