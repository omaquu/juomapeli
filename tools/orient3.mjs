import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
await mkdir('qa/orient3', { recursive: true })
const server = await createServer({
  server: { host: '127.0.0.1', port: 5512, strictPort: true, hmr: false, watch: null },
  cacheDir: 'node_modules/.vite5512',
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
    errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text())
    }
  })
  await page.goto('http://127.0.0.1:5512/orient3.html?manual')
  await page.waitForFunction(() => window.step !== undefined)
  const shot = async (label) => page.screenshot({ path: `qa/orient3/${label}.jpg`, quality: 92 })
  const move = async (keys, n, draw = true) => {
    for (const k of keys) await page.keyboard.down(k)
    const s = await page.evaluate(([n, draw]) => step(n, draw), [n, draw])
    for (const k of keys) await page.keyboard.up(k)
    assert(Number.isFinite(s.ui.ratio) && s.ui.ratio >= 0 && s.ui.ratio <= 1)
    return s
  }
  const reset = async (field, weather = 'clear') => page.evaluate(([field, weather]) => start(field, weather), [field, weather])
  const preset = await page.evaluate(() => sample)
  const chart = () => page.evaluate(() => window.chart())
  let s = await move([], 2)
  assert.deepEqual(s.p, [0, 0, 17])
  assert.deepEqual(s.target, [0, 0, 5])
  assert.match(s.ui.title, /1\/3/)
  assert(s.calls > 0 && s.map > 0)
  assert.equal(s.bottle, false)
  assert.match(s.ui.title, /0°.*12 m/)
  assert.match(s.ui.detail, /pohjoiseen/)
  assert.match(s.ui.detail, /tynnyri|tukista|aidasta/iu)
  assert.equal(s.flags, 0)
  assert.equal(s.targetVisible, false)
  const startTitle = s.ui.title
  const firstMap = await chart()
  await shot('start')
  // The target may change, but with identical terrain the paper map must not.
  const alt = structuredClone(preset)
  ;[alt.controls[0], alt.controls[1]] = [alt.controls[1], alt.controls[0]]
  const reversed = await reset(alt)
  assert.notDeepEqual(reversed.target, s.target)
  assert.equal(await chart() === firstMap, true, 'kartta paljastaa rastijärjestyksen')
  await reset(preset)
  s = await move(['w', 'Shift'], 65)
  assert(s.p[2] > 9 && s.p[2] < 10, 'aidan törmäys')
  assert.match(s.ui.title, /1\/3/, 'väärä leima')
  assert.equal(s.flags, 1)
  assert.equal(s.ui.title, startTitle)
  assert.equal(s.ui.ratio, 0)
  await shot('fence')
  console.log('Aita ja väärä rasti', s.p, s.ui.title)
  const around = async (key, frames) => {
    await move(['d'], 28, false)
    await move([key], frames, false)
    return move(['a'], 28)
  }
  s = await around('w', 51)
  assert.deepEqual(s.target, [0, 0, 12])
  assert.match(s.ui.title, /2\/3/)
  assert.match(s.ui.title, /180°.*7 m/)
  assert.match(s.ui.detail, /etelään/)
  assert.equal(s.ui.ratio, 0.25)
  const close = await move(['m'], 12)
  assert(close.map > s.map)
  assert.match(close.hint, /Rastilta 1 nyt.*Viivaimen väli 10 m/)
  await shot('map')
  s = await around('s', 79)
  assert.deepEqual(s.target, [0, 0, -5])
  assert.match(s.ui.title, /3\/3/)
  assert.equal(s.bottle, false)
  await around('w', 79)
  s = await move(['w'], 112)
  assert.match(s.ui.title, /Pullo/)
  assert.notDeepEqual(s.target, [0, 0, -5])
  assert.equal(s.bottle, true)
  await shot('goal')
  s = await move(['Space'], 1)
  assert.equal(s.results.length, 0)
  s = await move(['w'], 111)
  assert.match(s.ui.title, /poimi pullo/)
  await shot('bottle')
  await move(['Space'], 1)
  s = await move(['Space'], 4)
  assert.equal(s.results.length, 1)
  assert.equal(s.ui.ratio, 1)
  assert.match(s.results[0][1], /Pullo löytyi · 3\/3/)
  console.log('Oma rata', s.results)
  for (const [season, view, weather] of [
    ['spring', 'meadow', 'rain'],
    ['summer', 'forest', 'wind'],
    ['autumn', 'lake', 'storm'],
    ['winter', 'fell', 'snow'],
  ]) {
    await reset({ ...preset, season, view }, weather)
    s = await move(['w'], 30)
    await shot(season)
    assert.deepEqual(s.target, [0, 0, 5])
    assert(s.calls > 0)
    console.log(season, view, weather, s.calls)
  }
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(() => document.querySelector('canvas').width === innerWidth)
    await move([], 2)
    await shot('size' + width)
    await move(['m'], 2)
    await shot('map' + width)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.waitForFunction(() => document.querySelector('canvas').width === innerWidth)
  await reset({
    ...preset,
    radius: 80,
    controls: Array.from({ length: 20 }, (_, i) => ({ x: i % 2 ? 78 : -78, z: 60 - i * 7 })),
    dots: Array.from({ length: 128 }, (_, i) => ({ kind: 'barrel', x: i - 64, z: 0 })),
  })
  s = await move([], 3)
  assert.match(s.ui.title, /1\/20/)
  assert.deepEqual(s.p, [0, 0, 77])
  await shot('large')
  const base = await reset(undefined),
    other = await reset({ ...preset, use: 'derby' })
  assert.deepEqual(base.target, other.target)
  assert.deepEqual(base.p, [0, 0, 0])
  assert.match(base.ui.title, /1\/2/)
  s = await reset(undefined)
  await shot('default')
  // Deliberately move on a wrong bearing and back. The target must not steer the runner.
  const baseline = s.ui.title
  s = await move(['z'], 1, false)
  assert.equal(s.compass.dial, 359)
  s = await move(['x'], 1, false)
  assert.equal(s.compass.dial, 0)
  s = await move(['f'], 25)
  assert(Math.abs(s.p[0]) < 0.001 && s.p[2] < -2)
  assert.equal(s.ui.title, baseline)
  assert.equal(s.ui.ratio, 0)
  s = await move(['ArrowDown'], 25)
  assert(Math.hypot(...s.p) < 0.001)
  // Navigate with just the printed clues; no quest-target, teleport or automatic steering.
  const turn = async (goal) => {
    let delta = (goal - s.compass.dial + 540) % 360 - 180
    const key = delta < 0 ? 'z' : 'x'
    if (Math.abs(delta) > 15) s = await move([key], Math.round((Math.abs(delta) - 6) / 1.5) + 10, false)
    for (let i=0; i<20 && s.compass.dial!==goal; i++) {
      delta = (goal - s.compass.dial + 540) % 360 - 180
      s = await move([delta < 0 ? 'z' : 'x'], 1, false)
    }
    assert.equal(s.compass.dial, goal)
  }
  for (let i = 0; i < 3; i++) {
    const title = s.ui.title
    const [,degrees,metres] = title.match(/(\d+)°.*?(\d+) m/)
    console.log(title,s.ui.detail)
    await turn(Number(degrees))
    assert.equal(s.ui.title,title)
    s = await move(['f'], Math.round(Number(metres)*60 / 5.35))
    assert.equal(s.compass.dial, Number(degrees))
    if(!i)await shot('leima')
  }
  assert.match(s.ui.title, /poimi pullo/)
  s = await move(['Space'], 1)
  assert.match(s.results[0][1], /Pullo löytyi · 2\/2/)
  console.log('Oletusrata', s.results)
  await reset(undefined)
  s = await move([], 4570)
  assert.equal(s.results.length, 1)
  assert.match(s.results[0][1], /Aika loppui/)
  assert.deepEqual(errors, [])
  console.log('Aikaraja', s.results, 'Virheet', errors)
} finally {
  await browser?.close()
  await server.close()
}