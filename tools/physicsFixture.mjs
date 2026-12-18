export const neutral = { x: 0, z: 0, jump: false, rise: false, crawl: false, climb: false, boost: false, balance: 0 }
const path = Array.from({ length: 75 }, (_, n) => 1.4 * Math.sin(n * 0.12))
const boxes = []
function slab(a, b, top, kind, h = 0.5, rx = 0, w = 8, phase = 0) {
  boxes.push({
    x: path[Math.max(0, Math.round((a + b) / 2))],
    z: -(a + b) / 2,
    y: top - h / 2,
    w,
    h,
    d: (b - a) / Math.cos(rx),
    kind,
    rx,
    phase,
  })
}
slab(-4, 7, 0)
slab(7, 14, 0, 'mud')
slab(14, 17, 0)
slab(17, 21, 0.42, 'ice', 0.25, 0.21)
slab(21, 25, 0.42, 'ice', 0.25, -0.21)
slab(25, 46, 0)
for (let i = 0; i < 4; i++) slab(26 + i, 27 + i, 0.22 * (i + 1), 'step', 0.22 * (i + 1))
slab(33, 35, 1.4, 'climb', 1.4)
slab(38, 42, 1.18, 'crawl', 0.3)
slab(48, 50.5, 0.1, 'raft', 0.26, 0, 3, 1)
slab(52.5, 55, 0.1, 'raft', 0.26, 0, 3, 3)
slab(57, 59.5, 0.1, 'raft', 0.26, 0, 3, 5)
slab(61.5, 73, 0)
export const fixture = { path, boxes, water: [46, 61.5], finish: 68, checks: [6, 16, 25, 32, 37, 44] }

// Standalone regression course for distance-specific keyboard, raised checkpoint
// and recovery tests. Keep these coordinates independent of the map generator.
function oldCourse() {
  const boxes = []
  function floor(a, b, start = 0, end = start, kind, h = 0.42) {
    const rx = Math.atan2(end - start, b - a)
    boxes.push({
      x: 0,
      y: (start + end - h * Math.cos(rx)) / 2,
      z: -(a + b) / 2 - (h * Math.sin(rx)) / 2,
      w: 8.6,
      h,
      d: Math.hypot(b - a, end - start),
      rx,
      kind,
    })
  }
  floor(-6, 7)
  floor(7, 14, 0, 0, 'mud')
  floor(14, 16)
  floor(16, 21, 0, 1.1, 'ice')
  floor(21, 26, 1.1, 0, 'ice')
  floor(26, 29)
  for (let i = 0; i < 5; i++) floor(29 + i * 0.68, 29 + (i + 1) * 0.68, 0.22 * (i + 1), undefined, 'step', 1.45)
  floor(32.4, 36, 1.1, 1.1, undefined, 1.5)
  floor(36, 39, 2.5, 2.5, 'climb', 2.9)
  floor(39, 45, 2.5, 0, undefined, 0.55)
  floor(45, 53)
  boxes.push({ x: 0, y: 1.15, z: -48, w: 8.7, h: 0.24, d: 3, kind: 'crawl' })
  for (const n of [56, 61]) boxes.push({ x: 0, y: -0.04, z: -n, w: 5.1, h: 0.28, d: 3.4, phase: n, kind: 'raft' })
  floor(64, 77)
  return { path: [], boxes, water: [53, 64], checks: [0, 15, 28, 34, 45, 51, 65], finish: 68 }
}
export const raisedCourse = oldCourse()
