// With the dev server running: node tools/luma.mjs [http://127.0.0.1:5417]
import { strict as assert } from 'node:assert'
import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
const base = process.argv[2] || 'http://127.0.0.1:5417'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11'] })
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } }),
  errors = [],
  warnings = [],
  report = { errors, warnings }
p.on('pageerror', (e) => {
  console.error(e)
  errors.push(e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(-1100))
  }
  if (m.type() === 'warning') warnings.push(m.text().slice(0, 200))
})
// Keep the fixed A/B frame across Vite reloads while other parts are edited.
await p.routeWebSocket(
  (url) => url.searchParams.has('token'),
  () => {},
)
const ready = () => p.waitForFunction(() => window.stage, null, { timeout: 25000 })
const snap = async (name, extra = {}) => {
  await p.evaluate((extra) => render(extra), extra)
  await p.screenshot({ path: `qa/luma-${name}.png` })
}
const size = async (width, height) => {
  await p.setViewportSize({ width, height })
  await p.waitForTimeout(100)
  await p.evaluate(() => render())
}
const open = async () => {
  await p.click('#options')
  await p.waitForSelector('#graphics[open]')
}
const close = async () => {
  await p.keyboard.press('Escape')
  await p.waitForSelector('#graphics[open]', { state: 'detached' })
}
const level = async (key) => {
  await open()
  await p.locator('#animeLevel').press(key)
  await close()
}
const current = () =>
  p.evaluate(() => ({
    ink: stage.ink,
    cel: animeAmount.value,
    quality: stage.quality,
    limit: stage.limit,
    fps: !document.querySelector('#fpsMeter').hidden,
  }))
try {
  await p.goto(base + '/tools/luma.html')
  await ready()
  report.gpu = await p.evaluate(() => {
    const gl = stage.renderer.getContext(),
      dbg = gl.getExtension('WEBGL_debug_renderer_info')
    return dbg && gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
  })
  await snap('cabin')
  await p.evaluate(() => {
    input.angle = -0.93
    input.pitch = 0.18
  })
  await snap('window')
  await p.evaluate(() => {
    input.angle = 0
    input.pitch = 0
  })
  await snap('terrace', { z: -5.5 })
  await snap('cabin-return', { z: 0 })
  for (const k of ['Home', 'End']) {
    await level(k)
    const n = k === 'Home' ? 0 : 100
    assert.equal((await current()).cel, n / 100)
    await snap('cel-' + n, { edit: true, face: false, yaw: -0.35, female: false })
    await snap('face-' + n, { face: true })
    await snap('fbx-' + n, { face: false, female: true, yaw: 1.04 })
  }
  await p.evaluate(() => render({ edit: false, female: false, yaw: 0 }))
  await open()
  for (const [w, h] of [
    [1280, 720],
    [390, 844],
    [844, 390],
    [320, 568],
  ]) {
    await size(w, h)
    assert(
      await p
        .locator('#graphics')
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1 && d.getBoundingClientRect().right <= innerWidth + 1),
    )
    await snap('settings-' + w)
  }
  await size(1280, 720)
  report.quality = []
  for (const quality of ['high', 'medium', 'low']) {
    await p.click(`[data-quality=${quality}]`)
    const state = await p.evaluate(() => {
      render()
      const r = stage.renderer
      return {
        width: r.domElement.width,
        shadow: stage.sunlight.shadow.map.width,
        calls: r.info.render.calls,
        triangles: r.info.render.triangles,
      }
    })
    report.quality.push(state)
  }
  assert.deepEqual(
    report.quality.map((s) => s.shadow),
    [3072, 2048, 1024],
  )
  await p.click('#fpsEnabled')
  await p.click('#inkEnabled')
  await p.selectOption('#fpsLimit', '30')
  await p.click('#videoDone')
  const saved = await current()
  assert.deepEqual(saved, { ink: false, cel: 1, quality: 'low', limit: 30, fps: true })
  await p.reload()
  await ready()
  assert.deepEqual(await current(), saved)
  await p.keyboard.press('i')
  assert.equal((await current()).ink, true)
  report.cadence = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const r = stage.renderer,
          t0 = performance.now()
        let changes = 0,
          callbacks = 0
        const frame = () => {
          const last = r.info.render.frame
          stage.draw(0.016, 1, 1)
          if (last !== r.info.render.frame) changes++
          callbacks++
          const dt = performance.now() - t0
          if (dt < 2500) requestAnimationFrame(frame)
          else
            resolve({
              callbacks,
              changes,
              fps: (1000 * changes) / dt,
              label: document.querySelector('#fpsMeter').textContent,
            })
        }
        requestAnimationFrame(frame)
      }),
  )
  assert(report.cadence.changes > 0 && report.cadence.fps < 32)
  await open()
  await p.click('#videoReset')
  await close()
  assert.deepEqual(await current(), { ink: true, cel: 0.78, quality: 'medium', limit: 0, fps: false })
  for (const sky of ['clear', 'wind', 'rain', 'storm', 'snow'])
    await snap('race-' + sky, { race: true, sky, yaw: Math.PI })
  await snap('restored', { race: false, sky: 'clear', yaw: 0 })
  report.key = await p.evaluate(() => {
    const r = stage.renderer,
      key = stage.sunlight
    const programs = r.info.programs.length
    animeAmount.value = 0
    render()
    animeAmount.value = 1
    render()
    const after = r.info.programs.length
    key.visible = false
    render()
    key.visible = true
    render()
    return { programs, after, gl: r.getContext().getError() }
  })
  assert.equal(report.key.programs, report.key.after)
  assert.equal(report.key.gl, 0)
  report.stock = await p.evaluate(() => window.compareStock())
  assert.equal(report.stock.off, 0)
  assert(report.stock.on > 1000)
  assert.equal(
    await p.evaluate(
      () =>
        stage.scene.overrideMaterial === null &&
        stage.camera.layers.mask === 1 &&
        stage.renderer.getRenderTarget() === null,
    ),
    true,
  )
  assert.equal(errors.length, 0)
  console.log(report)
  await writeFile('qa/luma-report.json', JSON.stringify(report, null, 2))
} finally {
  await browser.close()
}
