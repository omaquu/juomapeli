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
      { ids } = await import('/src/entities/portrait/Cuts.ts'),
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
    const list = opts.length > 1 ? opts.slice(1).map(Number) : [...ids].sort((a, b) => a - b)
    const size = list.length > 30 ? 144 : 300,
      cols = list.length > 30 ? 10 : 4
    const camera = new T.OrthographicCamera(-21, 21, 21, -21, 1, 160)
    r.setSize(size, size)
    sheet.width = size * cols
    sheet.height = size * Math.ceil(list.length / cols)
    const rows = {}
    for (const [j, id] of list.entries()) {
      const g = cut(id),
        p = g.attributes.position,
        a = g.index.array
      const parent = Array.from({ length: p.count }, (_, i) => i)
      const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])))
      for (let i = 0; i < a.length; i += 3) {
        const v = find(a[i])
        parent[find(a[i + 1])] = v
        parent[find(a[i + 2])] = v
      }
      const parts = new Map(),
        colors = []
      for (let i = 0; i < p.count; i++) {
        const k = find(i)
        if (!parts.has(k)) parts.set(k, { key: i, n: 0, last: 0, num: parts.size, box: new T.Box3() })
        const v = parts.get(k)
        v.n++
        v.last = i
        v.box.expandByPoint(new T.Vector3().fromBufferAttribute(p, i))
        const c = new T.Color().setHSL((v.num * 0.618 + 0.03) % 1, 0.74, 0.62)
        colors.push(...c.toArray())
      }
      rows[id] = [...parts.values()].map(({ key, n, last, num, box }) => [
        num,
        key,
        last,
        n,
        ...box.min
          .toArray()
          .concat(box.max.toArray())
          .map((x) => +x.toFixed(1)),
      ])
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      g.computeVertexNormals()
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }))
      scene.add(m)
      const yaw = Number(opts[0]?.split('_')[1] ?? 0.36)
      camera.position.set(75 * Math.sin(yaw), 12, 75 * Math.cos(yaw))
      camera.lookAt(0, 0, 0)
      r.render(scene, camera)
      const x = (j % cols) * size,
        y = Math.floor(j / cols) * size
      ctx.drawImage(r.domElement, x, y)
      ctx.fillStyle = '#19273e'
      ctx.font = 'bold 14px sans-serif'
      ctx.fillText(id, x + 3, y + 15)
      scene.remove(m)
      g.dispose()
      m.material.dispose()
    }
    return { gpu, png: sheet.toDataURL(), rows }
  }, process.argv.slice(2))
  const { png, ...report } = data
  const file = 'qa/hat48-' + (process.argv[2] || 'parts')
  writeFileSync(file + '.png', Buffer.from(png.split(',')[1], 'base64'))
  writeFileSync(file + '.json', JSON.stringify(report))
  console.log(file, report.gpu, errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
