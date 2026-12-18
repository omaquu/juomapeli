import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chromium',
  args: [
    '--enable-gpu',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors = []
async function play(s) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.log(err.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const snap = (name) => page.screenshot({ path: `qa/sports-${s}-${name}.jpg`, quality: 92 })
  let worker = false
  page.on('worker', () => (worker = true))
  // Ignore Vite HMR from other tasks editing this working tree mid-match.
  await page.routeWebSocket('ws://127.0.0.1:5351/**', () => {})
  await page.goto(`${process.env.TEST_SERVER||'http://127.0.0.1:5329'}/sports.html?s=${s}&quick`)
  await page.waitForFunction(() => window.hud?.frames > 5)
  await snap('aim')
  if (s === 'throw') {
    await page.keyboard.down('ArrowUp')
    await page.waitForTimeout(170)
    await page.keyboard.up('ArrowUp')
  }
  for (let shot = 0; shot < 10; shot++) {
    if (s === 'curl' && shot === 1) {
      await page.keyboard.down('ArrowLeft')
      await page.waitForTimeout(180)
      await page.keyboard.up('ArrowLeft')
    }
    await page.keyboard.down('Space')
    const target = { pins: 0.68, bowling: 0.88, throw: 0.96, curl: 0.65 }[s]
    await page.waitForFunction((n) => hud.detail.startsWith('Vapauta') && hud.power >= n, target, { timeout: 5000 })
    await page.keyboard.up('Space')
    await page.waitForFunction(() => !hud.detail.startsWith('Vapauta'), null, { timeout: 5000 })
    if (!shot) {
      await page.waitForTimeout(220)
      await snap('motion')
    }
    await page.waitForFunction(() => hud.done.length || hud.detail.startsWith('Lataa'), null, { timeout: 9000 })
    const info = await page.evaluate(() => hud)
    console.log(s, shot + 1, info.title, info.done)
    if (info.done.length) break
  }
  const final = await page.evaluate(() => {
    game.update(1)
    game.dispose()
    renderer.render(scene, arena.camera)
    return { done: hud.done, remaining: scene.children.length, memory: { ...renderer.info.memory } }
  })
  console.log('FINAL', s, JSON.stringify(final))
  assert(worker)
  assert.equal(final.done.length, 1)
  assert.equal(final.remaining, 0)
  assert.equal(final.memory.geometries, 0)
  assert(final.done[0].points > 0 && final.done[0].points <= { pins: 50, bowling: 20, throw: 61, curl: 30 }[s])
  await page.close()
}
try {
  await Promise.all((process.argv.length > 2 ? process.argv.slice(2) : ['pins', 'bowling', 'throw', 'curl']).map(play))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}