// node tools/devLocal.mjs 5463   •   node tools/sway2.mjs [--all]
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa', { recursive: true })
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await b.newPage(),
    errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5463') + '/portrait.html')
  const result = await page.evaluate(async () => (await import('/tools/sway2.js?v=' + Date.now())).run())
  const file = 'qa/sway2' + (process.argv.includes('--before') ? '-before' : '')
  writeFileSync(file + '.png', Buffer.from(result.png.split(',')[1], 'base64'))
  delete result.png
  if (process.argv.includes('--all'))
    result.sweep = await page.evaluate(async () => (await import('/tools/coiffChecks.js')).sweep())
  writeFileSync(file + '.json', JSON.stringify(result, null, 2))
  console.table(result.motion)
  console.table(result.fit)
  assert.deepEqual(errors, [])
  for (const m of result.motion) {
    assert.ok(m.rest > 1 && m.run > 5 && m.jump > 5 && m.turn > 2 && m.pinned && m.pixels > 70, JSON.stringify(m))
    assert.ok(m.run > m.rest && m.peak < 115 && m.reset)
  }
  for (const f of result.fit)
    assert.ok(f.width < 1.17 && f.ease < 22 && f.ease > 5 && f.radius < 0.992, JSON.stringify(f))
  if (result.sweep) {
    const s = result.sweep
    console.log(s)
    assert.ok(s.cases === 4000 && s.weakestMm > 2 && Object.values(s.domes).every((d) => d.worst < 0.993))
  }
} finally {
  await b.close()
}
