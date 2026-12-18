import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const tag = process.argv[2] || 'fit',
  shots = process.argv.includes('shots'),
  full = process.argv.includes('full')
const b = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
try {
  const p = await b.newPage({ viewport: { width: 670, height: 740 } }),
    errors = [],
    workers = []
  p.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('worker', (w) => workers.push(w.url()))
  await p.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5658') + '/kit.html')
  await p.waitForFunction(() => window.actors)
  await p.evaluate(async () => {
    const { initial } = await import('/src/core/Types.ts'),
      Actor = actors[0].constructor
    const pose = { speed: 0, down: false, air: false, mud: false, balance: 0, crawl: false, time: 0, weather: 'wind' }
    const v = new T.Vector3(),
      w = new T.Vector3()
    window.fit = ({ body = 'female', cut = 10, size = 0, motion = 1, bottom = cut }) => {
      actors.splice(0).forEach((n) => n.dispose())
      const look = {
        ...initial,
        body,
        outfit: cut,
        bottom,
        hair: 0,
        color: '#136dab',
        accent: '#fffbed',
        bottomColor: '#3460a2',
        motion,
        ...Object.fromEntries(
          [
            'hips',
            'seat',
            'belly',
            'thigh',
            'calf',
            'biceps',
            'wrist',
            'torso',
            'chest',
            'chestLeft',
            'chestRight',
          ].map((key) => [key, size > 0 && key.startsWith('chest') && key !== 'chest' ? size * 2 : size]),
        ),
      }
      const a = (window.a = new Actor(look))
      scene.add(a.root)
      actors.push(a)
      window.k = parts(a)
      a.update(0, pose, 'runner')
      a.root.updateMatrixWorld(true)
      window.pieces = ['upper', 'lower', 'skirt']
        .filter((n) => k[n])
        .map((n) => {
          const m = k[n],
            g = m.geometry,
            { position, tailoring: t, uv } = g.attributes,
            base = position.array.slice(),
            twin = g.userData.twin
          const zones = {}
          for (let i = 0; i < t.count; i++) {
            let h = t.getY(i),
              arm = t.getW(i),
              e = uv.getX(i)
            if (twin && i !== twin[i]) continue
            let zone =
              n === 'skirt'
                ? i < (g.userData.cols + 1) * 2
                  ? 'belt'
                  : Math.floor(i / (g.userData.cols + 1)) === g.userData.rows
                    ? 'rim'
                    : null
                : n === 'lower'
                  ? h > 1 && e < 0.01
                    ? 'belt'
                    : h > 0.95 && e > 0.02
                      ? 'gathers'
                      : h < 0.96 && e < 0.012
                        ? 'cuff'
                        : null
                  : arm > 0.035 && e < 0.012
                    ? 'cuff'
                    : h < 1.285 && e < 0.012
                      ? 'rim'
                      : h > 1.405 && arm < 0.02
                        ? 'collar'
                        : null
            if (zone) (zones[zone] ??= []).push(i)
          }
          return { m, g, n, base, position, twin, zones, units: body === 'female' ? 1130 : 1840 }
        })
      const t = k.skirt?.geometry.attributes.tailoring
      if (t) {
        const { cols, rows } = k.skirt.geometry.userData
        return [1, 1 + Math.round((rows - 1) * 0.45), rows].map((j) => {
          const box = new T.Box3()
          for (let i = 0; i < cols; i++) box.expandByPoint(v.fromBufferAttribute(t, j * (cols + 1) + i))
          return box.getSize(v).multiplyScalar(1000).toArray().map(Math.round)
        })
      }
    }
    window.draw = (yaw = 0.25, raw = false) => {
      a.root.rotation.y = yaw
      camera.position.set(0, 1.08 + a.root.position.y, 1.79)
      camera.lookAt(0, 1.04 + a.root.position.y, 0)
      r.render(scene, camera)
      const gl = r.getContext()
      if (gl.getError()) throw Error('WebGL')
      if (raw) {
        const data = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4)
        gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, data)
        return data
      }
      return r.domElement.toDataURL().split(',')[1]
    }
    window.cover = () => {
      for (const id of ['skin', 'lower']) {
        const material = k[id].material,
          prev = material.onBeforeCompile,
          key = material.customProgramCacheKey()
        material.customProgramCacheKey = () => key + '-cloth47-' + id
        material.onBeforeCompile = function (shader, renderer) {
          prev.call(this, shader, renderer)
          const code =
            id === 'skin'
              ? 'if(restKit.y>.984 && restKit.y<1.135 && abs(restKit.x)<.285)gl_FragColor=vec4(1.,0.,1.,1.);if(restKit.y>=1.135 && restKit.y<1.366 && abs(restKit.x)<.127 && restKit.z>.045)gl_FragColor=vec4(0.,1.,1.,1.);'
              : 'if(restKit.y>.86)gl_FragColor=vec4(0.,1.,0.,1.);'
          shader.fragmentShader = shader.fragmentShader.replace(/}\s*$/, code + '}')
        }
        material.needsUpdate = true
      }
    }
    window.count = () =>
      [0.03, 1.27, 2.95, -1.7].map((yaw) => {
        const data = draw(yaw, true)
        let waist = 0,
          liner = 0,
          upper = 0
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] > 250 && data[i + 1] < 4 && data[i + 2] > 250) waist++
          if (data[i] < 4 && data[i + 1] > 250 && data[i + 2] < 4) liner++
          if (data[i] < 4 && data[i + 1] > 250 && data[i + 2] > 250) upper++
        }
        if (upper) {
          // Recover the visible bind chart coordinates instead of guessing
          // which seam has insufficient clearance from a screen-space count.
          const material=k.skin.material, prev=material.onBeforeCompile, key=material.customProgramCacheKey
          material.customProgramCacheKey=()=> 'cloth47-coordinate-probe'
          material.onBeforeCompile=function(shader,renderer){
            prev.call(this,shader,renderer)
            shader.fragmentShader=shader.fragmentShader.replace(/}\s*$/, 'gl_FragColor=vec4((restKit.xyz+vec3(.127,-1.13,0.))/.255,1.); }')
          }
          material.needsUpdate=true
          const chart=draw(yaw,true), points=[]
          for(let i=0;i<data.length;i+=4) if(data[i]<4&&data[i+1]>250&&data[i+2]>250)points.push([chart[i]-127,chart[i+1]+1130,chart[i+2]])
          material.onBeforeCompile=prev;material.customProgramCacheKey=key;material.needsUpdate=true
          return [waist, liner, upper,points.slice(0,5)]
        }
        return [waist, liner, upper]
      })
    window.drive = async (frames = 36, offset = 0) => {
      const result = { pin: 0, twin: 0, frames: 0 },
        meters = new T.Vector3()
      for (let f = offset; f < frames + offset; f++) {
        const old = pieces.map(({ m }) => m.userData.cloth?.frames || 0)
        const jump = f >= 21 && f < 41
        a.root.position.y = jump ? 0.27 * Math.sin(((f - 21) * Math.PI) / 20) : 0
        a.update(1 / 60, { ...pose, time: f / 60, speed: f < 3 ? 0 : 7, air: jump }, 'runner')
        a.root.updateMatrixWorld(true)
        const start = performance.now()
        while (pieces.some(({ m }, i) => !(m.userData.cloth?.frames > old[i]))) {
          if (performance.now() - start > 4500) throw Error('missing worker frame ' + f)
          await new Promise((resolve) => setTimeout(resolve, 1))
        }
        for (const { m, g, n, base, position, twin, zones, units } of pieces) {
          const mask = g.attributes.clothMask
          result.frames++
          const note = (key, x) => (result[key] = Math.max(result[key] ?? 0, x))
          note(n, m.userData.cloth.max * 1000)
          for (let i = 0; i < position.count; i++) {
            v.fromBufferAttribute(position, i).sub(w.fromArray(base, i * 3))
            if (!Number.isFinite(v.lengthSq())) throw Error('NaN')
            if (mask.getY(i) === 1) note('pin', v.length() * units)
            const { cols, rows } = g.userData
            const j = twin
              ? twin[i]
              : Math.min(rows, Math.floor(i / (cols + 1))) * (cols + 1) + ((i % (cols + 1)) % cols)
            if (j !== i)
              note('twin', v.distanceTo(meters.fromBufferAttribute(position, j).sub(w.fromArray(base, j * 3))) * units)
          }
          for (const [zone, list] of Object.entries(zones))
            for (const i of list)
              note(n + zone, v.fromBufferAttribute(position, i).distanceTo(w.fromArray(base, i * 3)) * units)
        }
      }
      return Object.fromEntries(Object.entries(result).map(([k, v]) => [k, +v.toFixed(5)]))
    }
    window.pixel = () => {
      function grab() {
        return draw(0.33, true)
      }
      const before = grab(),
        out = {}
      for (const { n, position, base } of pieces) {
        const copy = position.array.slice()
        position.array.set(base)
        position.needsUpdate = true
        const other = grab()
        position.array.set(copy)
        position.needsUpdate = true
        let count = 0
        for (let i = 0; i < other.length; i += 4)
          if (
            Math.abs(other[i] - before[i]) +
              Math.abs(other[i + 1] - before[i + 1]) +
              Math.abs(other[i + 2] - before[i + 2]) >
            18
          )
            count++
        out[n] = count
      }
      return out
    }
  })
  const results = []
  const shot = async (name, yaw) =>
    writeFileSync(`qa/cloth47-${tag}-${name}.png`, Buffer.from(await p.evaluate((y) => draw(y), yaw), 'base64'))
  for (const body of ['female', 'male'])
    for (const size of full || process.argv.includes('tennis') ? [-1, 0, 1] : [0])
      for (const cut of full
        ? Array.from({ length: 13 }, (_, i) => i)
        : process.argv.includes('tennis')
          ? [10]
          : [10, 6, 9]) {
        const args = { body, size, cut },
          dim = await p.evaluate((opts) => fit(opts), args),
          key = `${body}-${size}-${cut}`
        if (shots && cut === 10) {
          await shot(key + '-idle', 0.18)
          await shot(key + '-side', 1.45)
        }
        const peaks = await p.evaluate(() => drive(20)),
          pixels = size === 0 ? await p.evaluate(() => pixel()) : null
        if (shots && cut === 10) {
          await shot(key + '-run', 0.45)
          await shot(key + '-back', 2.55)
        }
        const coverage =
          cut === 10
            ? await p.evaluate(async () => {
                cover()
                const run = count()
                await drive(13, 20)
                const jump = count()
                const { position, base } = pieces.find(({ n }) => n === 'upper')
                const copy = position.array.slice()
                position.array.set(base)
                position.needsUpdate = true
                const jumpStaticUpper = count()
                position.array.set(copy)
                position.needsUpdate = true
                return { run, jump, jumpStaticUpper }
              })
            : null
        if (coverage && shots) await shot(key + '-air', 0.35)
        const jump = await p.evaluate((start) => drive(52 - start, start), coverage ? 33 : 20)
        if (shots && cut === 10) await shot(key + '-land', 0.55)
        const row = { ...args, dim, peaks, pixels, jump, coverage }
        results.push(row)
        console.log(key, JSON.stringify({ dim, peaks, pixels, coverage }))
        assert(peaks.pin === 0 && jump.pin === 0 && peaks.twin < 0.001 && jump.twin < 0.001)
        for (const sample of [peaks, jump]) {
          assert(sample.upper > 0 && sample.lower > 0 && (!dim || sample.skirtrim > 0))
          assert(sample.lowerbelt === 0 && sample.uppercollar === 0 && (!dim || sample.skirtbelt === 0))
        }
        if (pixels) assert(pixels.upper > 0 && (dim ? pixels.skirt : pixels.lower) > 0)
        if (coverage) assert([...coverage.run, ...coverage.jump, ...coverage.jumpStaticUpper].every(([waist,,upper]) => waist === 0 && upper === 0),JSON.stringify(coverage))
      }
  assert(workers.some((url) => url.includes('ClothWorker')))
  assert.deepEqual(errors, [])
  writeFileSync(`qa/cloth47-${tag}.json`, JSON.stringify({ workers, results, errors }, null, 2))
} finally {
  await b.close()
}