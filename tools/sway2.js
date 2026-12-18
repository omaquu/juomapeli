import * as T from 'three'
import { AnimeCharacter } from '../src/entities/AnimeCharacter'
import { initial } from '../src/core/Types'
import { capRows, knitRows } from '../src/customization/KumpuCaps'

const mm = (x) => Math.round(x * 1e5) / 100
function fitCheck(body, hat, head) {
  const gear = head.getObjectByName('Päähine'),
    p = head.getObjectByName('Kasvot').geometry.attributes.position
  gear.updateMatrix()
  const inv = gear.matrix.clone().invert(),
    v = new T.Vector3(),
    rows = hat === 1 ? capRows : knitRows
  let width = 0,
    top = 0,
    radius = 0
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    top = Math.max(top, v.y)
    if (v.y > (body === 'female' ? 0.023 : 0.007)) width = Math.max(width, Math.abs(v.x))
    const { x, y, z } = v.applyMatrix4(inv).multiplyScalar(1000)
    const edge = hat === 1 ? 172 : 167 + 18 * Math.cos(Math.atan2(z, x + 5))
    if (y < edge) continue
    const j = rows.findIndex((r, k) => k && y <= r[0])
    if (j < 0) throw Error('scalp above dome')
    const a = rows[j - 1],
      b = rows[j],
      t = Math.max(0, (y - a[0]) / (b[0] - a[0])),
      at = (k) => T.MathUtils.lerp(a[k], b[k], t)
    radius = Math.max(
      radius,
      Math.hypot((x - at(3)) / at(1), z / at(2)),
      hat !== 1 && y < edge + 4 ? Math.hypot((x + 5) / 121, z / 111) : 0,
    )
  }
  return {
    body,
    hat,
    width: +(((hat === 1 ? 144 : 124) * gear.scale.z) / (width * 1000)).toFixed(4),
    ease: mm(gear.position.y + rows.at(-1)[0] * 0.001 * gear.scale.y - top),
    radius: +radius.toFixed(5),
  }
}
function diff(a, b) {
  let d = 0
  for (let i = 0; i < a.length; i += 3)
    d = Math.max(d, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]))
  return mm(d)
}
export async function run() {
  const gpu = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
    s = 256
  await AnimeCharacter.preload(gpu)
  gpu.setSize(s, s)
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-0.23, 0.23, 0.23, -0.23, 0.01, 4)
  const light = new T.DirectionalLight('#fff1da', 2.4)
  light.position.set(-4, 6, 3)
  scene.add(light, new T.HemisphereLight('#fffafe', '#ffebdb', 1.65))
  scene.background = new T.Color('#afcdd9')
  const sheet = document.createElement('canvas'),
    ctx = sheet.getContext('2d', { willReadFrequently: true })
  sheet.width = s * 6
  sheet.height = s * 6
  const motion = [],
    fit = []
  for (const [row, body] of ['female', 'male'].entries())
    for (const [k, [hair, hat]] of [
      [0, 0],
      [151, 0],
      [151, 1],
      [151, 9],
      [151, 8],
      [151, 3],
    ].entries()) {
      const look = { ...initial, body, hair, hat, headSize: 1, faceWidth: 1, faceLength: 1, hairColor: '#813d2b' }
      const a = new AnimeCharacter(look),
        group = a.root.getObjectByName('Hiukset'),
        head = group.parent
      scene.add(a.root)
      head.add(cam)
      const locks = group.children[1],
        p = locks.geometry.attributes.position,
        rest = p.array.slice(),
        liner = group.children[0].geometry.attributes.position,
        base = liner.array.slice()
      function draw(yaw, col, line) {
        cam.zoom = hat ? 0.89 : k === 1 ? 0.79 : 1
        cam.updateProjectionMatrix()
        cam.position.set(Math.sin(yaw), 0.04, Math.cos(yaw))
        cam.position.y += hat ? 0.026 : k === 1 ? -0.056 : 0
        cam.rotation.set(-0.04, yaw, 0, 'YXZ')
        gpu.render(scene, cam)
        ctx.drawImage(gpu.domElement, s * col, s * line)
        return () => ctx.getImageData(s * col, s * line, s, s).data
      }
      const m = { body, hair, rest: 0, run: 0, jump: 0, turn: 0, peak: 0, pinned: true }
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
      const yaw = k === 0 ? 0.73 : 2.65,
        line = row * 2 + k
      for (let i = 0; i <= 120; i++) {
        pose.time = i / 60
        pose.speed = i > 30 && i <= 60 ? 6 : 0
        pose.z += pose.speed / 60
        pose.air = i > 60 && i < 90
        pose.y = pose.air ? 0.54 * Math.sin((Math.PI * (i - 60)) / 30) : 0
        pose.yaw = Math.max(0, (i - 90) * 0.07)
        a.root.position.set(0, pose.y, pose.z)
        a.root.rotation.y = pose.yaw
        if (!hat) await new Promise((resolve) => setTimeout(resolve, 16)) // WiggleSpring uses wall time.
        a.update(1 / 60, pose, 'runner')
        if (hat) {
          if (i !== 52) continue
          fit.push(fitCheck(body, hat, head))
          draw(0.33, k - 2, 4 + row)
          if (k < 4) draw(k === 2 ? 1.56 : 2.06, k + 2, 4 + row)
          break
        }
        const phase = i <= 30 ? 'rest' : i <= 60 ? 'run' : i <= 90 ? 'jump' : 'turn',
          d = diff(rest, p.array)
        m[phase] = Math.max(m[phase], d)
        m.peak = Math.max(m.peak, d)
        m.pinned &&= !diff(base, liner.array)
        const col = [0, 25, 54, 75, 105].indexOf(i)
        if (col >= 0) draw(yaw, col, line)
        if (i === 54) {
          const moving = p.array.slice(),
            img = ctx.getImageData(2 * s, line * s, s, s).data
          p.array.set(rest)
          p.needsUpdate = true
          const fixed = draw(yaw, 5, line)()
          m.pixels = 0
          for (let l = 0; l < img.length; l += 4) if (Math.abs(img[l] - fixed[l]) > 25) m.pixels++
          p.array.set(moving)
          p.needsUpdate = true
        }
      }
      if (!hat) {
        a.root.position.x += 10
        a.update(0.016, pose, 'runner')
        m.reset = diff(rest, p.array) === 0
        motion.push(m)
      }
      cam.removeFromParent()
      a.dispose()
    }
  gpu.dispose()
  return { motion, fit, png: sheet.toDataURL() }
}
