import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const p = await browser.newPage({ viewport: { width: 1080, height: 840 } })
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text())
})
try {
  await p.goto((process.env.DEV||'http://localhost:5278')+'/actor.html')
  await p.waitForFunction(() => window.actors)
  await p.evaluate(()=>show({frames:0})) // fresh spectator, no prior stride to blend
  console.log(
    await p.evaluate(async () => {
      const { default: R } = await window.loadPhysics()
      await R.init()
      const { RagdollController } = await import('/src/entities/RagdollController.ts')
      const w = new R.World({ x: 0, y: -9.81, z: 0 })
      w.createCollider(R.ColliderDesc.cuboid(5, 0.1, 5).setTranslation(0, -0.1, 0))
      const pose = { x: 0, y: 0, z: 0, speed: 0, yaw: 0.52, air: false, down: true, mud: false, balance: 0 }
      const rig = new Float32Array(77),
        rag = new RagdollController(w, pose, 0, 3)
      for (let i = 0; i < 103; i++) w.step()
      rag.write(rig)
      const metrics = []
      for (const [i, a] of actors.entries()) {
        a.root.rotation.y = pose.yaw
        a.root.position.set(i ? 1 : -1, 0, 0)
        const local = rig.map((v, k) => (k % 7 === 0 ? v + a.root.position.x : v))
        a.update(0.016, pose, 'beer', local)
        scene.updateMatrixWorld(true)
        const j = a.rig.joints,
          avg = j[7].getWorldPosition(new T.Vector3()).lerp(j[9].getWorldPosition(new T.Vector3()), 0.5)
        const error = avg.distanceTo(new T.Vector3().fromArray(local))
        if (!Number.isFinite(error) || error > 0.001) throw Error('hip error ' + error)
        const q = new T.Quaternion(),
          expected = new T.Quaternion(),
          angles = []
        ;[0, 1, 2, 5, 6, 3, 4, 9, 10, 7, 8].forEach((index, k) => {
          const goal = expected
            .fromArray(local, index * 7 + 3)
            .normalize()
            .multiply(a.rig.vertical[k])
          angles.push(goal.angleTo(j[k].getWorldQuaternion(q)))
        })
        if (Math.max(...angles) > 0.001) throw Error('bad joint')
        metrics.push({ error, angle: Math.max(...angles) })
      }
      cam.position.set(1.7, 4.7, 6)
      cam.lookAt(0, 0, 0.9)
      renderer.render(scene, cam)
      w.free()
      return metrics
    }),
  )
  await p.screenshot({ path: 'qa/actor-fall.png' })
} finally {
  await browser.close()
}
