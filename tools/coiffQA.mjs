// With the dev server on port 5413: node tools/coiffQA.mjs
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa', { recursive: true })
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await b.newPage(),
    errors = []
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await p.routeWebSocket('**/*', () => {})
  await p.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5413') + '/portrait.html')
  await p.waitForFunction(() => window.count)
  const count = await p.evaluate(() => window.count)
  const range = (start, n) => Array.from({ length: n }, (_, i) => start + i)
  const both = (fn) => [false, true].flatMap(fn)
  const grid = {
    source: [11, 134, range(0, 105).map((index) => ({ index, female: false, yaw: 0.38 }))],
    hats: [
      5,
      252,
      both((female) =>
        range(0, 10).map((hat) => ({
          female,
          body: true,
          index: [0, 90, 16, 5, 89, 13, 19, 3, 80, 31][hat],
          hat,
          yaw: 0.53,
          speed: 5,
        })),
      ),
    ],
    rear: [
      5,
      250,
      both((female) =>
        range(0, 10).map((hat) => ({
          female,
          body: true,
          index: [1, 5, 31, 90, 5, 16, 3, 89, 13, 3][hat],
          hat,
          yaw: 2.24,
          speed: 5,
        })),
      ),
    ],
    defaults: [
      4,
      310,
      both((female) =>
        [0, 1.57, -1.57, 3.14].map((yaw) => ({ female, body: true, index: female ? 2 : 0, yaw, speed: yaw ? 5 : 0 })),
      ),
    ],
    studio: [
      5,
      293,
      both((female) =>
        [0, 4, 7, 9, 105, 115, 126, 150, 175, 185].map((index) => ({
          female,
          body: true,
          index,
          yaw: 0.17,
          color: female ? '#a95a42' : '#442c3c',
        })),
      ),
    ],
    stress: [
      5,
      252,
      both((female) =>
        range(0, 10).map((hat) => ({
          female,
          body: true,
          index: [180, 110, 170, 155, 190, 135, 166, 110, 121, 151][hat],
          hat,
          yaw: 1.04,
          speed: 5,
        })),
      ),
    ],
    suggested: [
      4,
      310,
      both((female) =>
        [0, 0.62, 1.56, 2.52].map((yaw) => ({
          female,
          body: true,
          index: female ? 151 : 0,
          yaw,
          speed: yaw ? 5 : 0,
          color: female ? '#963a34' : '#442c3c',
        })),
      ),
    ],
    new: [10, 154, range(105, 95).map((index) => ({ index, female: index % 2 === 0, yaw: 0.46 }))],
    back: [10, 154, range(105, 95).map((index) => ({ index, female: index % 2 === 1, yaw: 2.45 }))],
  }
  const requested = process.argv.slice(2)
  if (!requested.length) assert.equal(count, 200)
  for (const name of requested.length ? requested : ['runs', 'sweep', ...Object.keys(grid)]) {
    if (name === 'runs' || name === 'sweep') {
      const stats = await p.evaluate(async (name) => (await import('/tools/coiffChecks.js'))[name](), name)
      console.log(name, stats)
      writeFileSync(`qa/coiff-${name}.json`, JSON.stringify(stats, null, 2))
      if (name === 'runs')
        writeFileSync(`qa/coiff-${name}.png`, Buffer.from(await p.evaluate(() => sheet.toDataURL().split(',')[1]), 'base64'))
      else {
        assert.deepEqual(stats.distinct, [200, 200])
        assert.equal(stats.cases, 4000)
        assert.ok(stats.weakestMm > 0)
        assert.ok(Object.values(stats.domes).every((d) => d.worst < 0.993 && d.samples > 0))
      }
      continue
    }
    const [columns, size, cases] = grid[name]
    const result = await p.evaluate((cfg) => window.draw(cfg), { columns, size, cases })
    assert.equal(result.n, cases.length)
    writeFileSync(`qa/coiff-${name}.png`, Buffer.from(await p.evaluate(() => sheet.toDataURL().split(',')[1]), 'base64'))
    console.log(name, result.n, result.memory)
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
