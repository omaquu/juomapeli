import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11'] })
const errors = [],
  report = []
try {
  const games = process.argv.slice(2)
  for (const name of games.length ? games : ['roulette', 'slots', 'sauna', 'duel']) {
    const p = await browser.newPage({ viewport: { width: 1152, height: 648 } })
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
    await p.goto(`${process.env.TEST_SERVER||'http://127.0.0.1:5329'}/room.html?manual&game=${name}`)
    await p.waitForFunction(() => window.advance, null, { timeout: 20000 })
    const step = (n = 1, draw = false) => p.evaluate(([n, d]) => window.advance(n, d), [n, draw])
    const snap = async (s = '') => {
      await step(0, true)
      await p.screenshot({ path: `qa/room-${name}${s}.jpg`, quality: 91 })
    }
    const press = async (key = 'Space') => {
      await p.keyboard.press(key)
      await step()
    }
    await snap()
    if (name === 'roulette' || name === 'slots') {
      for (let i = 0; i < 3; i++) {
        if (name === 'roulette') await press(i % 2 ? 'ArrowLeft' : 'ArrowRight')
        await press()
        await step(24)
        if (name === 'slots')
          for (let j = 0; j < 3; j++) {
            await press()
            await step(12 + i * 5)
          }
        if (name === 'roulette') await step(173)
        else await step(22)
        if (i === 0) await snap('-stop')
        console.log(await p.locator('#info').textContent())
        await step(102)
      }
    } else {
      await press()
      const sauna = name === 'sauna'
      for (let i = 0; i < 18; i++) {
        await step(i === 0 ? 71 : sauna ? 41 : 35)
        await press((i + 1) % (sauna ? 3 : 4) ? 'Space' : 'e')
        if (i === 2) {
          const offset = sauna ? 29 : 17
          await step(offset)
          await snap('-hit')
          await step((sauna ? 42 : 36) - offset - 1)
          i++
          await press(sauna ? 'Space' : 'e')
        }
        if (sauna && i === 3) {
          await step(19)
          await snap('-steam')
          await step(22)
          i++
          await press()
        }
      }
      await step(120)
    }
    await step(150, true)
    const data = await p.evaluate(() => {
      const gl = renderer.getContext()
      const info = {
        results,
        calls: renderer.info.render.calls,
        gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      }
      game.dispose()
      if (scene.children.length) throw Error('cleanup')
      return info
    })
    console.log(name, data)
    report.push({ name, ...data })
    assert.equal(data.results.length, 1)
    assert(Number.isFinite(data.results[0].points))
    assert(data.results[0].points >= 0)
    assert.equal(data.results[0].points, { sauna: 2400, duel: 2120, slots: 100, roulette: 400 }[name])
    if (name === 'sauna' || name === 'duel') {
      await p.goto(`${process.env.TEST_SERVER||'http://127.0.0.1:5329'}/room.html?manual&female&game=${name}`)
      await p.waitForFunction(() => window.advance, null, { timeout: 20000 })
      await press()
      await step(900, true)
      const lost = await p.evaluate(() => {
        game.dispose()
        return results
      })
      assert.equal(lost.length, 1)
      assert.equal(lost[0].points, 0)
      assert.match(lost[0].summary, name === 'sauna' ? /ylikuumeni/ : /Sisu voitti/)
      report.at(-1).miss = lost[0]
    } else assert.equal(data.results[0].sips, name === 'roulette' ? 4 : 1)
    await p.close()
  }
  assert.deepEqual(errors, [])
  if (!games.length) await writeFile('qa/room-results.json', JSON.stringify({ report, errors }, null, 2))
} finally {
  await browser.close()
}