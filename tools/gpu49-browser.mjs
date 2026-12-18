// Start Vite on loopback port 5744. Run: node tools/gpu49-browser.mjs
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir, writeFile } from 'node:fs/promises'
import { displacement } from '../src/entities/kit/squeeze/Backend.ts'

const url = process.env.URL || 'http://127.0.0.1:5744/?local'
const cpu = Array.from({ length: 113 }, (_, i) => displacement((i - 56) / 16))
const errors = [],
  report = { errors }
await mkdir('qa', { recursive: true })

async function run(hardware) {
  const args = hardware ? ['--enable-gpu'] : ['--disable-gpu', '--enable-unsafe-swiftshader']
  const b = await chromium.launch({ channel: 'chromium', args })
  try {
    const p = await b.newPage({ viewport: hardware ? { width: 1280, height: 720 } : { width: 390, height: 844 } })
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.setDefaultTimeout(45000)
    // Keep a single game generation when a concurrent editor triggers Vite HMR.
    await p.routeWebSocket(/^ws:\/\/127\.0\.0\.1:5744\//, () => {})
    // Observe the actual device and readback. Only the explicit fault cases below
    // interpose on the data or delay a promise; no simulated successful adapter.
    await p.addInitScript(() => {
      performance.setResourceTimingBufferSize(4000)
      const qa = (window.gpu49 = { requests: 0, maps: 0, raw: [] })
      if (!navigator.gpu) return
      const requestAdapter = navigator.gpu.requestAdapter.bind(navigator.gpu)
      navigator.gpu.requestAdapter = async (...args) => {
        qa.requests++
        const adapter = await requestAdapter(...args)
        if (!adapter) return null
        qa.adapter = [adapter.info.vendor, adapter.info.architecture, adapter.info.isFallbackAdapter]
        if (qa.delay)
          await new Promise((resolve) => {
            qa.resume = resolve
          })
        const requestDevice = adapter.requestDevice.bind(adapter)
        adapter.requestDevice = async (...args) => {
          const device = await requestDevice(...args)
          qa.device = device
          return device
        }
        return adapter
      }
      const range = GPUBuffer.prototype.getMappedRange
      GPUBuffer.prototype.getMappedRange = function (...args) {
        const buffer = range.apply(this, args)
        if (buffer.byteLength === 113 * 4) {
          qa.maps++
          const raw = new Float32Array(buffer)
          qa.raw = Array.from(raw)
          if (qa.corrupt) raw[56] = NaN
        }
        return buffer
      }
    })
    const samples = () =>
      p.evaluate(async () => {
        // Import exactly the Vite URL used by Graphics and BandFit, including ?t=.
        const { name } = performance
          .getEntriesByType('resource')
          .find((e) => e.name.includes('/kit/squeeze/Backend.ts'))
        const { displacement } = await import(name)
        return Array.from({ length: 113 }, (_, i) => displacement((i - 56) / 16))
      })
    const status = async (expected) => {
      await p.waitForFunction((s) => document.querySelector('#squeezeInfo')?.dataset.status === s, expected)
      assert.equal(
        await p.evaluate(
          () =>
            game.stage.renderer === gpu49.renderer &&
            game.stage.renderer.getContext() instanceof WebGL2RenderingContext &&
            !game.stage.renderer.getContext().isContextLost(),
        ),
        true,
      )
      const text = await p.locator('#squeezeInfo').innerText()
      assert.ok(text.includes('Piirto: WebGL2'))
      if (expected !== 'webgpu') {
        assert.ok(text.includes('Laskenta: CPU'))
        assert.deepEqual(await samples(), cpu)
      }
      console.log(expected, text)
      return text
    }
    const open = async () => {
      await p.goto(url)
      await p.waitForFunction(() => window.game?.frames > 5)
      await p.evaluate(() => {
        gpu49.renderer = game.stage.renderer
      })
      console.log(
        'startup',
        await p.evaluate(() => [
          document.querySelector('#squeezeInfo')?.innerText,
          gpu49.requests,
          gpu49.maps,
          gpu49.adapter,
        ]),
        errors,
      )
      await p.click('#options')
      assert.ok(await p.locator('#graphics').evaluate((d) => d.scrollWidth <= d.clientWidth))
    }
    const choose = (value) => p.selectOption('#squeezeMode', value)
    await open()
    if (!hardware) {
      report.noAdapter = await status('unavailable')
      assert.equal(await p.evaluate(() => gpu49.maps), 0)
      assert.ok(await p.evaluate(() => !gpu49.adapter))
      await p.locator('#squeezeInfo').scrollIntoViewIfNeeded()
      await p.screenshot({ path: 'qa/gpu49-fallback.png' })
      await choose('cpu')
      await status('cpu')
      await p.click('#videoDone')
      return
    }
    report.auto = await status('webgpu')
    const { raw, adapter, maps } = await p.evaluate(() => ({
      raw: gpu49.raw,
      adapter: gpu49.adapter,
      maps: gpu49.maps,
    }))
    assert.equal(raw.length, cpu.length)
    assert.equal(maps, 1)
    assert.notEqual(adapter[2], true)
    report.adapter = adapter
    report.maxError = Math.max(...raw.map((v, i) => Math.abs(v - cpu[i])))
    report.areaResidual = raw.reduce((s, v) => s + v, 0) / 16
    assert.ok(report.maxError < 1e-5 && Math.abs(report.areaResidual) < 1e-5)
    // Check that consumers see exactly the mapped data, not a CPU copy.
    assert.deepEqual((await samples()).slice(56), raw.slice(56))
    await p.screenshot({ path: 'qa/gpu49-desktop.png' })
    await p.click('#videoDone')
    await p.click('#dress')
    await p.selectOption('#body', 'female')
    await p.click('#tab3')
    await p.selectOption('#outfit', '3')
    await p.click('.closeSave')
    await p.click('#options')
    report.mapsAfterFit = await p.evaluate(() => gpu49.maps)
    assert.equal(report.mapsAfterFit, 1)
    await p.evaluate(() => gpu49.device.destroy())
    report.loss = await status('lost')
    await choose('cpu')
    report.cpu = await status('cpu')
    await open()
    await status('cpu')
    report.forcedRequests = await p.evaluate(() => gpu49.requests)
    assert.equal(report.forcedRequests, 0)
    await p.click('#videoReset')
    await status('webgpu')
    await choose('cpu')
    await p.evaluate(() => {
      gpu49.corrupt = true
    })
    await choose('auto')
    report.corrupt = await status('error')
    await choose('cpu')
    await p.evaluate(() => {
      gpu49.corrupt = false
      gpu49.delay = true
    })
    await choose('auto')
    await p.waitForFunction(() => !!gpu49.resume)
    await status('pending')
    await choose('cpu')
    await p.evaluate(() => {
      gpu49.resume()
      gpu49.delay = false
    })
    await status('cpu')
    await choose('auto')
    await status('webgpu')
    assert.equal(await p.evaluate(() => gpu49.maps), 3)
    await p.click('#videoDone')
  } finally {
    await b.close()
  }
}
await run(true)
await run(false)
assert.deepEqual(errors, [])
console.log(report)
await writeFile('qa/gpu49-results.json', JSON.stringify(report, null, 2) + '\n')
