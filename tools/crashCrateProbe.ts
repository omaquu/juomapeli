// node --import tsx tools/crashCrateProbe.ts — exercise the actual WASM simulation.
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { Simulation } from '../src/festival/crashCrate/Simulation'
import { Head, Out, layout, limit, moves, row, Slot, type Setup } from '../src/festival/crashCrate/Rules'
import { props } from '../src/maps/Fields'
await R.init()
function check(o: Partial<Setup>, fn: (s: Simulation) => void) {
  const s = new Simulation({ ...layout(), seed: 42, humans: 4, weather: 'clear', ...o })
  try {
    assert.equal(new Set(s.trays.flatMap((c) => c.glass.map((g) => g.body.handle))).size, s.trays.length * 24)
    assert(s.trays.every((c) => c.glass.every((b) => b.body.isDynamic())))
    while (s.tick < 0) s.step([])
    assert(s.trays.every((c) => c.held === 24))
    fn(s)
    const a = s.state()
    assert(a.every(Number.isFinite) && a.length <= 4096)
    for (const [i, t] of s.trays.entries()) {
      assert.equal(a[row(i) + Slot.Held], t.held)
      assert.equal(t.glass.filter((b) => b.held).length, t.held)
      t.glass.forEach((g, j) => assert.equal(a[row(i) + Slot.Pose + (j + 1) * 7 + 1] === -99, g.hidden))
    }
    if (s.done) {
      s.step([moves.down])
      assert.deepEqual(s.state(), a)
      assert.equal(s.results().length, s.setup.humans)
    }
  } finally {
    s.dispose()
  }
}
check({ radius: 12, dots: [{ x: 7.2, z: 0, kind: 'log' }] }, (s) => {
  assert(s.trays[1].x > 9.7 && s.trays[1].x < 11)
  assert.equal(s.state()[Head.Breaks], 0)
  while (s.tick < 1600 && !s.done) s.step([1, 0, 2, 0])
  console.log('PASS minimum radius spawn clearance')
})
check({ humans: 6 }, (s) => {
  assert.equal(s.state().length, row(6))
  assert(s.trays.every((t) => t.held === 24))
  s.step([0, 0, -1, -1, -1, -1])
  assert.equal(s.active, 2)
  while (!s.done && s.tick < 150) s.step([2])
  assert.equal(s.trays[0].out, Out.Fell)
  assert.equal(s.active, 1)
  assert(s.results()[1].points > s.results()[0].points)
  console.log('PASS 144 bodies, disconnect, fall, last standing')
})
check({}, (s) => {
  let peak = 0,
    maxY = 0
  for (let i = 0; i < 190; i++) {
    s.step(i < 100 ? [1, 0, 2] : [])
    peak = Math.max(peak, s.trays.flatMap((c) => c.glass).filter((b) => !b.held && !b.hidden).length)
    maxY = Math.max(maxY, ...s.trays[0].glass.map((b) => b.body.translation().y))
  }
  const a = s.state()
  assert(a[Head.Hits] >= 2 && a[Head.Clinks] > 0 && a[Head.Breaks] > 0 && peak > 0 && maxY > 1.3)
  assert(s.trays[0].held < 24 && s.trays[2].held < 24)
  assert.equal(s.trays[1].held, 24)
  console.log('PASS collision, spill, break, clinks', { peak, maxY, counts: a.slice(2, 5) })
})
for (const kind of props)
  check({ dots: [{ kind, x: 0, z: 0 }] }, (s) => {
    for (let i = 0; i < 110; i++) {
      s.step([1])
      assert(s.trays[0].z > 0.66)
    }
    assert(s.state()[Head.Hits] > 0)
    assert(s.trays[0].held < 24)
  })
console.log('PASS custom prop collisions', props.join(', '))
check({ humans: 1 }, (s) => {
  for (let i = 0; i < 350 && !s.done; i++) s.step([])
  assert(s.state()[Head.Hits] > 0)
  assert(s.trays.slice(1).every((t) => Math.hypot(t.x, t.z) < 12 || t.held < 24))
  console.log('PASS bot attacks', s.state()[Head.Hits])
})
check({}, (s) => {
  while (!s.done) s.step(s.tick < 60 ? [1, 0, 2, 0] : [])
  assert.equal(s.tick, limit)
  assert(s.radius < 3.2)
  assert(s.active >= 2)
  assert.equal(s.results()[0].points, s.results()[2].points)
  assert(s.results()[0].points > s.results()[1].points)
  console.log('PASS timer, shrinking ring, tied survivors', s.results())
})
check({ humans: 2, weather: 'storm', radius: 28, dots: [] }, (s) => {
  const t = s.trays[0]
  for (const b of t.glass) b.body.setTranslation({ x: t.x + 4, y: 1, z: t.z }, true)
  s.step([])
  assert.equal(t.out, Out.Empty)
  assert.equal(t.held, 0)
  console.log('PASS empty elimination')
})
