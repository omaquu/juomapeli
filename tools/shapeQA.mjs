// With the dev server on port 5411: node tools/shapeQA.mjs
import { chromium } from 'playwright'
import { strict as assert } from 'node:assert'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 820, height: 800 } })
const errors = []
page.on('pageerror', (e) => {
  errors.push(e.stack)
  console.error(e.stack)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(-800))
  }
})
const prefix = 'qa/shape-'
const data = {}
try {
  // Avoid navigation if a parallel development session triggers a full reload.
  await page.route('**/kit.html', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()).replace(/<script[^>]*src="\/@vite\/client"[^>]*><\/script>/, '')
    await route.fulfill({ response, body })
  })
  await page.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5411') + '/kit.html')
  await page.waitForFunction(() => window.show, null, { timeout: 30000 })
  await page.evaluate(async () => {
    // Reuse the fixture's exact module URL (including Vite's timestamp),
    // otherwise the controls update a different instance of `initial`.
    const source = performance.getEntriesByType('resource').find(e => new URL(e.name).pathname === '/src/core/Types.ts')
    const { initial } = await import(source.name)
    const keys = ['chest', 'torso', 'belly', 'seat', 'hips', 'thigh', 'calf']
    window.fit = (amount = 0, options = {}, look = {}) => {
      for (const key of keys) initial[key] = amount
      initial.motion = undefined
      Object.assign(initial, look)
      return show(options)
    }
    window.sections = () =>
      actors.map((actor) => {
        const kit = parts(actor),
          rows = []
        for (let h = 120; h <= 1520; h += 40) {
          const x = [],
            z = []
          for (const n of [kit.skin]) {
            const a = n.geometry.attributes.tailoring
            for (let i = 0; i < a.count; i++) {
              if (Math.abs(a.getY(i) * 1000 - h) > 20 || Math.abs(a.getX(i)) > 0.262 || a.getW(i) > 0.015) continue
              x.push(Math.round(1000 * Math.abs(a.getX(i))))
              z.push(Math.round(1000 * a.getZ(i)))
            }
          }
          if (x.length) rows.push([h, Math.min(...x), Math.max(...x), Math.min(...z), Math.max(...z)])
        }
        return rows
      })
  })
  const legacy = await page.evaluate(() => {
    show()
    return sections()
  })
  for (const [name, value, options] of [
    ['front', 0, {}],
    ['side', 0, { yaw: Math.PI / 2 }],
    ['back', 0, { yaw: Math.PI }],
    ['run', 0, { speed: 8, frames: 38, yaw: 0.74 }],
    ['run-front', 0, { speed: 8, frames: 33 }],
    ['run-side', 0, { yaw: -Math.PI / 2, speed: 8, frames: 33 }],
    ['run-back', 0, { yaw: Math.PI, speed: 8, frames: 33 }],
    ['skirt', 1, { yaw: 0.46, speed: 6, outfit: 3, frames: 32 }],
    ['min', -1, {}],
    ['max', 1, {}],
    ['min-side', -1, { yaw: Math.PI / 2, layer: true }],
    ['max-side', 1, { yaw: Math.PI / 2, layer: true }],
    ['max-back', 1, { yaw: Math.PI, layer: true }],
    ['sprint', 1, { yaw: 1.04, speed: 8, frames: 33, bottom: 4 }],
    ['crawl', 1, { yaw: 0.6, speed: 1, crawl: true, outfit: 1 }],
  ]) {
    data[name] = await page.evaluate(([v, o]) => fit(v, o), [value, options])
    if (name === 'front') data.sections = await page.evaluate(() => sections())
    if (name === 'min' || name === 'max') data[name + 'Sections'] = await page.evaluate(() => sections())
    await page.screenshot({ path: prefix + name + '.png' })
  }
  console.log(JSON.stringify([data.front, data.run]))
  assert.deepEqual(legacy, data.sections)
  assert.notDeepEqual(data.minSections, data.maxSections)

  data.sliders = await page.evaluate(() => {
    const result = {}
    for (const [name, h, axis] of [
      ['chest', 1320, 4],
      ['torso', 1280, 2],
      ['belly', 1120, 4],
      ['seat', 960, 3],
      ['hips', 920, 2],
      ['thigh', 680, 2],
      ['calf', 360, 2],
    ]) {
      result[name] = [-1, 0, 1].map((value) => {
        fit(0, { frames: 2 }, { [name]: value })
        return sections().map((rows) => Math.abs(rows.find((row) => row[0] === h)[axis]))
      })
    }
    return result
  })
  console.log(data.sliders)
  for (const [key, [min, mid, max]] of Object.entries(data.sliders))
    for (let k = 0; k < 2; k++) {
      assert(min[k] < mid[k] && mid[k] < max[k], key + ': ' + k)
    }
  for (const [value, expected] of [
    [0, data.sections],
    [5, data.maxSections],
    [-9, data.minSections],
  ]) {
    const measured = await page.evaluate((v) => {
      fit(v)
      return sections()
    }, value)
    assert.deepEqual(measured, expected)
  }
  data.motion = await page.evaluate(() => {
    const tests = []
    for (const [motion, hz, size = 0] of [
      [0, 60],
      [undefined, 60],
      [1, 60],
      [1, 30],
      [1, 144],
      [4, 60],
      [-1, 60],
      [1, 60, 1],
      [1, 60, -1],
    ]) {
      fit(size, { speed: 8, yaw: 0.71, frames: 20 }, { motion })
      const sample = actors.map((actor) => {
        const { skin, upper, lower } = parts(actor),
          p = { speed: 8, air: false, crawl: false, mud: false, balance: 0, time: 0, down: false }
        const signal = [],
          v = new T.Vector3(),
          w = new T.Vector3()
        // Continuous skin now; the only doubled seam is the thin hem return.
        const twins=upper.geometry.userData.twin
        const pairs=[]
        for(let i=0;i<twins.length;i++) if(twins[i]!==i) pairs.push([i,twins[i]])
        if(pairs.length<20)throw Error('missing seams')
        let peak = 0,
          travel = 0,
          gap = 0
        for (let k = 0; k < hz * 2; k++) {
          p.time = k / hz
          actor.update(1 / hz, p, 'runner')
          const weight = upper.morphTargetInfluences[0]
          if (weight !== skin.morphTargetInfluences[0] || weight !== lower.morphTargetInfluences[0])
            throw Error('layer mismatch')
          signal.push(weight)
          if (k % 10 === 0 || Math.abs(weight) > peak) {
            actor.root.updateMatrixWorld(true)
            for (const [i, j] of pairs) {
              upper.getVertexPosition(i, v).applyMatrix4(upper.matrixWorld)
              upper.getVertexPosition(j, w).applyMatrix4(upper.matrixWorld)
              gap = Math.max(gap, v.distanceTo(w))
            }
          }
          if (Math.abs(weight) > peak) {
            peak = Math.abs(weight)
            for (let i = 0; i < upper.geometry.attributes.position.count; i++) {
              if (upper.geometry.attributes.tailoring.getY(i) < 1.2) continue
              upper.getVertexPosition(i, v).applyMatrix4(upper.matrixWorld)
              upper.morphTargetInfluences[0] = 0
              upper.getVertexPosition(i, w).applyMatrix4(upper.matrixWorld)
              upper.morphTargetInfluences[0] = weight
              travel = Math.max(travel, v.distanceTo(w))
            }
          }
        }
        for (let i = 0; i < hz; i++) tickKit(actor.rig.model, p, 1 / hz)
        const settled = upper.morphTargetInfluences[0]
        for (const dt of [0, NaN, 0.2, 1 / 60]) {
          actor.root.position.y += 2
          tickKit(actor.rig.model, p, dt)
          if (!upper.morphTargetInfluences.every((x) => x === 0)) throw Error('teleport reset')
        }
        return {
          peaks: [Math.min(...signal), Math.max(...signal)],
          mm: travel * 1000,
          seams: pairs.length,
          gapMm: gap * 1000,
          settled,
        }
      })
      tests.push({ motion: motion ?? 0.65, hz, size, sample })
    }
    return tests
  })
  for (const { motion, hz, sample } of data.motion) {
    console.log(
      'motion',
      motion,
      hz,
      sample.map((x) => [x.mm, x.seams, x.gapMm]),
    )
    for (const {
      peaks: [min, max],
      mm,
      gapMm,
      settled,
    } of sample) {
      assert(gapMm > 0.9 && gapMm < 1.25 && Math.abs(settled) < 0.0001)
      if (motion <= 0) assert.equal(mm, 0)
      else assert(min < 0 && max > 0 && Math.max(-min, max) <= Math.min(1, motion) && mm > 0.1 && mm < 10)
    }
  }
  for (let i = 0; i < 2; i++) assert(Math.abs(data.motion[1].sample[i].mm / data.motion[2].sample[i].mm - 0.65) < 0.001)
  data.gpu = await page.evaluate(() => [r.info.render, r.info.memory, r.getContext().getError()])
  console.log(data.gpu)
  assert.equal(data.gpu[2], 0)
  assert.deepEqual(errors, [])
  writeFileSync(prefix + 'report.json', JSON.stringify(data, null, 2))
} finally {
  await browser.close()
}