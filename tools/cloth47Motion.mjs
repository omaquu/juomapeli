// Real-time reception and sampled jump/reset checks, plus monotonic slider sweeps.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
try {
  const p = await browser.newPage({ viewport: { width: 720, height: 760 } }),
    errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5658') + '/kit.html')
  await p.waitForFunction(() => window.actors?.length === 2)
  const report = await p.evaluate(async () => {
    const { initial } = await import('/src/core/Types.ts'),
      Actor = actors[0].constructor
    const pose = { time: 0, speed: 7, air: false, down: false, crawl: false, mud: false, balance: 0, weather: 'storm' }
    const gl = r.getContext(),
      gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    const pause = () => new Promise((resolve) => setTimeout(resolve, 1))
    async function check(body, cut, motion, hz = 60, raf = false) {
      actors.splice(0).forEach((n) => n.dispose())
      const look = {
        ...initial,
        body,
        motion,
        outfit: cut,
        bottom: cut,
        color: '#136dab',
        accent: '#fffbed',
        bottomColor: '#3460a2',
      }
      const a = new Actor(look)
      scene.add(a.root)
      actors.push(a)
      const kit = parts(a)
      const panels = ['upper', 'lower', 'skirt']
        .filter((n) => kit[n])
        .map((n) => {
          const m = kit[n],
            buffer = m.geometry.attributes.position.array
          return {
            m,
            n,
            buffer,
            original: buffer.slice(),
            prev: buffer.slice(),
            step: 0,
            max: 0,
            frames: 0,
            disabled: 0,
          }
        })
      const shot = () => {
        camera.position.set(1.47, 1.26, 1.94)
        camera.lookAt(0, 1.06, 0)
        r.render(scene, camera)
      }
      const units = body === 'female' ? 1130 : 1840
      const start = performance.now()
      let delta = 0
      for (let f = 0; f < hz; f++) {
        const t = f / hz,
          jump = t > 0.33 && t < 0.71
        a.root.position.y = jump ? 0.28 * Math.sin(((t - 0.33) * Math.PI) / 0.38) : 0
        a.update(1 / hz, { ...pose, time: t, air: jump }, 'runner')
        a.root.updateMatrixWorld(true)
        if (raf) {
          shot()
          await new Promise((resolve) => requestAnimationFrame(resolve))
        } else if (motion) {
          delta += 1 / hz
          if (delta >= 1 / 62) {
            const start = performance.now()
            while (panels.some((d) => !(d.m.userData.cloth?.frames > d.frames))) {
              if (performance.now() - start > 5000) throw Error('Missing reply')
              await pause()
            }
            delta = 0
          }
        }
        for (const d of panels) {
          const { buffer, prev, m } = d
          if (!motion && m.morphTargetInfluences.some((x) => x !== 0)) throw Error('Disabled influence')
          for (let j = 0; j < buffer.length; j += 3) {
            const step2 =
              (buffer[j] - prev[j]) ** 2 + (buffer[j + 1] - prev[j + 1]) ** 2 + (buffer[j + 2] - prev[j + 2]) ** 2
            d.step = Math.max(d.step, step2)
          }
          prev.set(buffer)
          d.frames = m.userData.cloth?.frames ?? 0
          d.max = Math.max(d.max, m.userData.cloth?.max ?? 0)
        }
      }
      const elapsed = performance.now() - start
      // A previous reply must not reanimate an old panel after reset.
      a.update(0.04, pose, 'runner')
      look.motion = 0
      a.update(1 / 60, pose, 'runner')
      await new Promise((resolve) => setTimeout(resolve, 45))
      for (const { buffer, original, m } of panels) {
        if (buffer.some((v, i) => original[i] !== v) || m.morphTargetInfluences.some((x) => x !== 0))
          throw Error('Stale cloth after reset')
      }
      return {
        body,
        cut,
        motion,
        hz,
        raf,
        elapsed,
        ...Object.fromEntries(
          panels.map(({ n, max, step, frames }) => [n, { max: max * 1000, step: Math.sqrt(step) * units, frames }]),
        ),
      }
    }
    const rows = []
    for (const body of ['female', 'male'])
      for (const cut of [6, 10]) {
        for (const s of [0, 0.25, 0.65, 1]) rows.push(await check(body, cut, s))
        if (cut === 10) {
          for (const hz of [30, 144]) rows.push(await check(body, cut, 1, hz))
          rows.push(await check(body, cut, 1, 60, true))
        }
      }
    return { gpu, rows }
  })
  writeFileSync('qa/cloth47-motion.json', JSON.stringify({ ...report, errors }, null, 2))
  for (const row of report.rows) {
    const { body, cut, motion, hz, raf } = row
    const ref = report.rows.find((o) => o.body === body && o.cut === cut && o.motion === 1 && o.hz === 60 && !o.raf)
    for (const n of ['upper', 'lower', 'skirt'])
      if (row[n]) {
        if (!raf && hz === 60) assert(Math.abs(ref[n].max * motion - row[n].max) < 0.03, JSON.stringify(row))
        assert(motion ? row[n].frames >= 3 && row[n].max > 0 : row[n].step === 0)
      }
  }
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    report.gpu,
    report.rows.length,
    report.rows.filter((o) => o.raf),
  )
} finally {
  await browser.close()
}