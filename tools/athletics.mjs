import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
const base = process.env.ATHLETICS_URL || 'http://127.0.0.1:5356/athletics.html'
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.addInitScript(() => {
    const W = Worker
    window.solves = []
    window.Worker = class extends W {
      constructor(...args) {
        super(...args)
        this.addEventListener('message', (e) => {
          if (e.data.flight) {
            const { foul, points, distance, apex, hit } = e.data.flight
            solves.push({ foul, points, distance, apex, hit })
          }
        })
      }
    }
  })
  const tick = (n = 1, draw = false) => p.evaluate(([n, d]) => step(n, d), [n, draw])
  const press = async (k) => {
    await p.keyboard.press(k)
    return tick()
  }
  const snap = async (id) => {
    await tick(0, true)
    await p.screenshot({ path: `qa/athletics-${id}.jpg`, quality: 92 })
  }
  for (const mode of ['high', 'long', 'sprint']) {
    await p.goto(`${base}?game=${mode}&manual${mode === 'long' ? '&male' : ''}`)
    await p.waitForFunction(() => window.step)
    if (mode === 'sprint') {
      await press('a')
      await tick(23)
      await press('a')
      let s = await tick(30)
      assert.match(s.ui.hint, /noustaksesi/)
      await snap('down')
      await press('r')
      await tick(32)
      s = await tick(31)
      assert.match(s.ui.hint, /Rytmi/)
      let i = 0
      while (i++ < 60 && !s.results.length) {
        const k = s.ui.hint.match(/Rytmi\s+([AD])/)
        if (!k) {
          s = await tick(90)
          break
        }
        await press(k[1].toLowerCase())
        s = await tick(Math.round((0.44 - 0.096 * Math.min(1, Math.max(0, (s.pos[0] - 12) / 74))) * 60) - 1)
        if (i === 5) await snap('sprint')
      }
      console.log(mode, s)
      assert.equal(s.results.length, 1)
      assert.match(s.results[0][1], /Kaatumiset: 1/)
      assert.ok(s.pos[0] >= 100)
    } else {
      await snap(`${mode}-ready`)
      for (let i = 0; i < 3; i++) {
        await press('Space')
        const x = i === 1 ? (mode === 'high' ? 0.55 : 0.18) : i === 0 ? -0.75 : -0.28
        await p.evaluate((x) => {
          for (let j = 0; j < 390 && state().pos[0] < x; j++) step(1, false)
        }, x)
        if (i === 0) await snap(`${mode}-run`)
        await press('Space')
        await p.waitForFunction((j) => solves.length > j, i, { timeout: 4000 })
        await tick(mode === 'high' ? 62 : 45)
        if (i === 0) await snap(mode)
        let s = await tick(mode === 'high' ? 77 : 54)
        if (i === 0) await snap(`${mode}-land`)
        if (i !== 2) {
          s = await tick(32)
          await press('Space')
        }
      }
      const s = await tick(160),
        flights = await p.evaluate(() => solves)
      console.log(mode, s.results, flights)
      assert.equal(s.results.length, 1)
      assert.equal(s.results[0][0], Math.max(...flights.map((f) => f.points)))
      assert.ok(flights[0].points > 0 && flights[2].points > flights[0].points)
      assert.equal(flights[1].foul, mode === 'high' ? 'Rima putosi' : 'Yliastuttu')
    }
    await p.evaluate(() => game.dispose())
  }
  assert.deepEqual(errors, [])
} finally {
  console.log('errors', errors)
  await browser.close()
}
