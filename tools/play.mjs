import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
const base = process.env.URL || 'http://127.0.0.1:5276/?local'
export const errors = []
export const browser = await chromium.launch({
  channel: 'chromium',
  args: [
    '--enable-gpu',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
export async function page(w = 1280, h = 720) {
  const c = await browser.newContext({ viewport: { width: w, height: h } }),
    p = await c.newPage()
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.stack?.slice(0, 600))
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    if (['warning', 'error', 'info'].includes(m.type())) console.log(m.type(), m.text().slice(-1250))
  })
  p.on('worker', (w) => console.log('worker', w.url()))
  p.on('websocket', (ws) => ws.on('socketerror', (e) => errors.push(String(e))))
  await p.goto(base)
  await p.waitForFunction(() => window.game?.frames > 5, null, { timeout: 16000 })
  assert(await p.evaluate(() => crossOriginIsolated))
  return p
}
export const snap = async (p, id) => {
  await p.waitForTimeout(380)
  await p.screenshot({ path: `qa/${id}.jpg`, quality: 92 })
}
export async function start(p, mode) {
  await p.click('#board')
  await p.click(`[data-mode=${mode}]`)
  await p.click('#start')
  await p.waitForFunction((m) => game.race.mode === m && game.focus && !game.warm && game.player.frame, mode)
}
export const stats = (p) =>
  p.evaluate(() => {
    const r = game.stage.renderer,
      gl = r.getContext(),
      e = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      renderer: e && gl.getParameter(e.UNMASKED_RENDERER_WEBGL),
      fps: game.fps,
      calls: r.info.render.calls,
      tris: r.info.render.triangles,
      memory: r.info.memory,
      pose: game.focus?.pose,
    }
  })
