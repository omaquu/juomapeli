import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 540, height: 450 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
try {
  await page.goto('http://127.0.0.1:5418/actor.html')
  await page.waitForFunction(() => window.actors)
  const { png, results } = await page.evaluate(async () => {
    const { Team, standing } = await import('/src/entities/Team.ts'),
      { initial } = await import('/src/core/Types.ts')
    const { default: R } = await window.loadPhysics()
    await R.init()
    const { RagdollController } = await import('/src/entities/RagdollController.ts')
    const v = () => new T.Vector3(),
      world = (node) => node.getWorldPosition(v())
    const snapshot = document.createElement('canvas'),
      ctx = snapshot.getContext('2d')
    const w = 308,
      h = 374
    snapshot.width = w * 5
    snapshot.height = h * 4
    renderer.setSize(w, h)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    const results = []
    function capture(actor, row, col, offset = 0, distance = 4.9) {
      const target = actor.root.position.clone()
      target.y += 0.92
      cam.position.copy(target).add(new T.Vector3(Math.sin(offset) * distance, 0.1, Math.cos(offset) * distance))
      cam.lookAt(target)
      renderer.render(scene, cam)
      ctx.drawImage(renderer.domElement, col * w, row * h)
    }
    for (const [i, a] of actors.entries()) {
      actors.forEach((o) => (o.root.visible = o === a))
      let last,
        travel = 0,
        peakHand = 0,
        peakFoot = 0,
        peakHead = 0,
        peakGap = 0,
        ragError = 0,
        handSpan = 0
      const dt = 1 / 60
      for (let k = 0; k < 480; k++) {
        const p = standing(Math.sin(k / 60) * 0.86)
        p.speed = Math.max(0, Math.min(8.7, (k - 30) * 0.065, (355 - k) * 0.08))
        p.air = k >= 240 && k < 271
        p.finished = k >= 396
        p.time = k * dt
        travel += p.speed * dt
        a.root.position.set(
          Math.sin(travel * 0.15),
          p.air ? 0.53 * Math.sin((Math.PI * (k - 240)) / 31) : 0,
          travel,
        )
        a.root.rotation.y = p.yaw
        a.update(dt, p, 'runner')
        const j = a.rig.joints.map((n) => a.root.worldToLocal(world(n)))
        if (!j.every((p) => Number.isFinite(p.x + p.y + p.z))) throw Error('non-finite moving rig')
        if (k === 12 && !i)
          handSpan = world(a.rig.joints[13]).distanceTo(world(a.root.getObjectByName('middle_04_leaf_l')))
        if (last) {
          const delta = Math.max(...[13, 14].map((n) => last[n].distanceTo(j[n])))

          peakHand = Math.max(peakHand, delta)
          peakFoot = Math.max(peakFoot, ...[11, 12].map((n) => last[n].distanceTo(j[n])))
          peakHead = Math.max(peakHead, last[2].distanceTo(j[2]))
        }
        if (!i) {
          const weights = Array.from(a.rig.clips.actions.values()).reduce((s, c) => s + c.getEffectiveWeight(), 0)
          peakGap = Math.max(peakGap, Math.abs(1 - weights))
        }
        last = j
        const col = [18, 60, 182, 259, 459].indexOf(k)
        if (col >= 0) capture(a, i, col, [0, -0.8, 2.4, 0.56, 0][col])
      }
      const wld = new R.World({ x: 0, y: -9.81, z: 0 })
      wld.createCollider(R.ColliderDesc.cuboid(5, 0.1, 5).setTranslation(0, -0.1, 0))
      const p = { ...standing(0.6), x: i ? 1 : -1, z: 0.75, down: true }
      const rag = new RagdollController(wld, p, 0.5, 3),
        data = new Float32Array(77)
      for (let k = 0; k < 103; k++) wld.step()
      rag.write(data)
      a.root.rotation.y = p.yaw
      a.root.position.set(p.x, 0, p.z)
      a.update(dt, p, 'runner', data)
      const rig = a.rig
      ragError = world(rig.joints[7]).lerp(world(rig.joints[9]), 0.5).distanceTo(v().fromArray(data))
      ;[0, 1, 2, 5, 6, 3, 4, 9, 10, 7, 8].forEach((index, k) => {
        const goal = new T.Quaternion()
          .fromArray(data, index * 7 + 3)
          .normalize()
          .multiply(rig.vertical[k])
        ragError = Math.max(ragError, goal.angleTo(rig.joints[k].getWorldQuaternion(new T.Quaternion())))
      })
      wld.free()
      results.push({ body: i ? 'FBX' : 'GLB', peakHand, peakFoot, peakHead, peakGap, ragError, handSpan })
      if (
        !(ragError < 0.001) ||
        peakGap > 0.0001 ||
        (!i && (handSpan < 0.145 || peakHand > 0.18 || peakHead > 0.055 || peakFoot > 0.22))
      )
        throw Error(JSON.stringify(results))
    }
    actors.forEach((a) => a.dispose())
    const alt = { ...initial, body: 'female', color: '#196ac5', hair: 1 }
    for (const [row, male] of [true, false].entries()) {
      for (const [col, mode] of ['bags', 'paper', 'beer', 'coop', 'solo'].entries()) {
        const t = new Team(
          scene,
          male ? initial : alt,
          mode,
          mode === 'coop' || mode === 'solo' ? (male ? alt : initial) : undefined,
          'pose',
        )
        const pose = { ...standing(0.9), speed: 4.7, crawl: mode === 'solo' }
        let grip = 0
        for (let k = 0; k < 80; k++) {
          pose.z += pose.speed / 60
          pose.yaw = 0.75 + 0.33 * Math.sin(k / 25)
          pose.time = k / 60
          t.draw(1 / 60, { pose, rig: new Float32Array(), bottles: new Float32Array() }, true)
          if (t.bag)
            for (const [i, g] of t.bag.bags.entries())
              grip = Math.max(grip, world(t.actor.rig.joints[13 + i]).distanceTo(world(g)))
        }
        capture(t.actor, row + 2, col, mode === 'solo' ? -1 : 0, mode === 'solo' ? 6.65 : 5.55)
        const box = new T.Box3().setFromObject(t.actor.root, true)
        results.push({ mode, male, grip, height: box.max.y })
        if (
          !Number.isFinite(box.max.y + grip) ||
          box.max.y > 2.3 ||
          grip > 0.001 ||
          (pose.crawl && box.max.y > 0.83)
        )
          throw Error('invalid actor bounds or grip')
        t.dispose()
      }
    }
    renderer.render(scene, cam)
    results.push(renderer.info.memory)
    return { png: snapshot.toDataURL(), results }
  })
  mkdirSync('qa', { recursive: true })
  writeFileSync('qa/gait-transitions.png', Buffer.from(png.split(',')[1], 'base64'))
  writeFileSync('qa/gait-transitions.json', JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results))
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
