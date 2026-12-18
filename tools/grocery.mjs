import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
const errors = []
try {
  await mkdir('qa/grocery', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1080, height: 760 } })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:5354/grocery.html')
  await page.waitForFunction(() => window.draw, undefined, { timeout: 10000 })
  const report = await page.evaluate(() =>
    window.bags.map((bag, i) => {
      const grip = bag.getObjectByName('paired-grip').geometry.attributes.position
      const apex = []
      for (let n = 0; n < grip.count; n++)
        if (Math.abs(grip.getX(n)) < 0.0001) apex.push([grip.getX(n), grip.getY(n), grip.getZ(n)])
      const center = [0, 1, 2].map(
        (j) => (Math.min(...apex.map((a) => a[j])) + Math.max(...apex.map((a) => a[j]))) / 2,
      )
      const finite = bag.children.every(({ geometry: g }) =>
        Object.values(g.attributes).every((a) => a.array.every(Number.isFinite)),
      )
      return {
        name: bag.name,
        bounds: window.bounds[i],
        center,
        finite,
        ...window.draw(-27, i ? 'tote' : 'paper', false),
      }
    }),
  )
  for (const b of report) {
    assert(b.finite && b.center.every((x) => Math.abs(x) < 0.00001))
    assert(b.calls > 0 && b.calls <= 6 && b.triangles < 4500 && !b.contextLost)
    assert(Math.abs(b.bounds.min.y + 0.53) < 0.001)
  }
  for (const [name, angle, tilt] of [
    ['pair', -27, 0.24],
    ['front', 0, 0],
    ['side', -90, 0.08],
    ['back', 180, 0.09],
    ['left', 90, 0.08],
    ['above', -28, 0.82],
  ]) {
    await page.evaluate(([a, t]) => window.draw(a, 'pair', true, t), [angle, tilt])
    await page.screenshot({ path: `qa/grocery/${name}.png` })
  }
  await page.setViewportSize({ width: 540, height: 660 })
  await page.evaluate(() => window.draw(-26, 'paper', true))
  await page.screenshot({ path: 'qa/grocery/paper.png' })
  assert.deepEqual(await page.evaluate(() => window.bags.map((b) => b.visible)), [true, false])
  console.log({ report, errors })
  assert.deepEqual(errors, [])
  await writeFile('qa/grocery/measurements.json', JSON.stringify(report, null, 2))
} finally {
  await browser.close()
}
