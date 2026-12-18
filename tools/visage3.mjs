// Run from the project root: node tools/visage3.mjs [before|after] [quick]
import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
const port = 5517,
  app = await createServer({
    cacheDir: 'node_modules/.vite5517',
    server: { port, host: '127.0.0.1', strictPort: true, hmr: false, watch: null },
  })
const stem = 'qa/visage3-' + (process.argv[2] || 'after') + '-'
let browser
try {
  await app.listen()
  browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
  const p = await browser.newPage({ viewport: { width: 1360, height: 840 } }),
    errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message.slice(0, 200))
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text())
      console.error(m.text().slice(-1100))
    }
  })
  await p.goto(`http://127.0.0.1:${port}/?local`)
  await p.waitForFunction(() => window.game?.ready, null, { timeout: 45000 })
  await p.click('#dress')
  await p.selectOption('#body', 'female')
  await p.click('#resetStyle')
  await p.click('#tab5')
  await p.selectOption('#emotion', 'calm')
  await p.click('#tab1')
  await p.evaluate(() => {
    window.face = () => game.actors.get(game.net.me.id).actor.root.getObjectByName('Kasvot')
  })
  const snap = async (name, state = 'calm') => {
    await p.waitForTimeout(140)
    await p.waitForFunction((s) => face().userData.expression === s, state)
    await p.screenshot({ path: stem + name + '.png', clip: { x: 225, y: 135, width: 480, height: 550 } })
  }
  await p.waitForTimeout(650)
  await snap('default')
  const stats = await p.evaluate(async () => {
    const frame = () => new Promise((r) => requestAnimationFrame(r)),
      first = face(),
      map = first.material.map
    const render = game.renderActors.bind(game),
      times = [],
      uploads = []
    let prep = 0
    game.renderActors = (...args) => {
      const a = performance.now()
      render(...args)
      prep = performance.now() - a
    }
    for (const id of [1, 3, 7, 5, 4, 0, 2, 6, 1, 3, 7, 5, 4, 0]) {
      const ver = map.version,
        el = document.getElementById('makeup')
      el.value = String(id)
      el.dispatchEvent(new Event('change', { bubbles: true }))
      await frame()
      if (first !== face() || face().material.map !== map) throw Error('recreated face')
      times.push(prep)
      uploads.push(map.version - ver)
      await frame()
    }
    game.renderActors = render
    const sorted = times.slice().sort((a, b) => a - b)
    return { times, uploads, median: (sorted[6] + sorted[7]) / 2, memory: game.stage.renderer.info.memory }
  })
  assert.ok(stats.uploads.every((n) => n > 0))
  console.log(stats)
  writeFileSync(stem + 'stats.json', JSON.stringify(stats))
  await p.selectOption('#makeup', '1')
  await snap('day')
  await p.click('#tab2')
  await p.fill('#hairColor', '#b8accb')
  await p.waitForTimeout(260)
  await p.click('#tab1')
  await p.fill('#eyeColor', '#ca427d')
  await p.fill('#makeupColor', '#ac456b')
  await p.fill('#lipColor', '#bf4964')
  await p.evaluate(() => {
    for (const [k, v] of Object.entries({
      eyeDepth: 87,
      faceWidth: -22,
      faceLength: 35,
      cheeks: -16,
      chinSharpness: -15,
      jaw: 10,
    })) {
      const el = document.getElementById(k)
      el.value = v
      for (const e of ['input', 'change']) el.dispatchEvent(new Event(e, { bubbles: true }))
    }
  })
  await p.waitForTimeout(200)
  await snap('rose')
  console.log(
    await p.evaluate(() => [game.net.me.look.hair, game.net.me.look.eye, game.net.me.look.eyeColor]),
  )
  await p.evaluate(() => (game.lobby.angle += 0.69))
  await snap('side')
  await p.evaluate(() => (game.lobby.angle -= 0.69))
  if (!process.argv.includes('quick')) {
    await p.click('#tab2')
    for (const label of [
      'Korkea ponnari',
      'Sivulaine',
      'Verho-otsis',
      'Pitkä sivuotsis',
      'Vino otsatukka',
      'Suora ja pitkä',
    ]) {
      const n = await p
        .locator('#hair option')
        .evaluateAll((opts, s) => opts.find((o) => o.textContent.includes('. ' + s + ' ·'))?.value, label)
      if (n) {
        await p.selectOption('#hair', n)
        console.log(n, label)
        await snap('cut' + n)
      }
    }
    await p.selectOption('#hair', '151')
    await p.click('#tab1')
    for (let n = 0; n < 6; n++) {
      await p.selectOption('#eye', String(n))
      await snap('eye' + n)
    }
    await p.selectOption('#eye', '0')
    await p.click('#tab5')
    for (const s of ['smile', 'blush', 'sad', 'cry', 'panic', 'grit']) {
      await p.selectOption('#emotion', s)
      await snap(s, s)
    }
    await p.selectOption('#emotion', 'auto')
    await p.click('#stride')
    await snap('run')
    assert.ok(await p.evaluate(() => game.lobby.running))
    const auto = await p.evaluate(() => {
      const actor = game.actors.get(game.net.me.id).actor,
        m = face().material,
        head = face().parent
      const hair = head.getObjectByName('Hiukset').children.find((o) => o.name.startsWith('samor_'))
        .geometry.attributes
      if (
        hair.silkRest.array === hair.position.array ||
        !hair.position.array.some((x, i) => x !== hair.silkRest.array[i])
      )
        throw Error('strand anchor')
      return [
        {},
        { speed: 8 },
        { finished: true },
        { out: true },
        { down: true },
        { mud: true },
        { getup: 1 },
        { broken: 1 },
        {},
        {},
        {},
      ].map((pose, i) => {
        actor.expression({ broken: 0, ...pose }, i === 8 ? 4 : i === 9 ? 4.3 : i === 10 ? 5 : i * 0.5)
        const { normalMap, roughnessMap } = m,
          img = roughnessMap.image
        const w = img.width,
          raw = img.getContext('2d').getImageData(0, 0, w, w).data
        for (let j = 4 * w; j < raw.length - 4 * w; j += 4) {
          const x = (raw[j - 4] - raw[j + 4]) * 0.027,
            y = (raw[j + 4 * w] - raw[j - 4 * w]) * 0.027,
            k = 127 / Math.sqrt(1 + x * x + y * y)
          const a = normalMap.image.data
          if (a[j] !== 128 + Math.round(k * x) || a[j + 1] !== 128 + Math.round(k * y))
            throw Error('normal coverage ' + j)
        }
        return face().userData.expression
      })
    })
    console.log(auto)
    assert.deepEqual(auto, [
      'calm',
      'blush',
      'smile',
      'cry',
      'panic',
      'grit',
      'sad',
      'sad',
      'calm-blink',
      'calm',
      'calm',
    ])
    await p.click('#stride')
    await p.click('#tab1')
    const id = await p.evaluate(() => [face().uuid, face().material.map.uuid])
    for (const key of ['eyeDepth', 'faceLength', 'chinSharpness', 'jaw', 'faceWidth', 'cheeks', 'headSize']) {
      for (const action of ['Home', 'End']) {
        await p.locator('#' + key).press(action)
        await p.waitForFunction(
          ([k, v]) => game.net.me.look[k] === v,
          [key, action === 'End' ? 1 : key === 'eyeDepth' ? 0 : -1],
        )
        await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
        assert.deepEqual(
          await p.evaluate(() => {
            if (!face().geometry.attributes.position.array.every(Number.isFinite))
              throw Error('nonfinite position')
            return [face().uuid, face().material.map.uuid]
          }),
          id,
        )
      }
    }
    await snap('max')
    console.log('PASS hot shape/depth limits, auto expressions and normal coverage')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await app.close()
}
