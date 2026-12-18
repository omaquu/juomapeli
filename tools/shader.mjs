import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, reducedMotion: width === 390 ? 'reduce' : 'no-preference' })
    const errors = []
    p.on('console', (m) => {
      if (['warning', 'error'].includes(m.type())) errors.push(m.text())
    })
    p.on('pageerror', (e) => errors.push(e.message))
    await p.goto('http://127.0.0.1:5328/compare.html')
    await p.waitForFunction(() => document.querySelector('output').value === '0.74', null, { timeout: 5000 })
    assert(
      await p.evaluate(
        () => !!document.querySelector('canvas').getContext('webgl2') && document.documentElement.scrollWidth <= innerWidth,
      ),
    )
    await p.screenshot({ path: `qa/shader-${width}.png` })
    const shot = () => p.locator('canvas').screenshot()
    const first = await shot()
    await p.keyboard.press('Tab')
    assert(await p.evaluate(() => document.activeElement.matches('input:focus-visible')))
    for (const i of [0, 1, 2]) {
      await p.locator('input').nth(i).press('Home')
      if (i === 1) await p.locator('canvas').screenshot({ path: `qa/plain-${width}.png` })
      const next = await shot()
      assert(!first.equals(next))
    }
    await p.locator('input').nth(2).press('End')
    await p.click('button')
    await p.waitForTimeout(100)
    assert(first.equals(await shot()))
    console.log(width, await p.title(), errors)
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await browser.close()
}
