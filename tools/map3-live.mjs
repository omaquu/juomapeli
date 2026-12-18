import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright'
const vite = await createServer({
  server: { host: '127.0.0.1', port: 5421, strictPort: true, hmr: false, watch: null },
  cacheDir: 'node_modules/.vite5421',
  optimizeDeps: { entries: ['index.html'] },
})
await vite.listen()
let browser
try {
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1366, height: 810 } }),
    errors = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  page.setDefaultTimeout(25000)
  await page.goto('http://127.0.0.1:5421/?local')
  await page.waitForFunction(() => window.game?.frames > 5)
  const click = (id) => page.click('#' + id),
    code = () => page.inputValue('#mcode')
  await click('maps')
  await click('wnew')
  await page.selectOption('#mweather', 'wind')
  await page.selectOption('#mseason', 'autumn')
  for (const use of ['track', 'hunt', 'crate', 'derby']) {
    if (use === 'track') await page.locator('#msections button').nth(1).click()
    else await page.selectOption('#muse', use)
    const at = async (a, b) => {
      const box = await page.locator('#mfield').boundingBox()
      await page.mouse.click(box.x + a * box.width, box.y + b * box.height)
    }
    if (use === 'hunt') {
      await click('brush-control')
      await at(0.31, 0.43)
      await at(0.63, 0.24)
    }
    if (use === 'track') {
      await click('brush-check')
      await at(0.38, 0.5)
    }
    await click('brush-rock')
    await at(0.6, 0.64)
    await click('brush-bale')
    await at(0.44, 0.35)
    const saved = await code()
    await click('testMap')
    await page.waitForFunction(
      (use) =>
        game.race.meet?.event === (use === 'track' ? 'solo' : use) && (use === 'track' ? game.focus && !game.warm : game.festival.game),
      use,
    )
    assert.equal(await page.evaluate(() => game.race.map), saved)
    assert.equal(await page.evaluate(() => game.race.meet.weather), 'wind')
    if (use === 'track') assert.equal(await page.evaluate(() => game.course.field.dots.length), 2)
    await page.waitForTimeout(650)
    await page.screenshot({ path: `qa/map3-live-${use}.jpg`, quality: 92 })
    await click('return')
    await page.waitForSelector('#mapEditor[open]')
    assert.equal(await code(), saved)
    console.log('PASS live + return:', use, saved.length)
  }
  await click('pinMap')
  await click('wplay')
  await page.waitForSelector('#events[open]')
  assert.equal(await page.evaluate(() => game.lobby.choose.event), 'derby')
  assert.equal(await page.inputValue('#weather'), 'wind')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await vite.close()
}
