import { Vector3 as V, Line3 } from 'three'

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}
export function course(seed: number) {
  const r = random(seed),
    side = r() < 0.5 ? 1 : -1
  const spots = [
    new V(),
    new V(side * (5 + r() * 9), 0, -15 - r() * 5),
    new V(-side * (5 + r() * 10), 0, -34 - r() * 4),
    new V(side * (3 + r() * 13), 0, -52 - r() * 7),
  ]
  const lake = new V((r() - 0.5) * 32, 0, -25 - r() * 11)
  const paths = spots.slice(1).map((end, i) => new Line3(spots[i], end)),
    tmp = new V()
  const trees: V[] = []
  for (let i = -9; i <= 9; i++)
    for (let j = -19; j <= 3; j++) {
      const t = new V(4 * i + 2.7 * r(), 0, 4 * j + 2.7 * r())
      if (paths.every((path) => path.closestPointToPoint(t, true, tmp).distanceTo(t) > 2.05)) trees.push(t)
    }
  return { spots, trees, lake }
}
