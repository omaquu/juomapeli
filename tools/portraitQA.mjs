import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const p = await browser.newPage()
await p.routeWebSocket('**/*', (ws) => {
  const server = ws.connectToServer()
  server.onMessage((data) => {
    if (!String(data).includes('full-reload')) ws.send(data)
  })
})
const errors = []
p.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.log(m.text().slice(0, 2000))
  }
})
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.stack)
})
try {
  await p.goto((process.env.TEST_SERVER||'http://127.0.0.1:5329')+'/portrait.html')
  await p.waitForFunction(() => window.count, null, { timeout: 10000 })
  const count = await p.evaluate(() => window.count)
  if (count !== 200) throw Error(`Expected 200, got ${count}`)
  const both = (fn) => [true, false].flatMap(fn)
  const requested = process.argv.slice(2)
  for (const name of requested.length ? requested : ['face', 'side', 'hats', 'state', 'all', 'male']) {
    const configs = {
      extreme: {
        size: 252,
        columns: 5,
        cases: both((female) =>
          [19, 80, 89, 90, 16].map((index, i) => ({
            female,
            index,
            hat: [1, 3, 4, 6, 9][i],
            yaw: 0.68,
            body: true,
          })),
        ),
      },
      studio: {
        size: 416,
        columns: 3,
        cases: both((female) =>
          [0, 0.62, 1.42].map((yaw, i) => ({
            female,
            index: female ? [4, 1, 29][i] : [0, 9, 0][i],
            color: female ? '#963a34' : '#442c3c',
            yaw,
            body: true,
          })),
        ),
      },
      close: {
        size: 436,
        columns: 3,
        cases: both((female) =>
          [0, 0.62, 1.51].map((yaw, i) => ({
            female,
            index: female ? [4, 14, 30][i] : [26, 0, 9][i],
            color: female ? '#985042' : '#523040',
            yaw,
            body: true,
          })),
        ),
      },
      neck: {
        size: 280,
        cases: both((female) =>
          [0, 0.78, 1.57, 2.88].map((yaw) => ({ female, index: -1, yaw, body: true, speed: 5 })),
        ),
      },
      helmets: {
        size: 245,
        columns: 5,
        cases: both((female) =>
          Array.from({ length: 10 }, (_, hat) => ({ female, index: 0, hat, body: true, yaw: 1.55 })),
        ),
      },
      face: {
        size: 368,
        cases: both((female) => [-1, 0, 1, 2].map((index, i) => ({ female, index, eye: i, body: true }))),
      },
      side: {
        size: 340,
        cases: both((female) =>
          [-1.42, -0.57, 0.82, 2.55].map((yaw, i) => ({ female, index: i % 2, yaw, body: true })),
        ),
      },
      bare: {
        size: 340,
        cases: both((female) => [0, 0.62, 1.5, 2.6].map((yaw) => ({ female, index: -1, yaw, body: true }))),
      },
      hats: {
        size: 234,
        columns: 5,
        cases: both((female) =>
          Array.from({ length: 10 }, (_, hat) => ({ female, index: hat, hat, body: true, yaw: 0.45 })),
        ),
      },
      eyes: {
        size: 238,
        columns: 6,
        cases: both((female) => Array.from({ length: 6 }, (_, eye) => ({ female, index: 6, eye }))),
      },
      state: {
        size: 272,
        cases: both((female) =>
          ['', 'blink', 'grit', 'panic'].map((state) => ({ female, index: 1, state, body: true, speed: 5 })),
        ),
      },
    }
    const cfg = configs[name] ?? {
      size: 136,
      columns: 11,
      cases: Array.from({ length: count }, (_, index) => ({
        index,
        female: !name.includes('male'),
        yaw: name.includes('rear') ? 2.36 : 0,
      })),
    }
    const result = await p.evaluate((cfg) => window.draw(cfg), cfg)
    if (result.n !== cfg.cases.length) throw Error('Missing portraits')
    for (const { rim, maxGapMm } of Object.values(result.seams))
      if (!rim || !(maxGapMm < 0.001)) throw Error('Neck seam opened')
    console.log(
      name,
      result.n,
      result.memory,
      Object.values(result.seams).map((o) => o.maxGapMm),
    )
    writeFileSync(
      `qa/portrait-${name}.png`,
      Buffer.from(await p.evaluate(() => sheet.toDataURL().split(',')[1]), 'base64'),
    )
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}