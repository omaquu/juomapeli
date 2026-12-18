// FULL=1 node tools/physicsBrowser.mjs runs two simultaneous races.
// Real Vite worker, in Chromium. No WebGL or renderer needed for this test.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({ server: { host: '127.0.0.1', port: 5343, hmr: false, watch: null } })
await server.listen()
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage(),
    errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) errors.push(m.text())
  })
  await page.goto(server.resolvedUrls.local[0] + 'physics.html')
  const report = await page.evaluate(async (full) => {
    const { PhysicsClient } = await import('/src/core/PhysicsClient.ts')
    const { track } = await import('/src/world/TrackPlan.ts')
    const { idle } = await import('/src/modes/BaseMode.ts')
    const client = new PhysicsClient(),
      course = track(5)
    async function until(fn) {
      const limit = performance.now() + 5000
      while (!client.frame || !fn(client.frame)) {
        if (performance.now() > limit) throw Error('worker timeout: ' + JSON.stringify(client.frame?.pose))
        await new Promise((r) => setTimeout(r, 8))
      }
      return client.frame
    }
    try {
      client.reset({ mode: 'solo', spawnX: 1, eliminate: false, course })
      client.input({ ...idle, jump: true, z: -1 })
      client.input({ ...idle, z: -1 })
      const first = await until((f) => f.pose.air && f.pose.y > 0.4)
      const start = performance.now()
      const next = await until((f) => f.pose.time >= 1.05)
      const rate = ((next.pose.time - first.pose.time) * 60000) / (performance.now() - start)
      const detached = !first.rig.buffer.byteLength
      const distance = -next.pose.z
      client.reset({ mode: 'solo', spawnX: -2, eliminate: false, course })
      client.reset({ mode: 'beer', spawnX: 2, eliminate: false, course })
      const beer = await until((f) => f.bottles.length === 168)
      const spawn = beer.pose.x
      client.push(-4, 0)
      const pushed = await until((f) => f.pose.x < 1.9)
      const results = {
        rate,
        distance,
        detached,
        spawn,
        pushed: pushed.pose.x,
        finite: pushed.bottles.every(Number.isFinite),
      }
      const { glassTest } = await import('/tools/physicsGlass.mjs')
      results.glass = await glassTest(client, idle)
      if (full) {
        const { bot } = await import('/src/modes/Bot.ts')
        const opponent = new PhysicsClient()
        try {
          client.reset({ mode: 'beer', spawnX: 0, eliminate: true, course })
          opponent.reset({ mode: 'solo', spawnX: -1, eliminate: true, course })
          const limit = performance.now() + course.finish * 520 + 10000
          let fall = false,
            rig = false
          while (performance.now() < limit) {
            const p = client.frame?.pose,
              q = opponent.frame?.pose
            if (p && q) {
              if (p.finished && q.finished) break
              if (p.out || q.out) throw Error('water: ' + JSON.stringify([p, q]))
              if (p.down) {
                fall = true
                rig ||= client.frame.rig.length === 77
              }
              const keys = bot(p, course)
              client.input({ ...keys, climb: fall && keys.climb })
              opponent.input(bot(q, course))
            }
            await new Promise((r) => setTimeout(r, 25))
          }
          const a = client.frame.pose,
            b = opponent.frame.pose
          if (!a.finished || !b.finished || !rig || !a.broken) throw Error('race: ' + JSON.stringify([a, b]))
          const hidden = client.frame.bottles.filter((n, i) => i % 7 === 1 && n === -100).length
          if (hidden !== a.broken) throw Error('wrong broken count')
          Object.assign(results, { beer: a.time, broken: a.broken, opponent: b.time, rig })
        } finally {
          opponent.dispose()
        }
      }
      return results
    } finally {
      client.dispose()
    }
  }, !!process.env.FULL)
  console.log(report, errors)
  // A standing jump cannot accelerate to full running speed in the air.
  assert(
    report.rate > 53 &&
      report.rate < 68 &&
      report.distance > 2.5 &&
      report.distance < 3.6 &&
      report.detached &&
      Math.abs(report.spawn - 2) < 0.01 &&
      report.finite,
  )
  const { quiet, crash, notes, shards } = report.glass
  assert(quiet > 0.002 && crash > quiet && crash < 1 && notes > 4 && shards > 0, 'glass audio and debris')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
