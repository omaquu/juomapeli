// Real launcher test. Run after the graphics button and studio have been integrated.
import { strict as assert } from 'node:assert'
import { chromium } from 'playwright'
const base = process.argv[2] || 'http://127.0.0.1:5417/?local'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11'] })
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
  errors = []
p.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(-1100))
  }
})
await p.routeWebSocket(
  (u) => u.searchParams.has('token'),
  () => {},
)
p.setDefaultTimeout(7500)
const ready = () => p.waitForFunction(() => window.game?.frames > 5, null, { timeout: 25000 })
const snap = async (name) => {
  await p.waitForTimeout(500)
  await p.screenshot({ path: `qa/luma-game-${name}.png` })
}
const size = async (width, height) => {
  await p.setViewportSize({ width, height })
  await p.waitForTimeout(180)
}
try {
  await p.goto(base)
  await ready()
  await snap('hub')
  await p.click('#options')
  await snap('settings')
  await p.click('[data-quality=low]')
  await p.click('#inkEnabled')
  await p.click('#fpsEnabled')
  await p.selectOption('#fpsLimit', '30')
  await p.locator('#animeLevel').press('Home')
  await p.click('#videoDone')
  await p.reload()
  await ready()
  await p.waitForTimeout(1200)
  assert.deepEqual(
    await p.evaluate(() => [
      game.stage.quality,
      game.stage.ink,
      game.stage.limit,
      document.querySelector('#animeLevel').value,
    ]),
    ['low', false, 30, '0'],
  )
  await p.keyboard.press('i')
  assert(await p.evaluate(() => game.stage.ink))
  await p.click('#options')
  await p.click('#videoReset')
  await size(390, 844)
  await snap('settings-phone')
  await p.keyboard.press('Escape')
  await p.click('#dress')
  await snap('body-phone')
  await p.click('#zoom')
  await snap('face-phone')
  await size(1280, 720)
  await snap('face')
  await p.click('#zoom')
  await snap('body')
  await p.click('#tab2')
  await p.selectOption('#hat', '9')
  await snap('hat')
  await p.selectOption('#hat', '0')
  await p.click('#tab0')
  await p.selectOption('#body', 'female')
  await p.click('#rotate')
  await snap('profile')
  await p.click('#rotate')
  await p.click('#stride')
  await snap('run')
  await size(844, 390)
  await snap('run-landscape')
  await size(1280, 720)
  await p.click('.closeSave')
  await p.waitForTimeout(250)
  assert(await p.evaluate(() => !game.stage.camera.view?.enabled))
  await p.keyboard.down('w')
  await p.waitForFunction(() => game.focus?.pose.z < -5.3)
  await p.keyboard.up('w')
  await snap('porch')
  await p.click('#dress')
  await snap('from-porch')
  assert.equal(await p.evaluate(() => game.stage.follow.z), 0)
  await p.click('.closeSave')
  await p.waitForTimeout(200)
  assert(await p.evaluate(() => game.stage.follow.z < -4))
  await p.click('#board')
  await p.click('[data-mode=beer]')
  await p.selectOption('#weather', 'storm')
  await p.click('#start')
  await p.waitForFunction(() => game.race.mode === 'beer' && game.stage.weather === 'storm' && !game.warm, null, {
    timeout: 20000,
  })
  await snap('storm')
  await p.click('#return')
  await p.waitForFunction(() => game.stage.weather === 'clear' && game.stage.cabin.root.visible)
  await snap('return')
  console.log('Launcher, settings, reload, ink, phone, orbit, porch, storm and return:', { errors })
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
