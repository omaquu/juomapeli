// Positions are in metres, relative to the take-off board. The bar is NOT
// at the board: a flop needs the peak of the arc to fall over the bar.
export const barX = 1.86,
  hz = 240,
  mat = 0.59,
  heel = 0.55
export type Launch = { x: number; speed: number; high: boolean; bar: number; wind: number; missed?: boolean }
export function impulse(s: Launch) {
  const power = Math.min(1, s.speed / (s.high ? 6.6 : 9.25))
  return { x: s.speed * (s.high ? 0.66 : 0.945) + s.wind, y: s.high ? (s.missed ? 2.45 : 3.7 + 1.66 * power) : 2.8 + 1.42 * power }
}
export type Flight = ReturnType<typeof measure>
export function measure(s: Launch, integrate?: () => { x: number; y: number }) {
  const v = impulse(s),
    samples = [s.x, 0]
  let prevX = s.x,
    prevY = 0,
    clearance = Infinity,
    hit = -1,
    apex = 0
  let duration = 0
  // Track the underside of shoulders, hips and tucked heels sweeping the bar.
  // Interpolate first contact with sand or mat rather than counting a full tick.
  for (let i = 1; i <= 360; i++) {
    const t = i / hz,
      p = integrate?.() ?? { x: s.x + v.x * t, y: v.y * t - 4.905 * t * t }
    if (s.high)
      for (const [offset, bottom] of [
        [0.62, 0.8],
        [0, 0.74],
        [-0.65, 0.85],
      ]) {
        const x = barX - offset
        if (prevX <= x && x < p.x) {
          const u = (x - prevX) / (p.x - prevX),
            h = prevY + (p.y - prevY) * u + bottom
          clearance = Math.min(clearance, h)
          if (h < s.bar && hit < 0) hit = (i - 1 + u) / hz
        }
      }
    apex = Math.max(apex, p.y)
    const floor = s.high && p.x > barX - 0.23 ? mat + 0.19 - 0.94 : s.high ? -0.75 : -0.29
    if (p.y <= floor && p.y < prevY) {
      const f = Math.max(0.0001, (floor - prevY) / (p.y - prevY))
      duration = (i - 1 + f) / hz
      samples.push(prevX + (p.x - prevX) * f, floor)
      break
    }
    samples.push(p.x, p.y)
    prevX = p.x
    prevY = p.y
  }
  const land = samples.at(-2)!,
    distance = land + heel
  const foul = s.high
    ? s.missed
      ? 'Ponnistus puuttui'
      : land < barX + 0.75 || !isFinite(clearance)
        ? 'Liian aikaisin'
        : hit >= 0
          ? 'Rima putosi'
          : ''
    : s.x > 0
      ? 'Yliastuttu'
      : distance < 1
        ? 'Ennen hiekkaa'
        : ''
  return {
    samples,
    duration,
    apex,
    hit,
    clearance,
    land,
    distance,
    foul,
    points: foul ? 0 : s.high ? Math.round(s.bar * 100) : Math.floor(distance * 100),
  }
}
export function sample(f: Flight, t: number) {
  const i = Math.min(Math.floor(t * hz), f.samples.length / 2 - 2),
    u = Math.min(1, (t - i / hz) / Math.min(1 / hz, f.duration - i / hz))
  const at = (k: number) => f.samples[i * 2 + k] * (1 - u) + f.samples[i * 2 + k + 2] * u
  return { x: at(0), y: at(1) }
}
