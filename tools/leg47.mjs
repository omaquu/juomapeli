// Start node tools/devLocal.mjs 5712 before running node tools/leg47.mjs.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa', { recursive: true })
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const p = await b.newPage({ viewport: { width: 1200, height: 900 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  await p.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5712') + '/kit.html')
  await p.waitForFunction(() => window.show)
  const data = await p.evaluate(async () => {
    const { initial } = await import('/src/core/Types.ts')
    const Actor = actors[1].constructor
    actors.splice(0).forEach((a) => a.dispose())
    const create = (hips, thigh, calf, body = 'female') => {
      const a = new Actor({
        ...initial,
        body,
        hips,
        thigh,
        calf,
        bottom: 4,
        kitMask: 3,
        outfit: 4,
        hair: 1,
        hosiery: 0,
        color: '#2389ba',
        bottomColor: '#2c3960',
      })
      scene.add(a.root)
      for (let i = 0; i < 8; i++) a.update(1 / 60, { speed: 0, time: i / 60, balance: 0, broken: 0 }, 'runner')
      a.root.updateMatrixWorld(true)
      const { lower, upper, skin } = parts(a)
      if ([lower, upper].some((m) => m.material.transparent || !m.visible || m.skeleton !== skin.skeleton))
        throw Error('kit')
      return a
    }
    // Measure both the welded source in bind metres and the final opaque
    // garment in the actor frame, after skinning and thigh-length correction.
    function points(actor, mesh) {
      const t = mesh.geometry.attributes.tailoring
      const inv = actor.root.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
      return Array.from({ length: t.count }, (_, i) =>
        mesh.userData.kitPart === 'lower'
          ? mesh.getVertexPosition(i, new T.Vector3()).applyMatrix4(inv)
          : new T.Vector3().fromBufferAttribute(t, i),
      )
    }
    // 10 mm horizontal triangle intersections: outer span, inner offset,
    // front-to-back span. Never measure shifted bones as a proxy for a panel.
    function sections(actor, posed = false) {
      const { lower, skin } = parts(actor),
        mesh = posed ? lower : skin
      const { index } = mesh.geometry
      const vec = points(actor, mesh)
      const rows = {}
      for (let i = 0; i < index.count; i += 3)
        for (let k = 0; k < 3; k++) {
          let a = vec[index.getX(i + k)],
            b = vec[index.getX(i + ((k + 1) % 3))]
          if (a.y > b.y) [a, b] = [b, a]
          for (let h = Math.ceil(a.y * 100) * 10; h < b.y * 1000 && h <= 1130; h += 10) {
            if (h < 130) continue
            const point = a.clone().lerp(b, (h / 1000 - a.y) / (b.y - a.y))
            const { x, z } = point.multiplyScalar(1000)
            const row = (rows[h] ??= { left: 0, right: 0, inner: Infinity, back: Infinity, front: -Infinity })
            row.left = Math.max(row.left, -x)
            row.right = Math.max(row.right, x)
            row.inner = Math.min(row.inner, Math.abs(x))
            row.back = Math.min(row.back, z)
            row.front = Math.max(row.front, z)
          }
        }
      const round = (n) => Math.round(n * 10) / 10
      return Object.fromEntries(
        Object.entries(rows).map(([h, v]) => [h, [v.left + v.right, v.inner, v.front - v.back].map(round)]),
      )
    }
    function audit(actor, reference) {
      const { skin, lower } = parts(actor),
        ref = parts(reference)
      const ob = { minDot: 1, inverted: 0, open: 0, crossed: 0, triangles: 0 }
      for (const mesh of [skin, lower]) {
        const {
          index,
          attributes: { tailoring: t },
        } = mesh.geometry
        const base = ref[mesh.userData.kitPart].geometry
        // Fitted hems change the index count. Only compare interior faces in
        // source order and require an exact three-corner material height match.
        const interior = (g) => {
          const ids = [],
            y = g.attributes.tailoring
          for (let i = 0; i < g.index.count; i += 3) {
            const corners = [0, 1, 2].map((k) => g.index.getX(i + k))
            if (corners.every((v) => y.getY(v) > 0.265 && y.getY(v) < 1.02)) ids.push(corners)
          }
          return ids
        }
        const from = interior(base),
          to = interior(mesh.geometry)
        if (from.length !== to.length || !to.length) throw Error('interior topology')
        const orig = points(reference, ref[mesh.userData.kitPart]),
          pos = points(actor, mesh),
          edges = new Map()
        const u = new T.Vector3(),
          v = new T.Vector3(),
          n = new T.Vector3(),
          q = new T.Vector3()
        for (let i = 0; i < index.count; i += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k))
          for (const [x, y] of [
            [a, b],
            [b, c],
            [c, a],
          ]) {
            if (t.getY(x) < 0.265 || t.getY(x) > 1.02 || t.getY(y) < 0.265 || t.getY(y) > 1.02) continue
            const key = Math.min(x, y) * t.count + Math.max(x, y)
            edges.set(key, (edges.get(key) ?? 0) + 1)
          }
        }
        for (const [i, corners] of to.entries()) {
          for (const [k, id] of corners.entries()) {
            const other = from[i][k]
            if (t.getY(id) !== base.attributes.tailoring.getY(other)) throw Error('material order')
            if (orig[other].x * pos[id].x < 0 && t.getY(id) < 0.83) ob.crossed++
          }
          function face(vertices, normal, [a, b, c]) {
            normal
              .crossVectors(u.subVectors(vertices[b], vertices[a]), v.subVectors(vertices[c], vertices[a]))
              .normalize()
          }
          face(orig, n, from[i])
          face(pos, q, corners)
          const dot = n.dot(q)
          ob.triangles++
          ob.minDot = Math.min(ob.minDot, dot)
          if (!(dot > 0)) ob.inverted++
        }
        ob.open += [...edges.values()].filter((n) => n === 1).length
      }
      return ob
    }
    const sample = {}
    for (const [j, args] of [
      [0, 0, 0],
      [1, 0.85, 0.35],
      [1, 1, 1],
    ].entries()) {
      const a = create(...args)
      sample[j] = { body: sections(a), kit: sections(a, true), audit: audit(a, actors[0] ?? a) }
      a.root.position.x = (j - 1) * 0.84
      actors.push(a)
    }
    camera.position.set(0, 0.92, 4.35)
    camera.lookAt(0, 0.92, 0)
    r.render(scene, camera)
    if (r.getContext().getError()) throw Error('WebGL')
    const checks = {}
    for (const [j, key] of ['hips', 'thigh', 'calf'].entries())
      for (const d of [-1, -0.5, 0.5, 1]) {
        const args = [0, 0, 0]
        args[j] = d
        checks[key + d] = args
      }
    for (const h of [-1, 1]) for (const t of [-1, 1]) for (const c of [-1, 1]) checks[[h, t, c].join(',')] = [h, t, c]
    for (const [key, args] of Object.entries(checks)) {
      const a = create(...args),
        body = sections(a),
        kit = sections(a, true)
      sample[key] = { body, kit, audit: audit(a, actors[0]) }
      a.dispose()
    }
    const glb = []
    for (const n of [-1, 0, 1]) {
      const a = create(n, n, n, 'male')
      const kit = sections(a, true)
      glb.push([350, 700, 900].map((h) => kit[h][0]))
      a.dispose()
    }
    return { sample, glb }
  })
  const { sample, glb } = data
  const out = 'qa/leg47'
  await p.screenshot({ path: out + '.png' })
  for (const [name, yaw, speed] of [
    ['side', Math.PI / 2, 0],
    ['run', 0.78, 8],
    ['back', Math.PI, 0],
  ]) {
    await p.evaluate(
      async ([yaw, speed]) => {
        const deadline = performance.now() + 8000
        for (const a of actors) {
          const cloth = parts(a).lower.userData.cloth
          while (!cloth?.frames && performance.now() < deadline) await new Promise((r) => setTimeout(r, 10))
          if (!cloth?.frames || !Number.isFinite(cloth.max))
            throw Error('missing or non-finite cloth reply: ' + JSON.stringify(cloth))
          a.root.rotation.y = yaw
          for (let i = 0; i < 24; i++) a.update(1 / 60, { speed, time: i / 60, balance: 0, broken: 0 }, 'runner')
          a.root.updateMatrixWorld(true)
          const { lower } = parts(a)
          for (let i = 0; i < lower.geometry.attributes.position.count; i++) {
            if (!Number.isFinite(lower.getVertexPosition(i, new T.Vector3()).length())) {
              const g = lower.geometry,
                get = (att) => new T.Vector3().fromBufferAttribute(att, i).toArray()
              throw Error(
                JSON.stringify({
                  actor: actors.indexOf(a),
                  speed,
                  i,
                  pos: get(g.attributes.position),
                  draft: get(g.attributes.tailoring),
                  weights: get(g.attributes.skinWeight),
                  badBones: lower.skeleton.bones
                    .filter((b) => !b.matrixWorld.elements.every(Number.isFinite))
                    .map((b) => b.name),
                  morph: g.morphAttributes.position.map(get),
                  inf: lower.morphTargetInfluences,
                }),
              )
            }
          }
        }
        r.render(scene, camera)
        if (r.getContext().getError()) throw Error('WebGL')
      },
      [yaw, speed],
    )
    await p.screenshot({ path: out + '-' + name + '.png' })
  }
  const summary = Object.fromEntries(
    Object.entries(sample).map(([k, v]) => [
      k,
      { ...v.audit, ...Object.fromEntries([250, 350, 540, 700, 780, 900, 1020].map((h) => [h, v.kit[h][0]])) },
    ]),
  )
  writeFileSync(out + '.json', JSON.stringify({ summary, preset: sample[1], glb }))
  assert.deepEqual(errors, [])
  console.table(summary)
  console.log('GLB', glb)
  for (const i of [0, 1, 2]) assert.ok(glb[0][i] < glb[1][i] && glb[1][i] < glb[2][i])
  if (existsSync('qa/leg47-before.json')) {
    const baseline = JSON.parse(readFileSync('qa/leg47-before.json', 'utf8'))[0]
    // The new tailoring pass also compresses the neutral athlete under the
    // leggings. Allow that ease, not a rescale of the ankle or silhouette.
    assert.deepEqual(sample[0].body[160], baseline.body[160])
    for (const key of ['body', 'kit'])
      for (let h = 270; h <= 990; h += 10) {
        assert.ok(Math.abs(sample[0][key][h][0] - baseline[key][h][0]) < 9, key + ' neutral ' + h)
      }
  }
  assert.ok(sample[1].kit[900][0] > sample[0].kit[900][0] * 1.18, 'wider hips under compression fabric')
  for (const k of [1, 2]) {
    const { kit } = sample[k]
    for (let h = 550; h <= 830; h += 10) {
      const delta = kit[h + 10][0] - kit[h][0]
      assert.ok(delta >= 0 && delta < 14, `taper ${h} ${delta}`)
    }
  }
  for (const [key, section] of [
    ['hips', 900],
    ['thigh', 700],
    ['calf', 350],
  ]) {
    let prev = 0
    for (const n of [-1, -0.5, 0, 0.5, 1]) {
      const width = sample[n ? key + n : 0].kit[section][0]
      assert.ok(width > prev + 3, `${key} at ${n}`)
      prev = width
    }
  }
  for (const [k, v] of Object.entries(sample)) {
    assert.deepEqual(v.body[160], sample[0].body[160], 'ankles ' + k)
    assert.equal(v.audit.crossed + v.audit.inverted + v.audit.open, 0, 'seams, sign and normals ' + k)
  }
  for (const h of [350, 700, 900]) {
    const key = { 350: 'calf', 700: 'thigh', 900: 'hips' }[h]
    for (const other of ['hips', 'thigh', 'calf'].filter((d) => d !== key)) {
      assert.ok(Math.abs(sample[other + 1].kit[h][0] - sample[0].kit[h][0]) < 4, `${other} at ${h}`)
    }
  }
} finally {
  await b.close()
}
