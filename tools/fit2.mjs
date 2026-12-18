// Start node tools/devLocal.mjs 5461, then node tools/fit2.mjs [fast]
import { chromium } from 'playwright'
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa', { recursive: true })
const prefix = 'qa/fit2-after'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const p = await browser.newPage({ viewport: { width: 720, height: 760 } })
const errors = []
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e)
})
const results = {},
  issues = []
try {
  await p.goto('http://127.0.0.1:5461/kit.html')
  await p.waitForFunction(() => window.show)
  await p.evaluate(async () => {
    window.qa = await import('/tools/fit2-browser.js')
    await qa.setup()
  })
  for (const [key, value] of [
    ['zero', 0],
    ['min', -1],
    ['max', 1],
    ...['biceps', 'wrist', 'thigh', 'calf', 'seat', 'hips', 'belly'].flatMap((k) =>
      [-1, 1].map((n) => [k + n, { [k]: n }]),
    ),
  ]) {
    results[key] = await p.evaluate((v) => {
      fit2(v)
      return qa.measure()
    }, value)
    if (!process.argv.includes('fast')) {
      if (key.startsWith('belly'))
        await p.evaluate(() => {
          for (const a of actors) a.root.rotation.y = Math.PI / 2
          r.render(scene, camera)
        })
      await p.screenshot({ path: prefix + '-' + key + '.png' })
    }
    if (['zero', 'min', 'max'].includes(key)) results[key + 'Stride'] = await p.evaluate(() => qa.stride())
  }
  if (!process.argv.includes('fast'))
    for (const v of [-1, 1]) {
      await p.evaluate((n) => fit2(n, { yaw: 1.04, speed: 8, frames: 33, bottom: 4 }), v)
      await p.screenshot({ path: prefix + '-run' + v + '.png' })
      await p.evaluate((n) => fit2(n, { yaw: 1.57, outfit: 1 }), v)
      await p.screenshot({ path: prefix + '-side' + v + '.png' })
    }
  // Repeated live portrait edits must not accumulate socket scale. Verify
  // the actual welded neck after animation, not only the initial bind match.
  results.refresh = await p.evaluate(async () => {
    const { initial } = await import('/src/core/Types.ts')
    const samples = []
    for (const n of [-1, 1, -1, 0]) {
      for (const a of actors) {
        a.refreshFace({
          ...initial,
          body: a.rig.female ? 'female' : 'male',
          headSize: n,
          faceLength: n,
          chinSharpness: n,
        })
        a.update(1 / 60, { speed: 6, time: 1, balance: 0, broken: 0 }, 'runner')
      }
      samples.push(qa.measure().map((s) => s.neck))
    }
    return samples
  })
  for (const [j, value] of [-1, 1, -1, 0].entries())
    for (const neck of results.refresh[j]) {
      assert(Math.abs(neck.scale - 1 - 0.1 * value) < 1e-5)
      assert(neck.gap < 0.001)
    }
  assert.equal(await p.evaluate(() => r.getContext().getError()), 0)
  assert.deepEqual(errors, [])
  writeFileSync(prefix + '.json', JSON.stringify(results, null, 2))
  // Extracted from qa/fit2-before.json on the unmodified GLB and FBX rigs.
  const old = JSON.parse(readFileSync('tools/fit2-reference.json', 'utf8'))
  const check = (v, why) => {
    if (!v) issues.push(why)
  }
  for (const i of [0, 1]) {
    const zero = results.zero[i],
      orig = old.zero[i]
    const diff = (data, k) => data.belly1[i][k] - data.zero[i][k]
    console.log(i, 'leg links', zero.thigh, 'hip', zero.hip, 'neck', zero.neck, 'outer delta', diff(results, 'outer'))
    if (i) console.log('FBX stride', results.zeroStride)
    check(Math.abs(zero.hip - orig.hip - (zero.thigh[0] - orig.thigh[0])) < 0.5, 'hip reference ' + i)
    check(diff(results, 'outer') >= 3 * diff(old, 'belly'), i + ': actual outer fabric')
    for (const k of ['belly', 'shirt']) {
      console.log(k, diff(old, k), '=>', diff(results, k))
      check(diff(results, k) >= 3 * diff(old, k), i + ': ' + k)
      check(results['belly-1'][i][k] < zero[k], i + ': negative ' + k)
    }
    for (const side of [0, 1]) {
      for (const k of ['biceps', 'wrist', 'thigh', 'calf', 'seat', 'hips']) {
        const field = ['biceps', 'wrist'].includes(k) ? k : 'knee'
        const span = [k + '-1', 'zero', k + '1'].map((name) => results[name][i].widths[side][field])
        if (!side) console.log(k, span)
        check(span[0] + 0.5 < span[1] && span[1] + 0.5 < span[2], `${i}/${side}: ${k}`)
        if (field === 'knee')
          for (let j = 1; j <= 7; j++)
            check(
              results[k + '1'][i].widths[side].knees[j] > results[k + '-1'][i].widths[side].knees[j],
              `${i}/${side}: ${k} transition ${j}`,
            )
      }
      const idx = 2 * side,
        ratio = zero.thigh[idx] / orig.thigh[idx]
      check(i ? ratio < 0.98 && ratio > 0.9 : ratio === 1, 'thigh length ' + i)
      check(zero.thigh[idx + 1] === orig.thigh[idx + 1], 'shin length ' + i)
    }
    for (const name of ['zero', 'min', 'max']) {
      const s = results[name][i],
        stride = results[name + 'Stride']
      console.log(name, s.widths[0].knee, s.kneeEdges)
      if (i) check(s.kneeEdges[0] > 0.7 && s.kneeEdges[1] < 1.2, 'FBX compression ' + s.kneeEdges)
      check(s.neck.gap < 0.001 && s.neck.pairs === orig.neck.pairs && s.neck.pairs > 5, 'neck seam ' + i)
      check(Math.abs(s.neck.scale - old[name][i].neck.scale) < 1e-5, 'head scale ' + i)
      check(
        s.boots.every((b) => b.offset < 0.01) && Math.abs(Math.min(...s.boots.map((b) => b.sole))) < 0.02,
        'boot ' + i,
      )
      if (i)
        check(
          stride.minSole >= -0.02 &&
            stride.maxSole <= old[name + 'Stride'].maxSole + 2 &&
            stride.maxLinkError < 0.01 &&
            stride.maxDelta <= old[name + 'Stride'].maxDelta + 1 &&
            stride.maxGrip < 0.1 &&
            stride.rideHip < 0.01,
          'stride or grip ' + name,
        )
    }
  }
  assert.deepEqual(issues, [])
} finally {
  await browser.close()
}
