import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await b.newPage({ viewport: { width: 980, height: 850 } }),
  errors = []
page.on('pageerror', (e) => {
  errors.push(e.stack)
  console.error(e)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(0, 2000))
  }
})
const scenes = {
  after: { different: true },
  race: {},
  run: { speed: 7, yaw: 0.69, frames: 38 },
  side: { yaw: 1.29, both: true, close: true },
  jacket: { outfit: 1, yaw: 0.31 },
  suomi: { outfit: 2, yaw: -0.31 },
  summer: { outfit: 3 },
  sprint: { outfit: 3, speed: 8, yaw: 1.22, frames: 36 },
  tights: { outfit: 4, yaw: -0.52 },
  mix: { outfit: 2, bottom: 0, yaw: 2.81 },
  jump: { outfit: 0, bottom: 2, yaw: 0.5, speed: 4, air: true },
  base: { layer: true, yaw: 0.32 },
  crawl: { outfit: 1, bottom: 4, speed: 1, crawl: true, yaw: 0.75 },
  rider: { outfit: 0, bottom: 3, mode: 'rider', yaw: 0.65 },
}
try {
  await page.goto((process.env.TEST_SERVER||'http://127.0.0.1:5329')+'/kit.html')
  await page.waitForFunction(() => window.show, null, { timeout: 15000 })
  const gpu = await page.evaluate(() => {
    const gl = r.getContext()
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  })
  console.log(gpu)
  const report = { gpu, shots: {} }
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(scenes)) {
    const conf = scenes[name],
      data = await page.evaluate((conf) => show(conf), conf)
    if (conf.speed > 4 && !data.every((v) => v.peak > 0.001 && v.peak <= 1)) throw Error('liike puuttuu')
    report.shots[name] = data
    console.log(
      name,
      data.map((n) => n.peak.toFixed(3)),
    )
    await page.screenshot({ path: `qa/kit-${name}.png` })
  }
  if (process.argv.length === 2) {
    report.outfits = await page.evaluate(() => {
      const results = []
      for (let outfit = 0; outfit < 5; outfit++)
        for (let bottom = 0; bottom < 5; bottom++) {
          const pair = show({ outfit, bottom, speed: 5, yaw: 0.55, frames: 18 })
          results.push({ outfit, bottom, counts: pair.map((a) => a.vertices) })
        }
      return results
    })
    report.motion = await page.evaluate(() => {
      show({ speed: 8, frames: 39 })
      return actors.map((a) => {
        const kit = parts(a),
          top = kit.upper,
          v = new T.Vector3(),
          w = new T.Vector3()
        const pose = { speed: 8, air: false, crawl: false, down: false, mud: false, balance: 0, time: 0 },
          values = []
        let travel = 0,
          frame = 0
        for (let i = 0; i < 60; i++) {
          a.update(1 / 60, pose, 'runner')
          a.root.updateMatrixWorld(true)
          const value = top.morphTargetInfluences[0]
          if (value !== kit.skin.morphTargetInfluences[0]) throw Error('ihon ja paidan liike eri vaiheessa')
          values.push(value)
          if (Math.abs(value) > frame) {
            frame = Math.abs(value)
            for (let j = 0; j < top.geometry.attributes.position.count; j += 3) {
              top.getVertexPosition(j, v).applyMatrix4(top.matrixWorld)
              top.morphTargetInfluences[0] = 0
              top.getVertexPosition(j, w).applyMatrix4(top.matrixWorld)
              top.morphTargetInfluences[0] = value
              travel = Math.max(travel, v.distanceTo(w))
            }
          }
        }
        // Freeze the skeleton to isolate the spring's return to equilibrium.
        for (let i = 0; i < 60; i++) tickKit(a.rig.model, pose, 1 / 60)
        const settled = top.morphTargetInfluences[0]
        if (!(
          travel > 0.0001 &&
          travel < 0.01 &&
          Math.abs(settled) < 0.0001 &&
          Math.min(...values) < 0 &&
          Math.max(...values) > 0
        ))
          throw Error('vaimennus tai liikeraja')
        return { actor: a.root.name, peakMm: travel * 1000, settled, values }
      })
    })
    console.log(
      'Outfits',
      report.outfits.length,
      'Peak mm',
      report.motion.map((m) => m.peakMm),
    )
  }
  report.render = await page.evaluate(() => [r.info.render, r.info.memory, r.getContext().getError()])
  console.log(report.render)
  if (report.render[2]) throw Error('WebGL')
  if (errors.length) throw Error(errors.join('\n'))
  if (process.argv.length === 2) writeFileSync('qa/kit-report.json', JSON.stringify(report, null, 2))
} finally {
  await b.close()
}