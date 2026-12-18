// Smoke-check the live dressing room without relying on fixed panel coordinates.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
try {
  const p = await browser.newPage({ viewport: { width: 1400, height: 850 } }),
    errors = new Set()
  p.on('pageerror', (e) => errors.add(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.add(m.text().slice(0, 200))
  })
  await p.routeWebSocket('**/*', () => {})
  p.setDefaultTimeout(7500)
  const isolated = process.argv.includes('--room')
  const capture = async (id, source) => {
    await p.waitForFunction(
      (source) =>
        (window.athlete ?? window.game?.actors.get('local')?.actor)?.root
          .getObjectByName('Kasvot')
          ?.userData.source.endsWith(source),
      source,
    )
    await p.waitForTimeout(420)
    await p.screenshot({ path: `qa/visage-${isolated ? 'room' : 'game'}${id}.jpg`, quality: 94 })
  }
  try {
    await p.goto(
      (process.env.TEST_SERVER || 'http://127.0.0.1:5412') + (isolated ? '/tools/visageRoom.html' : '/?local'),
    )
    if (!isolated) {
      await p.waitForFunction(() => window.game?.frames > 5)
      await p.click('#dress')
    }
    await p.click('#tab1')
    assert.equal(await p.locator('#makeup option').count(), 8)
    await capture('', '.glb')
    await p.selectOption('#body', 'female')
    await p.click('#tab2')
    await p.selectOption('#hair', '1')
    await p.click('#tab1')
    await p.selectOption('#makeup', '3')
    await p.fill('#lipColor', '#b81845')
    await p.fill('#makeupColor', '#762686')
    await capture('-f', '.fbx')
    await p.click('#tab5')
    await p.selectOption('#emotion', 'smile')
    await p.waitForFunction(
      () =>
        (window.athlete ?? game.actors.get('local').actor).root.getObjectByName('Kasvot').userData
          .expression === 'smile',
    )
    await capture('-smile', '.fbx')
    assert.equal(errors.size, 0)
  } finally {
    console.log([...errors])
  }
} finally {
  await browser.close()
}
