export function seeded(seed: number) {
  let s = seed | 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0
    return (s >>> 0) / 4294967296
  }
}
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export function spline(p: number[], x: number) {
  const k = Math.floor(x),
    t = x - k,
    at = (i: number) => p[clamp(i, 0, p.length - 1)]
  const a = at(k - 1),
    b = at(k),
    c = at(k + 1),
    d = at(k + 2)
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * b - 3 * c + d - a)))
}
