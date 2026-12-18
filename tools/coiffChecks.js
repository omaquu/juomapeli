import * as T from 'three'
import { initial } from '../src/core/Types'
import { hair, hairNames } from '../src/entities/Hair'
import { ids, variations } from '../src/entities/portrait/Cuts'
import { cut } from '../src/entities/portrait/Pack'
import { capRows, knitRows } from '../src/customization/KumpuCaps'
import { AnimeCharacter } from '../src/entities/AnimeCharacter'

function check(ok, label) {
  if (!ok) throw Error(label)
}
function distance(a, b) {
  let max = 0
  for (let i = 0; i < a.length; i += 3)
    max = Math.max(max, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]))
  return max * 1000
}

// Independently measure hair in the installed hat's own pattern coordinates.
// Test both lining and locks; include samples along edges spanning the hem.
function clearance(mesh, gear, hat, out, tag) {
  const g = mesh.geometry,
    p = g.attributes.position,
    idx = g.index.array
  const knit = [3, 8, 9].includes(hat),
    rows = knit ? knitRows : capRows
  const a = new T.Vector3(),
    b = new T.Vector3(),
    v = new T.Vector3()
  const inv = gear.matrix.clone().invert()
  function sample({ x, y, z }) {
    const hem = knit ? 167 + 18 * Math.cos(Math.atan2(z, x + 5)) : 172
    if (y < hem) return
    let j = 1
    while (j < rows.length - 1 && y > rows[j][0]) j++
    const r = rows[j - 1],
      s = rows[j],
      t = Math.max(0, (y - r[0]) / (s[0] - r[0]))
    const val = (k) => r[k] + t * (s[k] - r[k])
    const cuff = knit && y < hem + 4 ? Math.hypot((x + 5) / 121, z / 111) : 0
    const ratio = t > 1 ? 100 : Math.max(cuff, Math.hypot((x - val(3)) / val(1), z / val(2)))
    if (ratio > out.worst) {
      out.worst = ratio
      out.where = tag
    }
    out.samples++
  }
  for (let i = 0; i < p.count; i++) sample(a.fromBufferAttribute(p, i).applyMatrix4(inv).multiplyScalar(1000))
  for (let i = 0; i < idx.length; i++) {
    const k = idx[i],
      l = idx[i % 3 === 2 ? i - 2 : i + 1]
    if (k > l) continue
    const y1 = ((p.getY(k) - gear.position.y) * 1000) / gear.scale.y,
      y2 = ((p.getY(l) - gear.position.y) * 1000) / gear.scale.y
    if (Math.min(y1, y2) > 186 || Math.max(y1, y2) < 149) continue
    a.fromBufferAttribute(p, k).applyMatrix4(inv).multiplyScalar(1000)
    b.fromBufferAttribute(p, l).applyMatrix4(inv).multiplyScalar(1000)
    for (let m = 1; m < 5; m++) sample(v.lerpVectors(a, b, m / 5))
  }
}
export function sweep() {
  check(
    ids.length === 105 && new Set(ids).size === 105 && variations.length === 95 && new Set(hairNames).size === 200,
    'catalogue',
  )
  const report = { names: hairNames.length, cases: 0, distinct: [], peakMm: 0, weakestMm: Infinity, domes: {}, inertia: [] }
  const head = new T.Group(),
    gear = new T.Group()
  gear.name = 'Päähine'
  gear.rotation.y = -Math.PI / 2
  head.add(gear)
  for (const body of ['male', 'female']) {
    const fingerprints = new Set()
    for (let n = 0; n < hairNames.length; n++) {
      const src = cut(ids[n] ?? variations[n - ids.length].source)
      for (const hat of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        const look = { ...initial, hair: n, body, hat, hairMotion: 1 }
        const tick = hair(head, look),
          group = head.getObjectByName('Hiukset')
        const mesh = group.children[1],
          g = mesh.geometry,
          p = g.attributes.position
        const tag = `${body} hair=${n} hat=${hat}`
        tick(0, 0, 0)
        gear.updateMatrix()
        const start = p.array.slice()
        if (!hat) {
          const accessory = group.children[2]?.geometry
          const vertices = p.count + (accessory?.attributes.position.count ?? 0)
          const indices = g.index.count + (accessory?.index.count ?? 0)
          check(
            n < 105 ? vertices === src.attributes.position.count && indices === src.index.count : vertices > src.attributes.position.count,
            tag + ' source geometry',
          )
          let h = 2166136261
          for (const u of new Uint32Array(p.array.buffer)) h = Math.imul(h ^ u, 16777619)
          fingerprints.add(h)
          if (n === 151) {
            // No synthetic stride or speed: move the actual head socket only.
            head.position.y = 0.125
            for (let i = 1; i <= 12; i++) tick(i / 60, 1 / 60, 0)
            const drop = distance(start, p.array)
            check(drop > 1, 'landing response')
            report.inertia.push(drop)
            const hold = p.array.slice()
            tick(12 / 60, 1 / 60, 1)
            check(distance(hold, p.array) === 0, 'repeat tick')
            head.position.y = 0
            tick(0, 0, 0)
            check(distance(start, p.array) === 0, 'rewind')
          }
        }
        for (let i = 1; i <= 5; i++) tick(i / 30, 1 / 30, 1)
        const mm = distance(p.array, start)
        check(Number.isFinite(mm) && mm < 115, tag + ' unbounded spring')
        report.peakMm = Math.max(report.peakMm, mm)
        if (!hat) report.weakestMm = Math.min(report.weakestMm, mm)
        if ([1, 3, 4, 6, 8, 9].includes(hat)) {
          const out = (report.domes[hat] ??= { samples: 0, worst: 0 })
          group.children.forEach((m) => clearance(m, gear, hat, out, tag))
        }
        look.hairMotion = 0
        tick(0.2, 1 / 30, 1)
        check(!distance(start, p.array), tag + ' motion off')
        group.children.forEach((m) => {
          m.geometry.dispose()
          m.material.dispose()
        })
        head.remove(group)
        report.cases++
      }
      src.dispose()
    }
    report.distinct.push(fingerprints.size)
  }
  return report
}

export async function runs() {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  await AnimeCharacter.preload(renderer)
  const cam = new T.PerspectiveCamera(26, 1, 0.01, 20),
    scene = new T.Scene()
  scene.background = new T.Color('#afcdd9')
  const sun = new T.DirectionalLight('#fff1da', 2.4)
  sun.position.set(-4, 6, 3)
  scene.add(sun, new T.HemisphereLight('#fffafe', '#ffebdb', 1.65))
  const size = 280,
    ctx = sheet.getContext('2d')
  renderer.setSize(size, size)
  sheet.width = size * 5
  sheet.height = size * 6
  const records = []
  for (const [row, [body, n, hat, extent]] of [
    ['male', 151, 0, 1],
    ['female', 156, 0, -1],
    ['male', 181, 1, -1],
    ['female', 136, 9, 1],
    ['male', 0, 0, 0],
    ['female', 4, 0, 0],
  ].entries()) {
    const actor = new AnimeCharacter({
      ...initial,
      body,
      hair: n,
      hat,
      headSize: extent,
      faceWidth: extent,
      cheeks: extent,
      hairColor: body === 'female' ? '#9a4933' : '#482c36',
      hairMotion: 1,
    })
    scene.add(actor.root)
    const group = actor.root.getObjectByName('Hiukset'),
      p = group.children[1].geometry.attributes.position
    const rest = p.array.slice()
    const pose = {
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      speed: 0,
      air: false,
      down: false,
      mud: false,
      balance: 0,
      crawl: false,
      boost: 0,
      broken: 0,
      getup: 0,
      time: 0,
      out: false,
      finished: false,
    }
    const trace = []
    for (let i = 0; i <= 120; i++) {
      pose.speed = i > 4 && i < 61 ? 6 : 0
      pose.z += pose.speed / 60
      pose.time = i / 60
      pose.air = i >= 31 && i < 61
      pose.y = pose.air ? 0.55 * Math.sin((Math.PI * (i - 31)) / 30) : 0
      actor.root.position.set(0, pose.y, pose.z)
      actor.update(1 / 60, pose, 'runner')
      const col = [0, 25, 48, 64, 120].indexOf(i)
      if (col < 0) continue
      trace.push(+distance(rest, p.array).toFixed(3))
      const focus = group.getWorldPosition(new T.Vector3())
      focus.y -= 0.107
      focus.z -= 0.046
      const yaw = [0.06, 1.56, 2.95, -1.55, 2.4][col],
        d = 1.58
      if (row >= 4) {
        focus.y = pose.y + 0.98
        focus.z = pose.z
      }
      cam.position
        .set(Math.sin(yaw), 0.08, Math.cos(yaw))
        .multiplyScalar(row >= 4 ? 5.15 : d)
        .add(focus)
      cam.lookAt(focus)
      renderer.render(scene, cam)
      ctx.drawImage(renderer.domElement, col * size, row * size)
    }
    actor.root.position.x += 10
    actor.update(1 / 60, pose, 'runner')
    check(distance(rest, p.array) === 0, 'teleport reset')
    check(trace[1] > 0 && trace[2] > 0 && trace[4] < trace[1], body + ' recovery ' + trace)
    records.push({ body, n, hat, extent, trace })
    actor.dispose()
  }
  renderer.dispose()
  return records
}
