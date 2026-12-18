import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const base = process.env.URL ?? 'http://127.0.0.1:5415/'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 840 } }),
    errors = []
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() !== 'debug') console.log(m.text().slice(-1100))
  })
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  await p.routeWebSocket('**/*', () => {})
  await p.goto(new URL('/tools/trims.html', base).href)
  await p.waitForFunction(() => window.T)
  await p.evaluate(async () => {
    const { AnimeCharacter } = await import('/src/entities/AnimeCharacter.ts'),
      { initial } = await import('/src/core/Types.ts')
    const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    r.setSize(1200, 840)
    document.body.appendChild(r.domElement)
    await AnimeCharacter.preload(r)
    const scene = new T.Scene(),
      key = new T.DirectionalLight(0xfff3e7, 2.1)
    scene.background = new T.Color('#b5c5ce')
    key.position.set(3, 5, 4)
    scene.add(new T.HemisphereLight(0xfffcfa, 0xd3c5db, 1.66), key)
    const pose = {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      speed: 0,
      crawl: false,
      air: false,
      mud: false,
      down: false,
      balance: 0,
      boost: 0,
      broken: 0,
      getup: 0,
      time: 0,
      finished: false,
      out: false,
    }
    const draw = (y = 0.93, h = 2, a = 0, tilt = 0, z = 0) => {
      const w = (h * 600) / 840,
        c = new T.OrthographicCamera(-w, w, h / 2, -h / 2, 0.01, 20)
      c.position.set(0, y + tilt, 3 + z)
      c.lookAt(0, y, z)
      actors.forEach((v, i) => {
        v.root.position.x = (i - 0.5) * w
        v.root.rotation.y = a
      })
      r.render(scene, c)
    }
    Object.assign(window, { scene, pose, draw, r, initial, AnimeCharacter, actors: [] })
  })
  await p.evaluate(async () => {
    const { footwearNames, hosieryNames, neckwearNames } = await import('/src/entities/extras/index.ts')
    console.log('choices', footwearNames.length, hosieryNames.length, neckwearNames.length)
    window.equip = (footwear, hosiery, neckwear, extra = {}) => {
      for (const a of actors) a.dispose()
      actors.length = 0
      return ['male', 'female'].map((body, i) => {
        const look = {
          ...initial,
          body,
          footwear,
          hosiery,
          neckwear,
          shoeColor: footwear === 1 ? '#287dab' : footwear === 2 ? '#b64561' : footwear === 5 ? '#267c6b' : '#392f4b',
          legColor: '#261b37',
          ...extra,
        }
        const actor = new AnimeCharacter(look),
          { model } = actor.rig
        const skin = model.getObjectByProperty('isSkinnedMesh', true)
        if (footwear && !model.getObjectByName('Kenkä · ' + footwear)) throw Error('Missing shoe')
        if ((hosiery > 0 && hosiery !== 9) !== !!skin.geometry.attributes.stockingCoord) throw Error('Missing stocking')
        if (skin.children.find((o) => o.userData.kitPart === 'socks').visible !== (hosiery === 0))
          throw Error('Wrong cuff visibility')
        scene.add(actor.root)
        actors.push(actor)
        actor.update(0.016, pose, 'runner')
        actor.root.updateMatrixWorld(true)
        const mesh = model.getObjectByName('Kaulakoru'),
          soleYs = []
        if (neckwear && !mesh) throw Error('Missing collar: ' + body)
        const bounds = mesh && new T.Box3().setFromObject(mesh, true),
          pos = mesh?.geometry.attributes.position
        if (mesh) {
          const weight = mesh.geometry.attributes.skinWeight
          for (let j = 0; j < pos.count; j++) {
            const v = mesh.getVertexPosition(j, new T.Vector3())
            if (!Number.isFinite(v.length())) throw Error('non-finite neck')
            if (Math.abs(new T.Vector4().fromBufferAttribute(weight, j).manhattanLength() - 1) > 1e-4)
              throw Error('invalid weights')
          }
        }
        for (const id of ['shoeL', 'shoeR']) {
          const shoe = model.getObjectByName(id)
          if (shoe.children.length !== 1) throw Error('socket mismatch')
          const m = shoe.children[0]
          m.geometry.computeBoundingBox()
          const b = m.geometry.boundingBox
          if (Math.abs(b.min.y + (i ? 0.126 : 0.093)) > 0.0001 || ![b.min.x, b.min.z, b.max.y].every(Number.isFinite))
            throw Error('wrong sole')
          soleYs.push(new T.Box3().setFromObject(m, true).min.y)
        }
        return {
          body,
          footwear,
          hosiery,
          neckwear,
          soleYs,
          collar: bounds?.getSize(new T.Vector3()).toArray(),
          triangles: model.getObjectByName('shoeL').children[0].geometry.index.count / 3,
        }
      })
    }
    window.move = (speed, n = 20, other = {}) => {
      for (const actor of actors)
        for (let k = 0; k < n; k++) actor.update(1 / 60, { ...pose, speed, ...other }, 'runner')
    }
  })
  const results = []
  async function wear(...args) {
    const info = await p.evaluate((args) => equip(...args), args)
    results.push(...info)
  }
  async function snap(tag, ...args) {
    await p.evaluate((args) => draw(...args), args)
    await p.screenshot({ path: `qa/trims/${tag}.jpg`, quality: 95 })
  }
  await wear(3, 5, 4)
  await snap('front')
  await snap('boots', 0.152, 0.4, 1.14, 0.55, 0.04)
  await snap('neck', 1.5, 0.36, 0.33)
  await snap('garter', 0.43, 0.67, -0.23)
  await snap('back', 0.93, 2, Math.PI)
  await p.evaluate(() => move(8))
  await snap('sprint', 0.94, 2, 1.46)
  await snap('neckrun', 1.47, 0.5, -1.3, 0, 0.12)
  await wear(1, 2, 3)
  await snap('net', 0.365, 0.84, 0)
  await snap('runners', 0.14, 0.39, -0.52, 1.55, 0.06)
  await snap('cross', 1.5, 0.4)
  await wear(2, 3, 2)
  await snap('high', 0.315, 0.73, 0.77, 0.45)
  await snap('studs', 1.53, 0.39, -0.8)
  await wear(4, 4, 5, { thigh: 1, calf: 1, headSize: 1 })
  await snap('straps', 0.14, 0.44, -0.91, 1.15, 0.06)
  await snap('bat', 1.55, 0.42)
  await snap('full', 0.93, 2, 0.56)
  await wear(5, 1, 1, { thigh: -1, calf: -1, headSize: -1, legColor: '#384a77' })
  await snap('trail', 0.2, 0.46, 0.91, 0.7, 0.06)
  await snap('tights', 0.92, 2, -0.57)
  for (const hose of [0, 6, 7, 8, 9]) {
    await wear(0, hose, 0)
    await snap('hose' + hose, 0.42, 0.9)
  }
  await wear(3, 5, 4, {
    outfit: 8,
    bottom: 8,
    color: '#241c32',
    accent: '#f04365',
    bottomColor: '#2b2034',
    accentBottom: '#cca7c1',
    patternBottom: 7,
  })
  await snap('gothic', 0.93, 2, 0.19)
  await p.evaluate(() => move(7, 28, { weather: 'rain', soaked: true }))
  await snap('wet', 0.93, 2, -0.68)
  await p.evaluate(() => move(2, 12, { crawl: true, mud: true }))
  await snap('crawl', 0.36, 3.0, -1.55, 1.2)
  writeFileSync('qa/trims/measurements.json', JSON.stringify(results, null, 2))
  const gaps = await p.evaluate(() => {
    const rt = new T.WebGLRenderTarget(970, 530),
      rgb = new Uint8Array(970 * 530 * 4)
    const report = []
    for (const cut of [0, 1, 2, 3, 4, 5]) {
      equip(cut, 0, 1)
      for (const [idx, a] of actors.entries()) {
        actors.forEach((v) => (v.root.visible = v === a))
        a.root.position.set(0, 0, 0)
        const m = a.rig.model.getObjectByProperty('isSkinnedMesh', true)
        for (const o of [m, ...m.children.filter((o) => o.userData.kitPart === 'socks')]) {
          const test = new T.MeshBasicMaterial({ color: '#00ff00', side: T.DoubleSide })
          test.onBeforeCompile = (s) => {
            s.vertexShader =
              'attribute vec4 tailoring;varying float h;\n' +
              s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nh=tailoring.y;')
            s.fragmentShader =
              'varying float h;\n' +
              s.fragmentShader.replace(
                '#include <color_fragment>',
                '#include <color_fragment>\nif(h>.09)diffuseColor.rgb=vec3(0.,0.,1.);',
              )
          }
          o.material.dispose()
          o.material = test
        }
        r.setRenderTarget(rt)
        const n = []
        const cam = new T.OrthographicCamera(-0.51, 0.51, 0.28, -0.28, 0.01, 8)
        cam.position.set(0, 0.27, 3)
        for (const speed of [0, 8, 8, 8]) {
          for (let k = 0; k < (speed === 0 ? 1 : 7); k++) a.update(1 / 60, { ...pose, speed }, 'runner')
          for (const rot of [0, 1.57, -1.57, 3.14]) {
            a.root.rotation.y = rot
            r.render(scene, cam)
            r.readRenderTargetPixels(rt, 0, 0, 970, 530, rgb)
            let count = 0
            for (let i = 0; i < rgb.length; i += 4) if (rgb[i + 1] > 210 && rgb[i] < 30 && rgb[i + 2] < 30) count++
            n.push(count)
          }
        }
        report.push({ idx, cut, n })
        r.setRenderTarget(null)
      }
    }
    rt.dispose()
    for (const actor of actors) actor.dispose()
    return report
  })
  writeFileSync('qa/trims/clearance.json', JSON.stringify(gaps))
  console.log(
    'Exposed toes:',
    gaps.map((g) => Math.max(...g.n)),
  )
  assert(gaps.every((g) => g.n.every((x) => x === 0)))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
