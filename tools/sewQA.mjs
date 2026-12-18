import { chromium } from 'playwright'
import { writeFileSync, mkdirSync } from 'node:fs'

mkdirSync('qa', { recursive: true })
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await b.newPage({ viewport: { width: 900, height: 900 } }),
  errors = []
page.on('pageerror', (e) => {
  errors.push(e.stack)
  console.error(e.message)
})
page.on('console', (m) => {
  if (m.type() === 'error') {
    errors.push(m.text())
    console.error(m.text().slice(0, 2000))
  }
})
// Freeze this run across unrelated edits in the shared Vite worktree.
await page.routeWebSocket('**/*', () => {})
const tests = {
  race: [0],
  jacket: [1],
  fin: [2],
  flowers: [3],
  tights: [4],
  tee: [5],
  loose: [6],
  dress: [7],
  goth: [8],
  swim: [9],
  tennis: [10],
  micro: [11],
  layer: [11, { kitMask: 0 }],
  shirt: [6, { bottom: 7, kitMask: 1 }],
  bottoms: [9, { bottom: 8, kitMask: 2 }],
  back: [9, { yaw: Math.PI }],
  side: [7, { yaw: 1.571 }],
  left: [8, { yaw: -1.571 }],
  hem: [11, { yaw: 3.14 }],
  run: [7, { yaw: 1.12, speed: 8, frames: 36 }],
  sprint: [8, { yaw: 2.55, speed: 7, frames: 34 }],
  jump: [11, { yaw: 0.36, speed: 5, air: true }],
  max: [10, { size: 1, yaw: -0.4 }],
  min: [7, { size: -1, yaw: 3.46 }],
  maxRun: [7, { size: 1, yaw: 1.8, speed: 8, frames: 10 }],
  mix: [1, { bottom: 11, pattern: 10, patternBottom: 7, yaw: 0.33 }],
  tuck: [6, { bottom: 8, pattern: 5, patternBottom: 8, size: 1, yaw: -0.31 }],
  carry: [7, { mode: 'carrier' }],
  ride: [10, { mode: 'rider', yaw: 0.65 }],
  waves: [0, { bottom: 1, pattern: 9, patternBottom: 9, yaw: -0.27 }],
  stars: [5, { bottom: 8, pattern: 10, patternBottom: 11 }],
  check: [5, { pattern: 4, patternBottom: 5 }],
  accent: [5, { pattern: 4, patternBottom: 5, accent: '#83116a' }],
  accentB: [5, { pattern: 4, patternBottom: 5, accentBottom: '#8deafa' }],
  print: [5, { pattern: 8, patternBottom: 5 }],
  printB: [5, { pattern: 4, patternBottom: 11 }],
}
try {
  await page.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5414') + '/kit.html')
  await page.waitForFunction(() => window.show)
  const gpu = await page.evaluate(async () => {
    const { initial } = await import('/src/core/Types.ts')
    const { tops, bottoms, patterns, skirtCuts } = await import('/src/entities/kit/Designs.ts')
    const Actor = actors[0].constructor
    window.fit = ([outfit, opts = {}]) => {
      actors.forEach((a) => a.dispose())
      actors.length = 0
      const { size = 0, yaw = 0, frames = 18, kitMask = 3, bottom = outfit, speed = 0, air = false } = opts
      const results = []
      for (let i = 0; i < 2; i++) {
        const dark = outfit === 8
        const look = {
          ...initial,
          body: i ? 'female' : 'male',
          hair: i,
          hairColor: i ? '#b05134' : '#34202c',
          outfit,
          bottom,
          kitMask,
          chest: size,
          belly: size,
          seat: size,
          torso: size,
          hips: size,
          thigh: size,
          calf: size,
          color: dark ? '#231932' : i ? '#136a9f' : '#e8413a',
          accent: dark ? '#fb639b' : '#f9f6b8',
          bottomColor: dark ? '#231932' : bottom === 7 || bottom === 10 ? (i ? '#136a9f' : '#e8413a') : '#394080',
          accentBottom: dark ? '#fb639b' : '#ffd897',
          ...opts,
        }
        const actor = new Actor(look)
        actors.push(actor)
        scene.add(actor.root)
        actor.root.position.x = (i - 0.5) * 0.84
        actor.root.rotation.y = yaw
        const pose = { speed, air, crawl: false, balance: 0, mud: false, down: false, time: 0 }
        const kit = parts(actor)
        if (
          kit.base || !!kit.reserve !== (kitMask!==3) ||
          !!kit.skirt !== skirtCuts.has(bottom) ||
          kit.upper.visible !== !!(kitMask & 1) ||
          kit.lower.visible !== !!(kitMask & 2) ||
          (kit.skirt && kit.skirt.visible !== !!(kitMask & 2))
        )
          throw Error('layers')
        if (kit.upper.name !== tops[outfit] || kit.lower.name !== bottoms[bottom])
          throw Error('wrong pattern: ' + kit.upper.name + ' / ' + kit.lower.name)
        if (opts.mode === 'rider') actor.root.position.y = 0.95
        for (let f = 0; f < frames; f++) {
          pose.time = f / 60
          actor.update(1 / 60, pose, opts.mode ?? 'runner')
        }
        if (opts.mode === 'carrier') {
          for (const j of [13, 14]) {
            const hand = actor.root.worldToLocal(actor.rig.joints[j].getWorldPosition(new T.Vector3()))
            if (Math.abs(Math.abs(hand.x) - 0.29) > 0.022 || Math.abs(hand.z + 0.063) > 0.01)
              throw Error('carrier grip')
          }
        }
        actor.root.updateMatrixWorld(true)
        const data = {}
        for (const [part, n] of Object.entries(kit)) {
          const { position, skinWeight, skinIndex, tailoring } = n.geometry.attributes
          if (
            !n.isSkinnedMesh ||
            n.skeleton !== kit.skin.skeleton ||
            n.material.transparent ||
            n.material.opacity !== 1 ||
            !position.count
          )
            throw Error('coverage: ' + part)
          const v = new T.Vector3(),
            w = new T.Vector4()
          let peak = 0
          for (let j = 0; j < position.count; j++) {
            w.fromBufferAttribute(skinWeight, j)
            if (
              !(Math.abs(w.manhattanLength() - 1) < 1e-5) ||
              w
                .fromBufferAttribute(skinIndex, j)
                .toArray()
                .some((k) => k >= n.skeleton.bones.length)
            )
              throw Error('weights: ' + part)
            if(part==='skin' && n.geometry.attributes.stockingCoord) throw Error('hosiery on skin')
            if (j % 13 === 0) {
              n.getVertexPosition(j, v).applyMatrix4(n.matrixWorld)
              peak = Math.max(peak, v.length())
            }
          }
          if (!(peak > 0 && peak < 4)) throw Error('invalid pose: ' + part)
          data[part] = position.count
        }
        results.push(data)
      }
      camera.position.set(0, 0.955, speed ? 4.7 : 4.29)
      camera.lookAt(0, 0.955, 0)
      r.render(scene, camera)
      if (r.getContext().getError()) throw Error('WebGL')
      return results
    }
    const gl = r.getContext()
    return {
      gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      tops,
      bottoms,
      patterns,
    }
  })
  const report = { ...gpu, shots: {} }
  console.log(gpu.gpu)
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(tests)) {
    const results = await page.evaluate((conf) => fit(conf), tests[name])
    report.shots[name] = results
    console.log(
      name,
      results.map(({ upper, lower, skirt }) => [upper, lower, skirt ?? 0]),
    )
    await page.screenshot({ path: `qa/sew-${name}.png` })
    if (errors.length) throw Error(errors.join('\n'))
  }
  if (process.argv.length === 2) {
    report.differences = await page.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = c.height = 900
      const ctx = c.getContext('2d', { willReadFrequently: true })
      function pixels(opts) {
        fit([5, { pattern: 4, patternBottom: 5, ...opts }])
        ctx.drawImage(r.domElement, 0, 0)
        return ctx.getImageData(0, 0, 900, 900).data
      }
      const base = pixels({})
      return [{ accent: '#83116a' }, { accentBottom: '#8deafa' }, { pattern: 8 }, { patternBottom: 11 }].map((opts) => {
        const test = pixels(opts)
        let above = 0,
          below = 0
        for (let i = 0; i < base.length; i += 4)
          if (
            Math.abs(base[i] - test[i]) + Math.abs(base[i + 1] - test[i + 1]) + Math.abs(base[i + 2] - test[i + 2]) >
            30
          ) {
            const y = Math.floor(i / 3600)
            if (y < 360) above++
            if (y > 435) below++
          }
        if (/Bottom/.test(Object.keys(opts)[0]) ? below < 100 || above > 0 : above < 100 || below > 0)
          throw Error('dyes ' + JSON.stringify({ opts, above, below }))
        return { opts, above, below }
      })
    })
    console.log(report.differences)
    if (errors.length) throw Error(errors.join('\n'))
    writeFileSync('qa/sew-report.json', JSON.stringify(report, null, 2))
  }
} finally {
  await b.close()
}