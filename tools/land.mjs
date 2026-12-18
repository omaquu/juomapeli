import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 1360, height: 768 } })
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(e.message))
try {
  for (const mode of process.argv.length > 2 ? process.argv.slice(2) : ['hub', 'race']) {
    await page.goto('http://127.0.0.1:5279/land.html?' + mode)
    await page.waitForFunction(() => window.view, null, { timeout: 10000 })
    const views =
      mode === 'race'
        ? {
            finish: [
              [0, 2.25, -65],
              [0, 1, -71],
            ],
            track: [
              [0, 2.4, 3],
              [0, 1, -6],
            ],
            gap: [
              [0, 2.2, -50],
              [0, 0.6, -56],
            ],
          }
        : mode === 'nocabin'
          ? {
              lake: [
                [0, 1.9, -6],
                [0, 1, -16],
              ],
            }
          : {
              hub: [
                [0, 1.9, 3.8],
                [0, 1, -1.7],
              ],
              porch: [
                [0, 1.9, -5.7],
                [0, 1, -14],
              ],
              rear: [
                [0, 1.9, -2],
                [0, 1, 3],
              ],
              board: [
                [-1.4, 1.5, 0.4],
                [-2.65, 1.5, -2.5],
              ],
              fire: [
                [2, 1.3, 1],
                [3, 1.05, -2.4],
              ],
            }
    if (mode === 'hub')
      views.side = [
        [0, 1.66, 1.6],
        [-4.5, 1.25, 1.03],
      ]
    if (mode === 'race') {
      const report = await page.evaluate(async () => {
        const { Ground } = await import('/src/world/landscape/Ground.ts'),
          { track } = await import('/src/world/TrackPlan.ts')
        let failures = 0,
          probes = 0
        for (let seed = 1; seed <= 200; seed++) {
          const course = track(seed),
            ground = new Ground(course)
          for (let i = 0; i <= course.finish; i++)
            for (let dx = -4; dx <= 4; dx++) {
              const h = ground.bed(course.path[i] + dx, -i)
              probes++
              if (!Number.isFinite(h) || h > -0.079) failures++
            }
          for (let i = course.water[0]; i <= course.water[1]; i++)
            for (let dx = -4; dx <= 4; dx++) {
              const h = ground.bed(course.path[58] + dx, -i)
              probes++
              if (h >= -0.29) failures++
            }
        }
        return { probes, failures }
      })
      console.log(report)
      if (report.failures) throw Error('ground overlaps track')
    }
    for (const [name, cam] of Object.entries(views)) {
      console.log(name, await page.evaluate(([a, b]) => window.view(a, b, 3), cam))
      await page.screenshot({ path: `qa/land-${name}.jpg`, quality: 92 })
    }
    if (mode === 'hub') {
      const result = await page.evaluate(() => {
        const { scene, renderer, view, cabin } = window
        const canv = renderer.domElement,
          ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
        ctx.canvas.width = canv.width
        ctx.canvas.height = canv.height
        function read(t) {
          view([0, 1.9, 3.8], [0, 1, -1.7], t)
          ctx.drawImage(canv, 0, 0)
          return ctx.getImageData(0, 0, canv.width, canv.height).data
        }
        const a = read(5),
          b = read(5.5)
        let changed = 0
        const strip = document.createElement('canvas')
        strip.width = 1440
        strip.height = 270
        const brush = strip.getContext('2d')
        for (let i = 0; i < 3; i++) {
          read(6 + i * 0.15)
          brush.drawImage(canv, 980, 340, 185, 138, 480 * i, 0, 240, 180)
          brush.drawImage(canv, 528, 276, 308, 232, 480 * i + 240, 0, 240, 180)
          brush.drawImage(canv, 540, 95, 300, 56, 480 * i, 180, 480, 90)
        }
        window.strip = strip.toDataURL('image/png').split(',')[1]
        for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 4) changed++
        let invalid = 0
        scene.traverse((o) => {
          if (
            o.isMesh &&
            (!o.geometry.attributes.position.array.every(Number.isFinite) ||
              (o.isInstancedMesh && !o.instanceMatrix.array.every(Number.isFinite)))
          )
            invalid++
        })
        const hits = cabin.boxes.filter(
          (o) => Math.abs(o.x) < 0.4 + o.w / 2 && Math.abs(o.z) < 0.4 + o.d / 2 && o.y + o.h / 2 > 0.0001,
        )
        return { changed, invalid, hits }
      })
      const fs = await import('node:fs/promises')
      await fs.writeFile('qa/land-motion.png', Buffer.from(await page.evaluate(() => window.strip), 'base64'))
      console.log(result)
      if (!result.changed || result.invalid || result.hits.length) throw Error('hub consistency')
    }
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
