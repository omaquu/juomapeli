// Vite on port 5412. Render both real athletes, including moving socket, kit and hair.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa', { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage()
const errors = []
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
await page.routeWebSocket('**/*', () => {})
try {
  await page.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5412') + '/tools/visage.html')
  await page.waitForFunction(() => window.ready, null, { timeout: 15000 })
  const both = (fn) =>
    ['male', 'female'].flatMap((body) => fn(body).map((o) => ({ body, hair: body === 'male' ? 0 : 4, ...o })))
  const studio = { size: 490, cols: 3, cases: both(() => [0, 0.62, 1.44].map((yaw) => ({ yaw }))) }
  const sets = {
    studio,
    maps: {
      maps: true,
      size: 384,
      cols: 3,
      cases: both(() => Array.from({ length: 3 }, () => ({ hair: -1, makeup: 6 }))),
    },
    throat: {
      size: 315,
      cols: 4,
      cases: both(() =>
        [-1, 1].flatMap((headSize) =>
          [0, 0.8].map((yaw) => ({ yaw, headSize, pitch: -0.74, hair: -1, emotion: 'cry' })),
        ),
      ),
    },
    reactions: {
      size: 325,
      cols: 4,
      cases: both(() =>
        ['calm', 'smile', 'blush', 'sad', 'cry', 'panic', 'grit', 'blink'].map((emotion) => ({ emotion })),
      ),
    },
    styles: {
      size: 295,
      cols: 4,
      cases: both(() =>
        Array.from({ length: 8 }, (_, makeup) => ({
          makeup,
          eye: makeup % 6,
          makeupColor: ['#1b457c', '#be164a', '#5e2a99', '#2468ad'][makeup % 4],
          lipColor: ['#7c2650', '#be164a', '#d04b38', '#961146'][makeup % 4],
        })),
      ),
    },
    profiles: {
      size: 310,
      cols: 4,
      cases: both(() =>
        [-1, 1].flatMap((ext) =>
          [0, 0.65, 1.57, 3.14].map((yaw) => ({
            hair: -1,
            yaw,
            headSize: ext,
            faceWidth: ext,
            jaw: ext,
            cheeks: ext,
            speed: 5,
          })),
        ),
      ),
    },
    shape: {
      size: 260,
      cols: 4,
      cases: both(() =>
        [-1, 1].flatMap((ext) => ['headSize', 'faceWidth', 'cheeks', 'jaw'].map((k) => ({ [k]: ext }))),
      ),
    },
    depth: {
      size: 405,
      cols: 3,
      cases: both(() => [0, 0.65, 1].map((eyeDepth) => ({ eyeDepth, close: true }))),
    },
    auto: {
      size: 300,
      cols: 4,
      cases: both(() =>
        [
          { out: true },
          { finished: true },
          { broken: 1 },
          { boost: 1 },
          { down: true },
          { mud: true },
          { getup: 0.6 },
          { speed: 0 },
        ].map((pose) => ({ pose })),
      ),
    },
    motion: {
      size: 300,
      cols: 4,
      cases: both(() =>
        [-1, 1].flatMap((ext) =>
          [0, 0.73, 1.6, 3.11].map((yaw, i) => ({
            yaw,
            headSize: ext,
            faceWidth: -ext,
            jaw: ext,
            cheeks: -ext,
            speed: 6,
            hat: i % 2 ? 1 : 0,
            crawl: i > 1,
          })),
        ),
      ),
    },
  }
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(sets)) {
    const { png, ...stats } = await page.evaluate((opts) => window.draw(opts), sets[name])
    const cfg = sets[name]
    assert.deepEqual(
      stats.scales,
      cfg.cases.map((o) => (1 + (o.headSize ?? 0) * 0.1).toFixed(3)),
    )
    if (name === 'auto')
      assert.deepEqual(
        stats.emotions,
        both(() =>
          ['cry', 'smile', 'sad', 'blush', 'panic', 'grit', 'sad', 'calm'].map((state) => ({ state })),
        ).map((o) => o.state),
      )
    if (name === 'reactions')
      assert.deepEqual(
        stats.emotions,
        cfg.cases.map((o) => (o.emotion === 'blink' ? 'calm-blink' : o.emotion)),
      )
    if (name === 'depth')
      for (const i of [0, 3])
        assert(stats.depth[i] > stats.depth[i + 1] && stats.depth[i + 1] > stats.depth[i + 2])
    if (errors.length) throw Error(errors[0])
    console.log(
      name,
      cfg.cases.length,
      stats.pins,
      stats.gap,
      stats.memory,
      name === 'depth' ? stats.depth : '',
    )
    writeFileSync(`qa/visage-${name}.png`, Buffer.from(png, 'base64'))
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
