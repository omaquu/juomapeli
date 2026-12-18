// Chromium-only: tap the real audio graph at the speaker and compare the
// first running clinks to a sprint ejection. No renderer or sound files needed.
export async function glassTest(client, idle) {
  const Native = window.AudioContext
  const notes = new Set()
  let audio, meter
  window.AudioContext = class extends Native {
    constructor() {
      super()
      audio = this
      meter = this.createAnalyser()
      meter.fftSize = 2048
      meter.connect(super.destination)
    }
    get destination() {
      return meter
    }
    createOscillator() {
      const o = super.createOscillator(),
        start = o.start.bind(o)
      o.start = (t) => {
        notes.add(o.frequency.value)
        start(t)
      }
      return o
    }
  }
  const { unlock } = await import('/src/core/Sound.ts')
  const { BeerCrate } = await import('/src/entities/BeerCrate.ts')
  const crate = new BeerCrate()
  try {
    unlock()
    const course = {
      boxes: [{ x: 0, y: -0.5, z: -40, w: 10, h: 1, d: 100 }],
      finish: 80,
      path: [],
      water: [-99, -99],
      waters: [],
      checks: [0],
    }
    client.reset({ mode: 'beer', course, spawnX: 0, eliminate: true })
    const samples = new Float32Array(meter.fftSize)
    let quiet = 0,
      crash = 0,
      shards = 0,
      after = 0
    const end = performance.now() + 7000
    while (performance.now() < end && after < 30) {
      const f = client.frame
      if (f) {
        client.input({ ...idle, z: -1, sprint: f.pose.time > 1 })
        crate.update(f, 0.01)
        meter.getFloatTimeDomainData(samples)
        const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
        if (f.pose.time < 1) quiet = Math.max(quiet, peak)
        if (f.pose.broken) {
          after++
          shards = Math.max(shards, crate.chips.count)
          crash = Math.max(crash, peak)
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    return { quiet, crash, notes: notes.size, shards }
  } finally {
    crate.dispose()
    window.AudioContext = Native
    await audio?.close()
  }
}
