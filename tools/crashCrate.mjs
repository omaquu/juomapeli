// node tools/crashCrate.mjs — development-only test (no dist or broker required).
import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:5424/crashCrate.html'
const server = await createServer({
  server: { port: 5424, strictPort: true, host: '127.0.0.1', hmr: false, watch: null },
  cacheDir: 'node_modules/.vite5424',
  optimizeDeps: { entries: ['crashCrate.html'], include: ['three', '@dimforge/rapier3d-compat'] },
})
const errors = []
let browser
async function start(url, width = 1280, height = 720) {
  const context = await browser.newContext({ viewport: { width, height } }),
    p = await context.newPage()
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
  await p.addInitScript(() => {
    const W = Worker
    window.workers = 0
    window.trace = []
    window.audio = 0
    const osc = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () {
      window.audio++
      return osc.call(this)
    }
    window.Worker = class extends W {
      constructor(...args) {
        super(...args)
        if (!String(args[0]).includes('crashCrate')) return
        window.workers++
        this.addEventListener('message', (e) => {
          window.trace.push(e.data.state)
        })
      }
    }
  })
  await p.goto(base + url)
  await p.waitForFunction(() => window.game)
  return p
}
async function snap(p, id) {
  await p.screenshot({ path: `qa/crashCrate-${id}.jpg`, quality: 92 })
}
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
  const p = await start('?custom')
  await p.waitForFunction(
    () => trace.length > 2 && scene.getObjectByName('Pullot').count === 96 && renderer.info.render.calls > 0,
  )
  await p.keyboard.down('w')
  await snap(p, 'start')
  await p.waitForFunction(() => trace.at(-1)?.[0] >= 70)
  await snap(p, 'impact')
  await p.keyboard.up('w')
  await p.keyboard.down('s')
  await p.keyboard.down('Space')
  await p.waitForFunction(() => qa.results.length > 0)
  const solo = await p.evaluate(() => ({
    n: workers,
    frames: trace.length,
    r: qa.results,
    count: qa.finish,
    hit: trace.at(-1)[4],
    breaks: trace.at(-1)[3],
    clinks: trace.at(-1)[2],
    audio,
    props: [...new Set(scene.children.filter((c) => c.name.startsWith('Este')).map((c) => c.name))],
    calls: renderer.info.render.calls,
  }))
  console.log('solo', solo)
  assert.equal(solo.n, 1)
  assert.equal(solo.count, 1)
  assert.equal(solo.props.length, 6)
  assert(solo.audio && solo.hit && solo.breaks && solo.clinks)
  assert.match(solo.r[0][0].detail, /Putosi/)
  await p.evaluate(() => closeGame())
  await p.context().close()
  // Use two isolated pages and the application's DerbyChannel codec. Only
  // the peer transport is replaced, by a Playwright message bridge.
  const participants = []
  for (const i of [1, 0]) {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 660 } })
    await ctx.exposeFunction('relay', ({ id, v }) =>
      participants[1 - i]?.evaluate(({ id, v }) => link.accept(id, v), { id, v }),
    )
    const page = await ctx.newPage()
    page.on('worker', () => {
      if (i === 1) errors.push('Follower created a worker')
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto(base + '?peer=' + i)
    await page.waitForFunction(() => window.game)
    participants[i] = page
  }
  const [host, guest] = participants
  await guest.waitForFunction(() => link.latest())
  await guest.keyboard.down('ArrowLeft')
  await guest.keyboard.down('Space')
  await host.keyboard.down('w')
  await host.waitForFunction(() => qa.frames.at(-1)[0] > 48)
  await guest.keyboard.up('ArrowLeft')
  await guest.keyboard.up('Space')
  await guest.keyboard.down('ArrowRight')
  await host.keyboard.up('w')
  await host.keyboard.down('s')
  await snap(guest, 'link')
  await Promise.all(participants.map((page) => page.waitForFunction(() => qa.results.length === 1)))
  await guest.waitForTimeout(300)
  const peers = await Promise.all(
    participants.map((page) =>
      page.evaluate(() => ({
        n: qa.frames.length,
        results: qa.results,
        finish: qa.finish,
        sent: qa.sent,
        keys: qa.keys,
        initial: qa.frames[0],
        last: qa.frames.at(-1) ?? link.latest(),
        minX: Math.min(...qa.frames.map((f) => f[189])),
      })),
    ),
  )
  const [h, g] = peers,
    hz = ((h.n - 1) * 60) / (h.last[0] - h.initial[0])
  console.log(
    'link',
    peers.map(({ initial, last, keys, ...rest }, i) => ({ ...rest, workers: participants[i].workers().length })),
    hz,
    h.last.length,
    h.results[0],
  )
  assert.equal(host.workers().length, 1)
  assert.equal(guest.workers().length, 0)
  assert.equal(g.n, 0)
  assert.equal(h.sent, 1)
  assert.equal(g.sent, 0)
  assert.equal(g.finish + h.finish, 0)
  assert.deepEqual(h.results, g.results)
  assert.equal(h.results[0].length, 2)
  assert.deepEqual(h.last, g.last)
  assert(g.keys.some((m) => m & 16))
  assert(h.minX < h.initial[189] - 3)
  assert(hz >= 10 && hz <= 15)
  assert(h.last.length <= 4096)
  for (const page of participants) await page.evaluate(() => closeGame())
  assert.deepEqual(errors, [])
  console.log('PASS solo + channel')
} finally {
  await browser?.close()
  await server.close()
}
