import { SimpleCloth, type Command } from './SimpleCloth'
const garments = new Map<number, SimpleCloth>()
self.onmessage = ({ data: m }: MessageEvent<Command>) => {
  if ('init' in m) garments.set(m.id, new SimpleCloth(m.init))
  else if ('drop' in m) garments.delete(m.id)
  else {
    const sim = garments.get(m.id)
    if (!sim) return
    sim.update(m.tick, m.buffer)
    self.postMessage({ id: m.id, buffer: m.buffer }, { transfer: [m.buffer.buffer] })
  }
}
