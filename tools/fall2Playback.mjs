// With node tools/devLocal.mjs 5464. Local, clothed models only.
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 540 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('http://127.0.0.1:5464/actor.html')
  await page.waitForFunction(() => window.actors)
  const { png, results, worker } = await page.evaluate(async () => {
    const { default: R } = await loadPhysics()
    await R.init()
    const { PhysicsSimulation } = await import('/src/core/PhysicsSimulation.ts')
    const floor = { x: 0, z: 0, y: -0.5, w: 25, d: 48, h: 1 },
      wall = { x: 0, z: -8, y: 2, w: 20, d: 1, h: 4 }
    const neutral = { x: 0, z: 0, balance: 0, jump: false, boost: false, climb: false, crawl: false, rise: false }
    const sheet = document.createElement('canvas'),
      ctx = sheet.getContext('2d'),
      width = 320,
      height = 344
    sheet.width = width * 5
    sheet.height = height * 4
    renderer.setSize(width, height)
    cam.aspect = width / height
    cam.updateProjectionMatrix()
    const surface = new T.Mesh(new T.BoxGeometry(25, 1, 48), new T.MeshStandardMaterial({ color: '#78a57c' }))
    surface.position.y = -0.51
    const slab = new T.Mesh(new T.BoxGeometry(20, 4, 1), new T.MeshStandardMaterial({ color: '#bf7349' }))
    slab.position.set(0, 2, -8)
    scene.add(surface, slab)
    const results = []
    const world = (n) => n.getWorldPosition(new T.Vector3())
    for (const airborne of [false, true]) {
      show({ frames: 0 })
      slab.visible = airborne
      const s = new PhysicsSimulation({
        spawnX: 0,
        mode: 'solo',
        course: { boxes: airborne ? [floor, wall] : [floor], checks: [0], path: [], finish: 25, water: [22, 24] },
      })
      const tape = []
      for (let k = 0; k < 200 && !s.pose.down; k++) {
        s.tick({ ...neutral, z: -1, balance: airborne ? 0 : 1, jump: airborne && k === 60 })
        tape.push(s.frame())
      }
      if (!s.pose.down) throw Error('missing fall')
      const start = tape.length - 1
      for (let k = 0; k < 125; k++) {
        s.tick(neutral)
        tape.push(s.frame())
      }
      s.dispose()
      for (const [index, a] of actors.entries()) {
        actors.forEach((b) => (b.root.visible = b === a))
        const r = a.rig,
          stats = {
            airborne,
            model: index ? 'FBX' : 'GLB',
            frames: 0,
            hip: 0,
            rotation: 0,
            step: 0,
            sole: 0,
            restSole: 0,
            wrist: 0,
            head: 0,
            wall: 0,
          }
        const kit = new Set()
        r.model.traverseVisible((o) => kit.add(o.userData.kitPart))
        if (!kit.has('upper') || !kit.has('lower')) throw Error('kit not visible')
        let last
        for (const [k, { pose: p, rig }] of tape.entries()) {
          a.root.position.set(p.x, p.y, p.z)
          a.root.rotation.y = p.yaw
          a.update(1 / 60, p, 'carrier', p.down ? rig : undefined)
          a.root.updateMatrixWorld(true)
          const j = r.joints.map(world),
            t = k - start
          if (airborne && t >= -10 && t <= 9 && index) {
            const z = ['shoeL','shoeR'].flatMap(s=>[-.074,.184].map(q=>a.root.getObjectByName(s).localToWorld(new T.Vector3(0,-.126,q)).z))
            ;(stats.trace??=[]).push([t,p.z,Math.min(...z)])
          }
          if (p.down) {
            stats.frames++
            const pelvis = j[7].clone().lerp(j[9], 0.5)
            if (t >= 12) stats.hip = Math.max(stats.hip, pelvis.distanceTo(new T.Vector3().fromArray(rig)))
            if (t === 0) {
              stats.step = Math.max(...j.map((v, i) => v.distanceTo(last[i])))
              stats.joint = j.findIndex((v,i)=>v.distanceTo(last[i])===stats.step)
              stats.deltaZ = p.z-tape[k-1].pose.z
              stats.deltaY = p.y-tape[k-1].pose.y
            }
            for (const [i, n] of [0, 1, 2, 5, 6, 3, 4, 9, 10, 7, 8].entries()) {
              const expected = new T.Quaternion()
                .fromArray(rig, n * 7 + 3)
                .normalize()
                .multiply(r.vertical[i])
              const actual = r.joints[i].getWorldQuaternion(new T.Quaternion()).normalize()
              if (t >= 12) stats.rotation = Math.max(stats.rotation, actual.angleTo(expected))
            }
            for (const side of ['shoeL', 'shoeR'])
              for (const z of [-0.074, 0.184]) {
                const point = a.root
                  .getObjectByName(side)
                  .localToWorld(new T.Vector3(0, index ? -0.126 : -0.093, z))

                stats.sole = Math.max(stats.sole, -point.y)
                if (t > 100) stats.restSole = Math.max(stats.restSole, -point.y)
                if (airborne) stats.wall = Math.max(stats.wall, -point.z - 7.5)
              }
            stats.head = Math.max(stats.head, 0.126 - world(r.head).y)

            stats.wrist = Math.max(stats.wrist, -j[13].y, -j[14].y)
          }
          last = j
          const col = [-1, 0, 13, 28, 115].indexOf(t)
          if (col < 0) continue
          const target = j[7].clone().lerp(j[9], 0.5)
          target.y = Math.max(target.y, 0.73)
          cam.position.copy(target).add(new T.Vector3(5, 1.3, 1.8))
          cam.lookAt(target)
          renderer.render(scene, cam)
          const row = index + 2 * Number(airborne)
          ctx.drawImage(renderer.domElement, col * width, row * height)
          ctx.fillStyle = '#153343'
          ctx.font = 'bold 14px sans-serif'
          ctx.fillText(
            `${stats.model}   ${airborne ? 'Hyppy' : 'Tasapaino'}   ${Math.round((1000 * t) / 60)} ms`,
            col * width + 10,
            row * height + 24,
          )
        }
        results.push(stats)
      }
    }
    const { PhysicsClient } = await import('/src/core/PhysicsClient.ts')
    const client = new PhysicsClient(),
      worker = {}
    const until = async (test) => {
      const end = performance.now() + 8000
      while (!test(client.frame)) {
        if (performance.now() > end) throw Error('worker timeout: ' + JSON.stringify(client.frame?.pose))
        await new Promise((resolve) => setTimeout(resolve, 10))
      }
    }
    try {
      client.reset({
        mode: 'coop',
        spawnX: 0,
        rhythm: true,
        course: { boxes: [floor], checks: [0], path: [], finish: 25, water: [22, 24] },
      })
      client.input({ ...neutral, z: -1, balance: 1 })
      await until((f) => f?.pose.down)
      worker.size = client.frame.rig.length
      const first = client.frame.rig.buffer
      for (let n = 0; n < 5; n++) client.input({ ...neutral, rise: true })
      await until((f) => f?.pose.remount != null)
      worker.detached = first.byteLength === 0
      worker.empty = client.frame.rig.length === 0
      await until((f) => f?.pose.remount == null)
      worker.recovered = !client.frame.pose.down
    } finally {
      client.dispose()
    }
    return { results, worker, png: sheet.toDataURL() }
  })
  mkdirSync('qa', { recursive: true })
  writeFileSync('qa/fall2.png', Buffer.from(png.split(',')[1], 'base64'))
  writeFileSync('qa/fall2.json', JSON.stringify({ results, worker, errors }, null, 2))
  console.log(worker)
  assert.deepEqual(worker, { size: 77, detached: true, empty: true, recovered: true })
  console.table(results)
  assert.deepEqual(errors, [])
  for (const s of results) {
    assert(s.frames === 126 && s.hip < 0.001 && s.rotation < 0.001)
    assert(s.step < .19, `first impact jump: ${s.model} ${s.step}`)
    assert(s.restSole < 0.045 && s.sole < 0.09 && s.wall < 0.09, 'shoe clipping')
    assert(s.wrist < 0.06 && s.head < 0.06, 'wrist or head clipping')
  }
} finally {
  await browser.close()
}
