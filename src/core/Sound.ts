let audio: AudioContext | undefined
let nextTap = 0,
  nextCrash = 0
let crack: AudioBuffer | undefined
export function unlock() {
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}
export function tone(f: number, len = 0.17, delay = 0, volume = 0.05) {
  if (!audio || audio.state !== 'running') return
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime + delay
  o.frequency.value = f
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(volume, t + 0.001)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t + len)
}
// Two glass shells with inharmonic partials. Coalesce simultaneous runners'
// cues rather than starting an oscillator for every bottle or network update.
export function clink(risk = 0) {
  if (!audio || audio.state !== 'running' || audio.currentTime < nextTap) return
  nextTap = audio.currentTime + 0.075
  const intensity = Number.isFinite(risk) ? Math.min(1, Math.max(0, risk)) : 0
  const amplitude = (0.023 + 0.025 * intensity) * (0.87 + Math.random() * 0.23)
  const pitch = 860 + Math.random() * 205
  tone(pitch, 0.13, 0, amplitude)
  tone(pitch * 2.39, 0.085, 0, amplitude * 0.65)
  tone(pitch * 3.96, 0.052, 0, amplitude * 0.45)
  const delay = 0.015 + Math.random() * 0.024
  tone(pitch * 1.41, 0.17, delay, amplitude * 0.75)
  tone(pitch * 3.53, 0.1, delay, amplitude * 0.43)
}
export function shatter() {
  if (!audio || audio.state !== 'running' || audio.currentTime < nextCrash) return
  const t = audio.currentTime
  nextCrash = t + 0.09
  nextTap = t + 0.14
  // A short broadband fracture, then individual falling splinters.
  if (!crack) {
    crack = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.13), audio.sampleRate)
    const data = crack.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp((-5 * i) / data.length)
  }
  const src = audio.createBufferSource(),
    gain = audio.createGain()
  src.buffer = crack
  src.playbackRate.value = 0.92 + Math.random() * 0.18
  gain.gain.value = 0.15
  src.connect(gain).connect(audio.destination)
  src.start(t)
  tone(450 + Math.random() * 100, 0.12, 0, 0.068)
  for (let i = 0; i < 9; i++)
    tone(1300 + Math.random() * 4050, 0.14 + Math.random() * 0.17, i * i * 0.004, 0.048 / (1 + i * 0.24))
}
export function finish() {
  ;[440, 554, 660, 880].forEach((v, i) => tone(v, 0.43, i * 0.105))
}
