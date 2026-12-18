import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { createServer } from 'vite'
const v = await createServer({
  server: { host: '127.0.0.1', port: 5421, strictPort: true, hmr: false, watch: null },
  cacheDir: 'node_modules/.vite5421',
  optimizeDeps: { entries: ['tools/map3.html'] },
})
await v.listen()
let browser
try {
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
  const p = await browser.newPage({ viewport: { width: 1366, height: 810 }, hasTouch: true }),
    errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  p.setDefaultTimeout(7500)
  await p.goto('http://127.0.0.1:5421/tools/map3.html')
  await p.waitForFunction(() => window.wall)
  const click = (id) => p.click('#' + id),
    code = () => p.inputValue('#mcode'),
    plan = () => p.evaluate(() => decode(document.querySelector('#mcode').value)),
    snap = async (name) => {
      await p.waitForTimeout(300)
      await p.screenshot({ path: 'qa/map3-' + name + '.png' })
    }
  const draw = async () => {
    const { x, y, width: w, height: h } = await p.locator('#mapCanvas .upper-canvas').boundingBox()
    await p.mouse.move(x + 0.08 * w, y + 0.5 * h)
    await p.mouse.down()
    for (const [a, b] of [
      [0.28, 0.72],
      [0.6, 0.24],
      [0.9, 0.68],
    ])
      await p.mouse.move(x + a * w, y + b * h, { steps: 10 })
    await p.mouse.up()
  }
  await click('maps')
  await click('wnew')
  assert.match(await code(), /^K3\./)
  const first = await code()
  await draw()
  assert.notEqual(first, await code())
  const line = await plan()
  assert(new Set(line.parts.map((i) => i.offset)).size > 2)
  await click('mextend')
  assert.deepEqual((await plan()).parts.slice(0, -1), line.parts)
  await click('undoMap')
  assert.deepEqual(await plan(), line)
  await click('redoMap')
  await p.selectOption('#mseason', 'autumn')
  await p.selectOption('#mweather', 'wind')
  await p.selectOption('#mviewType', 'fell')
  await p.locator('#mpalette button').nth(3).click()
  await click('mfit')
  await snap('track')
  await p.locator('#msections button').nth(1).click()
  const at = async (a, b) => {
    const box = await p.locator('#mfield').boundingBox()
    await p.touchscreen.tap(box.x + a * box.width, box.y + b * box.height)
  }
  await click('brush-rock')
  await at(0.52, 0.63)
  let plan1 = await plan()
  assert.equal(plan1.dots.length, 1)
  assert(plan1.dots[0].z < -20 && plan1.dots[0].z > -40)
  await click('brush-check')
  await at(0.72, 0.5)
  await at(0.27, 0.5)
  let points = (await plan()).checks
  assert(points.length === 2 && points[0] < points[1])
  await snap('section')
  await click('brush-move')
  const field = await p.locator('#mfield').boundingBox()
  await p.mouse.move(field.x + 0.52 * field.width, field.y + 0.63 * field.height)
  await p.mouse.down()
  await p.mouse.move(field.x + 0.4 * field.width, field.y + 0.35 * field.height, { steps: 5 })
  await p.mouse.up()
  assert((await plan()).dots[0].x < 0)
  await click('undoMap')
  assert.deepEqual((await plan()).dots, plan1.dots)
  await click('brush-erase')
  await at(0.52, 0.63)
  assert.equal((await plan()).dots.length, 0)
  await click('undoMap')
  const custom = await code()
  await click('pinMap')
  assert.equal(await p.evaluate(() => sent), custom)
  await click('wplay')
  assert.equal(await p.evaluate(() => used), 'track')
  assert.equal(await p.inputValue('#weather'), 'wind')
  await p.selectOption('#weather', 'storm')
  await click('selectMap')
  await p.evaluate(() => wall.refresh())
  assert.equal(await p.inputValue('#weather'), 'storm')
  await p.reload()
  await p.waitForFunction(() => window.wall)
  await click('maps')
  await click('wresume')
  assert.equal(await code(), custom)
  for (const mode of ['hunt', 'derby', 'crate']) {
    await p.selectOption('#muse', mode)
    assert.equal((await plan()).use, mode)
    assert(!(await plan()).checks)
    if (mode === 'hunt') {
      await click('brush-control')
      await at(0.28, 0.62)
      await at(0.68, 0.53)
      await at(0.44, 0.19)
      const controls = (await plan()).controls
      assert.equal(controls.length, 3)
      await p.locator('#mpoints button[aria-label^="Aikaista"]').first().click()
      assert.deepEqual((await plan()).controls[0], controls[1])
      await click('undoMap')
    } else {
      await click('brush-rock')
      await at(0.51, 0.09)
      assert(!(await plan()).dots?.length)
    }
    for (const [k, x, y] of [
      ['bale', 0.35, 0.55],
      ['rock', 0.63, 0.37],
      ['tires', 0.64, 0.58],
      ['log', 0.46, 0.34],
      ['fence', 0.48, 0.69],
      ['barrel', 0.5, 0.51],
    ]) {
      await click('brush-' + k)
      await at(x, y)
    }
    assert.equal((await plan()).dots.length, 6)
    await p.fill('#mradius', mode === 'hunt' ? '24' : mode === 'derby' ? '25' : '14')
    await p.locator('#mradius').blur()
    assert.equal((await plan()).radius, mode === 'hunt' ? 24 : mode === 'derby' ? 25 : 14)
    await snap(mode)
    await click('testMap')
    const test = await p.evaluate(() => trial)
    assert.equal(test.meet.event, mode)
    assert.equal(test.meet.weather, 'wind')
    assert.equal(test.ids.length, 1)
    await click('maps')
    await click('wresume')
    assert.equal(await code(), test.map)
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await snap('phone')
  await click('brush-rock')
  await at(0.56, 0.51)
  assert.equal((await plan()).dots.length, 7)
  await click('pinMap')
  await click('wplay')
  assert.equal(await p.evaluate(() => used), 'crate')
  await click('selectMap')
  await p.setViewportSize({ width: 1366, height: 810 })
  await snap('wall')
  await click('wedit')
  const legacy = await p.evaluate(() => wall.library.all[0])
  await p.fill('#mcode', legacy)
  await click('mimport')
  assert.equal(await code(), legacy)
  await click('undoMap')
  assert.equal((await plan()).use, 'crate')
  await click('redoMap')
  await click('mplus')
  await click('mfit')
  const rect = await p.locator('#mapCanvas .upper-canvas').boundingBox()
  const pos = await p.evaluate(() =>
    wall.editor.map.c
      .getObjects()
      .filter((o) => o.type === 'group')
      .map((o) => [o.left, o.top]),
  )
  await p.mouse.move(rect.x + pos[0][0], rect.y + pos[0][1])
  await p.mouse.down()
  await p.mouse.move(rect.x + pos[3][0], rect.y + pos[3][1], { steps: 10 })
  await p.mouse.up()
  await p.waitForTimeout(100)
  assert.equal((await plan()).parts[3].id, 1)
  await click('undoMap')
  assert.equal(await code(), legacy)
  await click('mpaint')
  await draw()
  assert.notEqual(legacy, await code())
  await click('mdupe')
  await click('mdel')
  await p.fill('#mname', 'Pihlajan lenkki')
  await p.locator('#mname').blur()
  const legacyEdit = await code()
  await p.fill('#mcode', legacyEdit + 'k')
  await click('mimport')
  assert.equal(await code(), legacyEdit)
  await p.setViewportSize({ width: 390, height: 844 })
  await snap('phone-track')
  assert(
    await p.locator('#msections button').evaluateAll((nodes) => nodes.every((el) => el.scrollWidth <= el.clientWidth + 1)),
    'overlapping section labels',
  )
  await p.locator('#msections button').last().click()
  await p.waitForSelector('#mfield', { state: 'visible' })
  await click('mback')
  await click('testMap')
  assert.equal(await p.evaluate(() => trial.mode), 'solo')
  assert.deepEqual(errors, [])
  console.log(
    'PASS Fabric drawing, extending, sections, touch, K2 import, drag and edit, resume, wall weather, four modes and network payloads',
  )
} finally {
  await browser?.close()
  await v.close()
}
