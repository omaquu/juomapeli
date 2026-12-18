import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const p = await browser.newPage({ viewport: { width: 980, height: 740 } })
const errors = []
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
p.on('pageerror', (m) => errors.push(m.message))
try {
  await p.goto('http://localhost:5278/actor.html')
  await p.waitForFunction(() => window.actors)
  await p.evaluate(async () => {
    const { Team, standing } = await import('/src/entities/Team.ts'),
      { initial } = await import('/src/core/Types.ts')
    actors.forEach((a) => a.dispose())
    const rider = { ...initial, body: 'female', color: '#196ac5', hair: 1, hairColor: '#d07a3d' }
    const mk = (role, rev) =>
      new Team(scene, rev ? rider : initial, role, role === 'beer' ? undefined : rev ? initial : rider, role)
    cam.position.set(0, 0.95, 4.7)
    cam.lookAt(0, 0.95, 0)
    window.testTeam = (role, crawl, rev, speed) => {
      const team = mk(role, rev),
        pose = { ...standing(1.48), speed, crawl }
      for (let i = 0; i < 36; i++) {
        pose.time = i / 60
        team.draw(1 / 60, { pose, rig: new Float32Array(), bottles: new Float32Array() }, true)
      }
      renderer.render(scene, cam)
      const b = new T.Box3().setFromObject(team.actor.root, true)
      team.dispose()
      if (!Number.isFinite(b.max.y) || b.max.y > 2.3) throw Error('invalid actor bounds')
      return [b.min.y, b.max.y]
    }
  })
  for (const a of [
    ['solo', false, false, 0],
    ['solo', true, false, 2],
    ['solo', true, true, 2],
    ['solo', false, true, 5],
    ['beer', false, false, 0],
    ['beer', false, true, 0],
  ]) {
    console.log(a, await p.evaluate((a) => testTeam(...a), a))
    await p.screenshot({ path: `qa/actor-${a.join('-')}.png` })
  }
  console.log(
    'After dispose',
    await p.evaluate(() => {
      renderer.render(scene, cam)
      return renderer.info.memory
    }),
  )
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
