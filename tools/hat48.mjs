import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11'] })
const errors = []
try {
  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5658') + '/portrait.html')
  await page.waitForFunction(() => window.draw)
  const data = await page.evaluate(async (opts) => {
    const T = await import('/node_modules/three/build/three.module.js'),
      { hair } = await import('/src/entities/Hair.ts'),
      { ids, hairNames } = await import('/src/entities/portrait/Cuts.ts'),
      { cut } = await import('/src/entities/portrait/Pack.ts')
    const scene = new T.Scene(),
      sun = new T.DirectionalLight('#fff0ce', 2.2)
    sun.position.set(-4, 6, 3)
    scene.background = new T.Color('#b6d6df')
    scene.add(sun, new T.HemisphereLight('#fffafe', '#ffebdb', 1.55))
    const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
    const sheet = document.createElement('canvas'),
      ctx = sheet.getContext('2d')
    const gl = r.getContext(),
      gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    const { AthleteRig } = await import('/src/entities/AthleteRig.ts'),
      { face } = await import('/src/entities/FaceGenerator.ts'),
      { initial } = await import('/src/core/Types.ts')
    const targets = [110, 94, 103, 105, 24, 40, 58, 112, 115, 109, 26, 38, 47]
    const list = opts.length > 1 ? opts.slice(1).map(Number) : targets
    const size = 280,
      cols = list.length <= 5 ? list.length : 5,
      rows = Math.ceil(list.length / cols),
      views = opts[0]?.includes('angles') ? [0, 1.57, 3.14, -1.57] : [0.38]
    r.setSize(size, size)
    sheet.width = size * cols
    sheet.height = size * 2 * rows * views.length
    const checks = []
    const sizes = opts[0]?.includes('small') ? -1 : opts[0]?.includes('large') ? 1 : 0
    for (const [j, id] of list.entries())
      for (const [sex, body] of ['female', 'male'].entries()) {
        const look = {
          ...initial,
          hair: ids.indexOf(id),
          body,
          headSize: sizes,
          faceWidth: sizes,
          faceLength: sizes,
          hairColor: sizes ? '#2c7ccd' : '#d77642',
          hairMotion: 1,
          hat: 0,
        }
        const actor = new T.Group()
        scene.add(actor)
        const rig = new AthleteRig(actor, look),
          head = rig.head,
          paint = face(head, look),
          update = hair(head, look, r)
        const pose = {
          x: 0,
          y: 0,
          z: 0,
          yaw: 0,
          speed: 0,
          balance: 0,
          boost: 0,
          broken: 0,
          getup: 0,
          crawl: false,
          air: false,
          time: 0,
          out: false,
          finished: false,
        }
        for (let k = 0; k < 8; k++) {
          rig.update(1 / 60, pose, 'runner')
          paint(pose, 0)
        }
        const group = head.getObjectByName('Hiukset'),
          locks = group.children[1],
          parts = group.children.slice(2)
        const s = head.getWorldScale(new T.Vector3()).x,
          tall = [103, 105].includes(id),
          dim = s * (body === 'female' ? 1 : 0.86) * (tall ? 0.248 : 0.196)
        const cam = new T.OrthographicCamera(-dim, dim, dim, -dim, 0.01, 20)
        const pt = head.localToWorld(
          new T.Vector3(0, (body === 'female' ? 0.013 : -0.012) + (tall ? 0.044 : 0), -0.023),
        )
        for (const [v, yaw] of views.entries()) {
          cam.position.copy(pt).add(new T.Vector3(Math.sin(yaw), 0.035, Math.cos(yaw)))
          cam.lookAt(pt)
          r.render(scene, cam)
          const x = (j % cols) * size,
            y = ((Math.floor(j / cols) * 2 + sex) * views.length + v) * size
          ctx.drawImage(r.domElement, x, y)
          ctx.fillStyle = '#19273e'
          ctx.font = 'bold 14px sans-serif'
          ctx.fillText(look.hair + ' ' + hairNames[look.hair], x + 4, y + 17)
        }
        // Test protruding ear tips against the shell in head-local space.
        let earGap = Infinity,
          worst
        if ([58, 112, 115, 110, 109].includes(id) && parts.length) {
          const test = new T.Mesh(parts[0].geometry, parts[0].material),
            ray = new T.Raycaster(),
            p = head.getObjectByName('Kasvot').geometry.attributes.position
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i),
              y = p.getY(i),
              z = p.getZ(i)
            if (Math.abs(x) < (sex ? 0.072 : 0.093) || z > 0 || z < -0.07 || y > 0 || y < -0.07) continue
            ray.ray.origin.set(0, y, z)
            ray.ray.direction.set(Math.sign(x), 0, 0)
            const hit = ray.intersectObject(test, false).at(-1)
            if (hit && (hit.distance - Math.abs(x)) * 1000 < earGap) {
              earGap = (hit.distance - Math.abs(x)) * 1000
              worst = [x, y, z].map((v) => Math.round(v * 1000))
            }
          }
        }
        const rest = locks.geometry.attributes.position.array.slice(),
          fixed = parts.map((m) => m.geometry.attributes.position.array.slice())
        for (let k = 0; k < 60; k++) {
          actor.position.y = 0.12 * Math.sin(k / 9)
          update(k / 60, 1 / 60, 1)
        }
        const motion = rest.some((x, i) => x !== locks.geometry.attributes.position.array[i])
        const rigid = parts.every((m, j) => fixed[j].every((x, i) => x === m.geometry.attributes.position.array[i]))
        look.hairMotion = 0
        update(1, 1 / 60, 1)
        const reset = rest.every((x, i) => x === locks.geometry.attributes.position.array[i])
        const total = [locks, ...parts].reduce((n, m) => n + m.geometry.index.count, 0)
        // Rebuild with the opposite dye. Only the two silk draws may change.
        const other = new T.Group(),
          alt = { ...look, hairColor: '#52cc81' }
        hair(other, alt, r)
        const [base, dye, trim] = other.getObjectByName('Hiukset').children
        const ref = parts[0],
          colors = trim?.geometry.attributes.color.array
        const isolated =
          !!trim &&
          !base.material.color.equals(group.children[0].material.color) &&
          !dye.material.color.equals(locks.material.color) &&
          trim.material.color.equals(ref.material.color) &&
          trim.material.customProgramCacheKey() !== dye.material.customProgramCacheKey() &&
          colors.every((x, i) => x === ref.geometry.attributes.color.array[i]) &&
          !ref.geometry.hasAttribute('silkRest')
        other.traverse((o) => {
          if (o.isMesh) {
            o.geometry.dispose()
            o.material.dispose()
          }
        })
        let scales = true
        for (const size of [-1, 1, sizes]) {
          const next = { ...look, headSize: size, faceWidth: size, faceLength: size }
          paint.refresh(next)
          update.refit(next)
          const ratio = (1 + 0.1 * size) / (1 + 0.1 * sizes)
          for (const m of [locks, ...parts]) {
            const scale = m.getWorldScale(new T.Vector3()).x
            scales &&= Math.abs(scale / s - ratio) < 1e-5
          }
        }
        const restored = parts.every((m, j) => fixed[j].every((x, i) => x === m.geometry.attributes.position.array[i]))
        checks.push({
          isolated,
          scales,
          restored,
          index: look.hair,
          id,
          body,
          name: hairNames[look.hair],
          accessory: parts.map((m) => m.geometry.attributes.position.count),
          motion,
          rigid,
          reset,
          worst,
          earGap: Number.isFinite(earGap) ? +earGap.toFixed(2) : null,
          allFaces: total === cut(id).index.count,
        })
        actor.traverse((o) => {
          if (o.isMesh) {
            o.geometry.dispose()
            o.material.map?.dispose()
            o.material.dispose()
            o.skeleton?.dispose()
          }
        })
        scene.remove(actor)
        rig.dispose()
      }
    return { gpu, png: sheet.toDataURL(), checks }
  }, process.argv.slice(2))
  const { png, ...report } = data
  const file = 'qa/hat48-' + (process.argv[2] || 'after')
  writeFileSync(file + '.png', Buffer.from(png.split(',')[1], 'base64'))
  writeFileSync(file + '.json', JSON.stringify(report, null, 2))
  console.log(file, report.gpu, errors)
  assert.deepEqual(errors, [])
  console.log(report.checks.length, 'rig/style checks')
  for (const row of report.checks)
    assert(
      row.isolated &&
        row.scales &&
        row.restored &&
        (row.earGap === null || row.earGap > 0) &&
        row.accessory.length &&
        row.motion &&
        row.rigid &&
        row.reset &&
        row.allFaces,
      JSON.stringify(row),
    )
} finally {
  await browser.close()
}
