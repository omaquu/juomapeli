import assert from 'node:assert/strict'
import { neutral } from './physicsFixture.mjs'

export function speedTests(make) {
  const floor = (kind) => ({
    boxes: [{ x: 0, y: -0.5, z: -90, h: 1, w: 12, d: 200, kind }],
    path: [],
    finish: 180,
    checks: [0],
    waters: [],
    water: [-99, -99],
  })
  function probe(kind, airborne = false) {
    const s = make('solo', floor(kind)),
      p = s.pose
    for (let i = 0; i < 60; i++) s.tick({ ...neutral, z: -1 })
    const v = p.speed,
      z = p.z
    if (airborne) s.tick({ ...neutral, jump: true, z: -1 })
    for (let i = 0; i < 18; i++) s.tick(neutral)
    const delta = z - p.z
    s.dispose()
    return { delta, v }
  }
  const grass = probe(),
    air = probe(undefined, true),
    ice = probe('ice')
  console.log('Coast over 300 ms (m)', { grass, air, ice })
  assert(grass.delta > 0.75 && grass.delta < 1.4, 'loaded runner should coast after releasing W')
  assert(ice.delta > grass.delta + 0.25 && air.delta > grass.delta + 0.25, 'air and ice retain momentum')
  function carry(control, ticks = 480) {
    const s = make('beer', floor()),
      p = s.pose
    let peak = 0,
      firstBreak = 0,
      clinks = 0,
      airborneGlass = false
    for (let i = 0; i < ticks; i++) {
      s.tick({ ...neutral, z: -1, ...control(i) })
      assert(!p.down)
      assert(p.risk >= 0 && p.risk <= 1 && p.clink >= clinks, 'risk and monotonic clink counter')
      clinks = p.clink
      peak = Math.max(peak, p.risk)
      if (!firstBreak && p.broken) firstBreak = p.time
      if (!p.broken && s.frame().bottles.some((v, j) => j % 7 === 1 && v > p.y + 1.25)) airborneGlass = true
    }
    assert.equal(s.frame().bottles.filter((v, j) => j % 7 === 1 && v === -100).length, p.broken)
    s.dispose()
    return { peak, firstBreak, clinks, airborneGlass, broken: p.broken, speed: p.speed, risk: p.risk }
  }
  const normal = carry(() => ({})),
    fast = carry(() => ({ sprint: true })),
    burst = carry((i) => ({ sprint: i < 65 })),
    turn = carry((i) => ({ x: i >= 65 ? 1 : 0, z: i >= 65 ? 0 : -1 }), 80),
    land = carry((i) => ({ jump: i === 65 }), 110)
  console.log({ normal, fast, burst, turn, land })
  assert(normal.clinks > 0 && normal.broken === 0 && normal.risk < 0.1)
  assert(fast.speed > normal.speed + 1 && fast.clinks > normal.clinks && fast.peak > 0.9)
  assert(fast.firstBreak > 1 && fast.firstBreak < 5 && fast.broken >= 2 && fast.airborneGlass)
  assert(!burst.broken && burst.risk < burst.peak && !land.broken)
  assert(turn.risk > normal.risk + 0.05 && land.risk > normal.risk + 0.05)
  // The stopwatch stops on the line. A bottle already leaving the crate
  // must still hit the ground and count before the results are published.
  const finish = make('beer', { ...floor(), finish: 17 })
  let time = 0
  for (let i = 0; i < 240 && !finish.pose.finished; i++) {
    finish.tick({ ...neutral, z: -1, sprint: true })
    if (-finish.pose.z >= 17 && !time) time = finish.pose.time
  }
  assert(finish.pose.finished && finish.pose.broken === 1 && finish.pose.time === time, JSON.stringify(finish.pose))
  finish.dispose()
}
