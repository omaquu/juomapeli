import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('qa/quests', { recursive: true })
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
const errors = []
try {
  const p = await browser.newPage({ viewport: { width: 1152, height: 648 } })
  // Other concurrently edited prototype pages can trigger a full Vite reload mid-run.
  await p.route('**/@vite/client', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: 'export const createHotContext=()=>({accept(){},dispose(){},on(){}})',
    }),
  )
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text())
      errors.push(m.text())
    }
  })
  for (const id of process.argv.length > 2 ? process.argv.slice(2) : ['theft', 'maze', 'hunt', 'dive']) {
    const snap = async (label) => p.screenshot({ path: `qa/quests/${id}-${label}.jpg`, quality: 92 })
    const move = async (keys, frames, draw = true) => {
      for (const k of keys) await p.keyboard.down(k)
      const s = await p.evaluate(([n, d]) => window.step(n, d), [frames, draw])
      for (const k of keys) await p.keyboard.up(k)
      return s
    }
    await p.goto(`${process.env.TEST_SERVER||'http://127.0.0.1:5329'}/quests.html?manual&game=${id}${id === 'theft' || id === 'hunt' ? '&male' : ''}`)
    await p.waitForFunction(() => window.step, undefined, { timeout: 15000 })
    let s = await move([], 10)
    assert(s.calls > 0 && s.ui.title && s.ui.hint && s.player)
    await snap('start')
    const start = s.player
    if (id === 'maze') {
      s = await move([], 45)
      await snap('sip')
      s = await move([], 65)
    }
    s = await move(['w'], 40)
    assert(s.player[2] < start[2] - 0.5, `${id} forward`)
    console.log(id, s)
    await snap('moving')
    const step = async (keys, n, draw = false) => (s = await move(keys, n, draw))
    const go = async (x, z, rate, eps = 0.38) => {
      for (let j = 0; j < 90 && !s.results.length; j++) {
        const dx = x - s.player[0],
          dz = z - s.player[2],
          d = Math.hypot(dx, dz)
        if (d < eps) return
        const keys = []
        if (Math.abs(dx) > Math.min(0.33, d * 0.5)) keys.push(dx > 0 ? 'd' : 'a')
        if (Math.abs(dz) > Math.min(0.33, d * 0.5)) keys.push(dz > 0 ? 's' : 'w')
        await step(keys, Math.max(2, Math.min(16, Math.floor((d * 48) / rate))))
      }
    }
    if (id === 'maze') {
      await step(['w'], 135, true)
      await snap('route')
      await step(['w'], 600, true)
      assert.match(s.results[0][1], /kaatunutta/)
    } else if (id === 'hunt') {
      for (let i = 0; i < 3; i++) {
        const [x, , z] = s.target
        await go(x, z, 5.35, 1)
        await step([], 1, true)
        await snap(`spot${i}`)
      }
      await step(['Space'], 1, true)
      assert.match(s.results[0][1], /Pullo löytyi/)
    } else if (id === 'dive') {
      await step(['q', 'w'], 145, true)
      await snap('bottom')
      assert(s.player[1] < 1)
      await go(s.target[0], s.target[2], 4.35, 1.15)
      await step([], 4, true)
      await snap('bottle')
      await step(['Space'], 1, true)
      assert.match(s.ui.title, /Pullo mukana/)
      await step(['e'], 170, true)
      assert.match(s.results[0][1], /pinnalla/)
    } else {
      await go(0, -12.7, 5.35)
      await go(4, -13, 5.35)
      await step([], 1, true)
      await snap('crate')
      await step(['Space'], 1, true)
      assert.match(s.ui.hint, /puomit/)
      await step(['w'], 119, true)
      await snap('chase')
      await step(['w'], 586, true)
      assert.match(s.results[0][1], /Karkuun/)
    }
    console.log('finish', id, s.results)
    assert.equal(s.results.length, 1, `${id} not finished`)
    assert(s.results[0][0] > 0 && s.results[0][1].length)
    await snap('finish')
    assert.equal((await move([], 60)).results.length, 1)
    await p.evaluate(() => game.dispose())
    await p.goto(`${process.env.TEST_SERVER||'http://127.0.0.1:5329'}/quests.html?manual&game=${id}&seed=21&male`)
    await p.waitForFunction(() => typeof window.step === 'function')
    s = await move([], 4)
    if (id === 'theft') {
      await step(['Shift', 'ArrowUp'], 310)
      assert.match(s.ui.detail, /melu 0 %/)
      await go(4, -13, 5.35)
      await step(['Space'], 1)
      await step([], 100, true)
      assert.match(s.results[0][1], /Poliisi sai kiinni/)
    } else if (id === 'dive') {
      await step(['q'], 1260, true)
      assert.match(s.results[0][1], /Ilma loppui/)
    } else {
      await step([], 4570, true)
      assert.match(s.results[0][1], /Aika loppui/)
    }
    console.log('failure check', id, s.results)
    assert.equal(s.results.length, 1)
    assert(s.results[0][0] >= 0)
    await snap('timeout')
    await p.evaluate(() => game.dispose())
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}