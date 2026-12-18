import type { Controls, Frame, Setup } from './Types'

export type PhysicsCommand =
  | { type: 'reset'; setup: Setup; epoch: number }
  | { type: 'input'; c: Controls }
  | {type:'hold';value:boolean}
  | { type: 'push'; x: number; z: number }
  | { type: 'recycle'; buffer: ArrayBuffer }
export type PhysicsSnapshot = { epoch: number; frame: Frame }

// Consumers may read frame synchronously until the next message. The two
// arrays share one transferred buffer, even when both views are empty.
export class PhysicsClient {
  frame: Frame | null = null
  private epoch = 0
  private worker = new Worker(new URL('./PhysicsWorker.ts', import.meta.url), { type: 'module', name: 'Rapier 60 Hz' })
  constructor() {
    this.worker.onmessage = ({ data }: { data: PhysicsSnapshot }) => {
      if (data.epoch !== this.epoch) {
        this.recycle(data.frame)
        return
      }
      if (this.frame) this.recycle(this.frame)
      this.frame = data.frame
    }
  }
  private post(command: PhysicsCommand) {
    this.worker.postMessage(command)
  }
  private recycle(frame: Frame) {
    const buffer = frame.rig.buffer as ArrayBuffer
    if (buffer.byteLength) this.worker.postMessage({ type: 'recycle', buffer }, [buffer])
  }
  reset(setup: Setup): void {
    if (this.frame) this.recycle(this.frame)
    this.frame = null
    this.post({ type: 'reset', setup, epoch: ++this.epoch })
  }
  input(c: Controls): void {
    this.post({ type: 'input', c })
  }
  push(x: number, z: number): void {
    this.post({ type: 'push', x, z })
  }
  hold(value:boolean){this.post({type:'hold',value})}
  dispose(): void {
    this.worker.terminate()
    this.frame = null
  }
}