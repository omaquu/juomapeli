import { chromium } from 'playwright'
import { writeFileSync, mkdirSync } from 'node:fs'

const label = process.argv[2] || 'after'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({ viewport: { width: 640, height: 540 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
mkdirSync('qa', { recursive: true })
try {
  await page.goto('http://127.0.0.1:5418/actor.html')
  await page.waitForFunction(() => window.actors)
  const { png, stats } = await page.evaluate((label) => {
    const canvas = document.createElement('canvas'),
      ctx = canvas.getContext('2d')
    const w = 265,
      h = 364
    canvas.width = w * 6
    canvas.height = h * 4
    renderer.setSize(w, h)
    cam.aspect = w / h
    cam.updateProjectionMatrix()
    cam.position.set(0, 0.95, 4.76)
    cam.lookAt(0, 0.95, 0)
    const [a, b] = actors

    const pos = (actor, obj) => actor.root.worldToLocal(obj.getWorldPosition(new T.Vector3()))
    const stats = []
    let t = 0
    function step(speed, air = false) {
      t += 1 / 60
      for (const actor of actors) {
        actor.root.position.z += speed / 60
        actor.update(1 / 60, { speed, time: t, balance: 0, air }, 'runner')
      }
    }
    function draw(row, col, yaw, actor = a) {
      for (const other of actors) other.root.visible = other === actor
      actor.root.rotation.y = yaw
      actor.root.position.x = 0
      const z = actor.root.position.z
      cam.position.z = z + 4.76
      cam.lookAt(0, 0.95, z)
      renderer.render(scene, cam)
      ctx.drawImage(renderer.domElement, col * w, row * h)
    }
    for (const [row, speed] of [0, 1.35, 5, 8.5].entries()) {
      const angles = [
        [0, 1.57, 3.14, -1.57, 0.72, 0],
        [1.57, 1.57, 1.57, 0, 3.14, -0.85],
        [1.57, 1.57, 1.57, 0, 3.14, 0.85],
        [-1.57, -1.57, -1.57, 0.5, 2.7, -1.57],
      ][row]
      const bins = actors.map(() => ({
        elbow: [],
        split: [],
        hands: [],
        head: [],
        contact: [],
        slip: [],
        soleSlip: [],
        last: [],
      }))
      for (let k = 0; k < 132; k++) {
        step(speed)
        if (k < 60) continue
        actors.forEach((actor, i) => {
          const m = bins[i],
            j = actor.rig.joints.map((o) => pos(actor, o)),
            p = j[3].clone().sub(j[4]),
            q = j[13].clone().sub(j[4])
          m.elbow.push((p.angleTo(q) * 180) / Math.PI)
          m.hands.push(j[13].x)
          m.head.push(j[2].z - j[0].z)
          m.split.push(j[11].z - j[12].z)
          const low = ['shoeL', 'shoeR'].map((name, n) => {
            const shoe = actor.root.getObjectByName(name),
              height = i ? -0.126 : -0.093
            const sole = [-0.074, 0.184].map((z) =>
              actor.root.worldToLocal(shoe.localToWorld(new T.Vector3(0, height, z))),
            )
            const y = Math.min(...sole.map((v) => v.y))
            const z = j[11 + n].z
            if (y < 0.003 && m.last[n]?.y < 0.003) {
              m.slip.push(Math.abs((z - m.last[n].z) * 60 + speed))
              const tip = sole[1].y + m.last[n].sole[1].y < sole[0].y + m.last[n].sole[0].y ? 1 : 0
              m.soleSlip.push(Math.abs((sole[tip].z - m.last[n].sole[tip].z) * 60 + speed))
            }
            m.last[n] = { y, z, sole }
            return y
          })
          m.contact.push(Math.min(...low))
        })
        const col = [60, 65, 70, 75, 80, 85].indexOf(k)
        if (col !== -1) draw(row, col, angles[col], col === 5 ? b : a)
      }
      for (const [index, m] of bins.entries()) {
        delete m.last
        stats.push({
          speed,
          body: index ? 'FBX' : 'GLB',
          ...Object.fromEntries(
            Object.entries(m).map(([name, v]) => [
              name,
              v.length
                ? [Math.min(...v), v.reduce((a, b) => a + b) / v.length, Math.max(...v)].map((x) => +x.toFixed(3))
                : null,
            ]),
          ),
        })
      }
    }
    return { png: canvas.toDataURL(), stats }
  }, label)
  writeFileSync(`qa/gait-${label}.png`, Buffer.from(png.split(',')[1], 'base64'))
  writeFileSync(`qa/gait-${label}.json`, JSON.stringify(stats, null, 2))
  console.log(JSON.stringify(stats))
  for (const m of stats) {
    if (
      m.body === 'GLB' &&
      (!m.soleSlip ||
        m.soleSlip[1] > 0.15 ||
        m.contact[0] < -0.001 ||
        (m.speed >= 5 && m.elbow[2] - m.elbow[0] < 20))
    )
      throw Error(JSON.stringify(m))
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
