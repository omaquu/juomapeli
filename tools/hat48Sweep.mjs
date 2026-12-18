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
    const { initial } = await import('/src/core/Types.ts')
    const { capRows, knitRows } = await import('/src/customization/KumpuCaps.ts')
    // Same hem sampling as tools/coiffChecks.js. Count all source vertices
    // across both draws, not just the lock buffer from the pre-split model.
    // Independently measure hair in the installed hat's own pattern coordinates.
    // Test both lining and locks; include samples along edges spanning the hem.
    function clearance(mesh, gear, hat, out, tag) {
      const g = mesh.geometry,
        p = g.attributes.position,
        idx = g.index.array
      const knit = [3, 8, 9].includes(hat),
        rows = knit ? knitRows : capRows
      const a = new T.Vector3(),
        b = new T.Vector3(),
        v = new T.Vector3()
      const inv = gear.matrix.clone().invert()
      function sample({ x, y, z }) {
        const hem = knit ? 167 + 18 * Math.cos(Math.atan2(z, x + 5)) : 172
        if (y < hem) return
        let j = 1
        while (j < rows.length - 1 && y > rows[j][0]) j++
        const r = rows[j - 1],
          s = rows[j],
          t = Math.max(0, (y - r[0]) / (s[0] - r[0]))
        const val = (k) => r[k] + t * (s[k] - r[k])
        const cuff = knit && y < hem + 4 ? Math.hypot((x + 5) / 121, z / 111) : 0
        const ratio = t > 1 ? 100 : Math.max(cuff, Math.hypot((x - val(3)) / val(1), z / val(2)))
        if (ratio > out.worst) {
          out.worst = ratio
          out.where = tag
        }
        out.samples++
      }
      for (let i = 0; i < p.count; i++) sample(a.fromBufferAttribute(p, i).applyMatrix4(inv).multiplyScalar(1000))
      for (let i = 0; i < idx.length; i++) {
        const k = idx[i],
          l = idx[i % 3 === 2 ? i - 2 : i + 1]
        if (k > l) continue
        const y1 = ((p.getY(k) - gear.position.y) * 1000) / gear.scale.y,
          y2 = ((p.getY(l) - gear.position.y) * 1000) / gear.scale.y
        if (Math.min(y1, y2) > 186 || Math.max(y1, y2) < 149) continue
        a.fromBufferAttribute(p, k).applyMatrix4(inv).multiplyScalar(1000)
        b.fromBufferAttribute(p, l).applyMatrix4(inv).multiplyScalar(1000)
        for (let m = 1; m < 5; m++) sample(v.lerpVectors(a, b, m / 5))
      }
    }

    const domes = {},
      head = new T.Group(),
      gear = new T.Group(),
      changed = [],
      distinct = [],
      bad = []
    gear.name = 'Päähine'
    gear.rotation.y = -Math.PI / 2
    head.add(gear)
    let cases = 0
    for (const body of ['male', 'female']) {
      const signatures = new Set()
      for (const [index, name] of hairNames.entries()) {
        const src = ids[index] ? cut(ids[index]) : null
        for (let hat = 0; hat <= 9; hat++) {
          const look = { ...initial, body, hat, hair: index, hairMotion: 1 }
          const update = hair(head, look),
            group = head.getObjectByName('Hiukset'),
            [root, locks, acc] = group.children
          const tag = body + ' ' + name + ' ' + hat,
            p = locks.geometry.attributes.position
          if (!hat) {
            if (src) {
              const vertices = p.count + (acc?.geometry.attributes.position.count ?? 0)
              const indices = locks.geometry.index.count + (acc?.geometry.index.count ?? 0)
              if (vertices !== src.attributes.position.count || indices !== src.index.count)
                bad.push(tag + ' missing source')
            }
            if (acc) changed.push([index, name, body])
            let h = 2166136261
            for (const u of new Uint32Array(p.array.buffer)) h = Math.imul(h ^ u, 16777619)
            signatures.add(h)
          } else if (acc) bad.push(tag + ' stacked accessory')
          const rest = p.array.slice()
          update(0, 0, 0)
          gear.updateMatrix()
          for (let i = 1; i <= 5; i++) update(i / 30, 1 / 30, 1)
          if (!p.array.every(Number.isFinite)) bad.push(tag + ' NaN')
          if (!hat && p.array.every((x, j) => x === rest[j])) bad.push(tag + ' no motion')
          if ([1, 3, 4, 6, 8, 9].includes(hat)) {
            const out = (domes[hat] ??= { samples: 0, worst: 0 })
            for (const m of [root, locks]) clearance(m, gear, hat, out, tag)
          }
          look.hairMotion = 0
          update(0.2, 1 / 30, 1)
          if (!p.array.every((x, j) => x === rest[j])) bad.push(tag + ' reset')
          group.children.forEach((o) => {
            o.geometry.dispose()
            o.material.dispose()
          })
          head.remove(group)
          cases++
        }
        src?.dispose()
      }
      distinct.push(signatures.size)
    }
    return { cases, domes, changed, distinct, bad }
  })
  console.log(data.cases, data.domes, data.distinct, data.changed.length, data.bad.slice(0, 5), errors)
  writeFileSync('qa/hat48-sweep.json', JSON.stringify({ ...data, errors }, null, 2))
  assert.deepEqual(errors, [])
  assert.deepEqual(data.bad, [])
  assert.equal(data.cases, 4000)
  assert.deepEqual(data.distinct, [200, 200])
  assert.equal(data.changed.length, 26)
  assert(Object.values(data.domes).every((d) => d.worst < 0.993 && d.samples > 0))
} finally {
  await browser.close()
}
