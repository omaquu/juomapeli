import { chromium } from 'playwright'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const p = await browser.newPage({ viewport: { width: 1080, height: 840 } })
const errors=[]
p.on('console', (m) => {
  if(m.type()==='error')errors.push(m.text())
  if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 1700))
})
p.on('pageerror', (m) => errors.push(m.stack))
p.on('response', (m) => {
  if (m.status() >= 400) errors.push(`${m.url()} ${m.status()}`)
})
try {
  await p.goto('http://localhost:5278/actor.html')
  await p.waitForFunction(() => window.actors, null, { timeout: 12000 })
  const cases = {
    crawlPair: { mode: 'pair', yaw: 1.55, crawl: true, speed: 2 },
    crawlBeer: { mode: 'beer', yaw: 1.55, crawl: true, speed: 2 },
    idle: {},
    rear: { yaw: Math.PI },
    face: { face: true },
    side: { yaw: 1.45 },
    run: { speed: 5, yaw: 0.75 },
    crouch: { speed: 2, yaw: 1.22, crawl: true },
    pair: { mode: 'pair', yaw: 1.4 },
    reverse: { mode: 'pair', rev: true, yaw: -1.3, speed: 5 },
    beer: { mode: 'beer', yaw: 1.26 },
    fancy: { hat: 4, decor: 5, hair: 2, outfit: 2, eye: 2 },
    front: { mode: 'pair' },
    back: { mode: 'pair', yaw: 3.14 },
    sprint: { speed: 8, yaw: -1.4, frames: 27 },
    jump: { air: true, yaw: 0.8 },
    eyes: { face: true, hat: 2, eye: 4, hair: 4 },
    mud: { face: true, mud: true, hat: 8, hair: 2 },
    panic: { face: true, down: true, hat: 6, hair: 4 },
    phones: { hat: 7, decor: 2, hair: 2, yaw: 2.45 },
    tails: { hat: 9, decor: 3, hair: 0, yaw: 2.6 },
    wings: { hat: 3, decor: 6, hair: 4, yaw: 2.9 },
  }
  for (const c of process.argv.length===2?Object.keys(cases):process.argv.slice(2)) {
    const conf = cases[c] ?? JSON.parse(c)
    const bounds=await p.evaluate((conf) => window.show(conf), conf)
    if(!bounds.flat(2).every(Number.isFinite))throw Error(`Invalid actor bounds in ${c}`)
    console.log(c, JSON.stringify(bounds))
    await p.screenshot({ path: `qa/actor-${cases[c] ? c : 'extra'}.png` })
  }
  console.log(await p.evaluate(() => [renderer.info.memory, renderer.info.render]))
  if(errors.length)throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
