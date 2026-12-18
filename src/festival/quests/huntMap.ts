import * as T from 'three'
import { survey } from './huntCompass'
import { put } from './art'
import type { Play } from './play'
import type { HuntCourse } from './huntCourse'

// A camera-facing mesh belongs to the quest root, so release(scene) also frees the map.
export function huntMap(q: Play, c: HuntCourse) {
  const {
      spots,
      bounds: { left, right, top, bottom },
    } = c,
    ink = '#103247',
    paper = '#f7f1cf',
    needle = '#9b1d50',
    canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d')!
  canvas.width = 480
  canvas.height = 640
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.generateMipmaps = false
  tex.minFilter = T.LinearFilter
  const mat = new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
    plane = put(q.root, new T.PlaneGeometry(), mat, 0, 0, 0)
  plane.name = 'hunt-map'
  plane.renderOrder = 999
  plane.frustumCulled = false
  const k = 398 / Math.max(right - left, bottom - top),
    X = (x: number) => 240 + (x - (left + right) / 2) * k,
    Z = (z: number) => 367 + (z - (top + bottom) / 2) * k
  function disc(x: number, y: number, r: number, color: string) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  function label(text: string, x: number, y: number, size: number, color: string) {
    ctx.font = `900 ${size}px Arial, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
  }
  function arrow(x: number, y: number, a: number, color: string, r: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.moveTo(0, -r)
    ctx.lineTo(r * 0.56, r * 0.68)
    ctx.lineTo(0, r * 0.35)
    ctx.lineTo(-r * 0.56, r * 0.68)
    ctx.fill()
    ctx.restore()
  }
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.roundRect(0, 0, 480, 640, 28)
  ctx.fill()
  ctx.fillStyle = paper
  ctx.beginPath()
  ctx.roundRect(9, 136, 462, 461, 18)
  ctx.fill()
  const scale = right - left > 100 ? 20 : 10
  disc(74, 68, 61, paper)
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8,
      x = 74 + 47 * Math.sin(angle), y = 68 - 47 * Math.cos(angle)
    if (i % 4) disc(x, y, i % 2 ? 2 : 3.5, ink)
    else label(['P', 'I', 'E', 'L'][i / 4], x, y, 24, i ? ink : needle)
  }
  label('Kompassi', 237, 36, 31, 'white')
  label(`${scale} m`, 401, 55, 32, paper)
  ctx.strokeStyle = paper
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.moveTo(401 - (scale * k) / 2, 78)
  ctx.lineTo(401 - (scale * k) / 2, 91)
  ctx.lineTo(401 + (scale * k) / 2, 91)
  ctx.lineTo(401 + (scale * k) / 2, 78)
  ctx.stroke()
  ctx.save()
  ctx.beginPath()
  ctx.rect(X(left), Z(top), (right - left) * k, (bottom - top) * k)
  ctx.clip()
  ctx.fillStyle = '#e2edbe'
  ctx.fillRect(0, 136, 480, 470)
  for (const t of c.trees) disc(X(t.x), Z(t.z), Math.max(3, k * 1.35), '#89b88d')
  ctx.strokeStyle = '#314b4533'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  for (let i = left; i <= right; i += scale) {
    ctx.moveTo(X(i), Z(top))
    ctx.lineTo(X(i), Z(bottom))
  }
  for (let j = top; j <= bottom; j += scale) {
    ctx.moveTo(X(left), Z(j))
    ctx.lineTo(X(right), Z(j))
  }
  ctx.stroke()
  ctx.restore()
  ctx.strokeStyle = '#457466'
  ctx.lineWidth = 2
  ctx.strokeRect(X(left), Z(top), (right - left) * k, (bottom - top) * k)
  if (c.view === 'lake') {
    ctx.fillStyle = '#54adc5'
    ctx.fillRect(X(left), Z(top) - 13, (right - left) * k, 11)
  }
  for (const b of c.blocks) {
    const x = X(b.x),
      z = Z(b.z)
    if (b.kind === 'hut' || b.kind === 'tower') {
      ctx.fillStyle = b.kind === 'hut' ? '#ad4125' : '#166595'
      ctx.fillRect(x - 13, z - 11, 26, 22)
      if (b.kind === 'hut') arrow(x, z - 7, 0, '#ad4125', 16)
      else label('×', x, z, 26, 'white')
    } else {
      const colors = { barrel: '#bb3626', rock: '#526775', tires: '#1e2732', bale: '#be7505', fence: '#86341e', log: '#764833', tree: '#397057' }
      ctx.strokeStyle = colors[b.kind]
      ctx.lineWidth = Math.max(10, b.radius * k * 2)
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x - b.half * k, z)
      ctx.lineTo(x + b.half * k + 0.1, z)
      ctx.stroke()
      if (b.kind === 'tires') disc(x, z, Math.max(3, k * 0.3), paper)
      if (b.kind === 'fence') {
        ctx.setLineDash([6, 6])
        ctx.strokeStyle = paper
        ctx.lineWidth = 3
        ctx.stroke()
        ctx.setLineDash([])
      }
    }
  }
  const base = document.createElement('canvas')
  base.width = canvas.width
  base.height = canvas.height
  base.getContext('2d')!.drawImage(canvas, 0, 0)
  let phase = 0,
    dial = -1,
    painted = -1,
    expanded = false,
    lastX = Infinity,
    lastZ = Infinity,
    position = ''
  return (next: number, degrees: number) => {
    const { camera: cam, keys } = q.a,
      { p } = q,
      wide = keys.has('KeyM'),
      w = innerWidth,
      h = innerHeight,
      portrait = w < 701 && h > w,
      short = h < 510,
      px = wide ? Math.min(w * (portrait ? 0.89 : 0.44), h * (portrait || short ? 0.45 : 0.57), 580)
        : Math.min(w * (w < 701 ? 0.265 : 0.31), h * 0.36, 280),
      unit = (2 * Math.tan((cam.fov * Math.PI) / 360)) / h,
      hudEdge = w > 1030 ? 425 : w * 0.5 + 25,
      rightmost = w - px / 2 - 10,
      center = wide ? (portrait ? w / 2 : Math.max(w / 2, Math.min(rightmost, hudEdge + px / 2))) : rightmost,
      y = wide ? h * (short ? 0.45 : 0.5) : Math.min(95, h * 0.17) + (px * 2) / 3
    plane.scale.set(unit * px, (unit * px * canvas.height) / canvas.width, 1)
    plane.position
      .set(unit * (center - w / 2), unit * (h / 2 - y), -1)
      .applyQuaternion(cam.quaternion)
      .add(cam.position)
    plane.quaternion.copy(cam.quaternion)
    if (next === phase && degrees === dial && expanded === wide &&
      (q.time - painted < 0.065 || (p.x === lastX && p.z === lastZ))) return position
    phase = next
    dial = degrees
    expanded = wide
    painted = q.time
    lastX = p.x
    lastZ = p.z
    const origin = spots[next - 1],
      measured = survey(origin, p),
      angle = T.MathUtils.degToRad(dial),
      x = X(p.x),
      z = Z(p.z)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(base, 0, 0)
    arrow(74, 68, angle, needle, 35)
    label(`${dial}°`, 237, 89, 59, '#ffcf43')
    // Only the start and stamped controls belong on the map. The dashed segment
    // measures the displacement from the last stamp, not the distance left.
    arrow(X(spots[0].x), Z(spots[0].z), 0, ink, 18)
    for (let i = 1; i < next; i++) {
      const s = spots[i]
      disc(X(s.x), Z(s.z), 14, '#12685b')
      label(String(i), X(s.x), Z(s.z), 21, 'white')
    }
    ctx.save()
    ctx.beginPath()
    ctx.rect(X(left), Z(top), (right - left) * k, (bottom - top) * k)
    ctx.clip()
    ctx.strokeStyle = ink
    ctx.lineWidth = 4
    ctx.setLineDash([8, 8])
    ctx.beginPath()
    ctx.moveTo(X(origin.x), Z(origin.z))
    ctx.lineTo(x, z)
    ctx.stroke()
    if (wide) {
      // Player-set ruler. Ticks are spaced one grid square apart.
      ctx.translate(x, z)
      ctx.rotate(angle)
      ctx.strokeStyle = needle
      ctx.lineWidth = 3
      ctx.setLineDash([])
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(0, -600)
      for (let t = scale * k; t < 600; t += scale * k) {
        ctx.moveTo(-7, -t)
        ctx.lineTo(7, -t)
      }
      ctx.stroke()
    }
    ctx.restore()
    disc(x, z, 17, 'white')
    disc(x, z, 14, ink)
    arrow(x, z, angle, '#45eaff', 13)
    const from = phase === 1 ? 'Lähdöstä' : `Rastilta ${phase - 1}`
    const reading = measured.distance < 0.5 ? '0 m' : `${measured.degrees}° · ${Math.round(measured.distance)} m`
    label(`${from} nyt ${reading}`, 240, 620, 29, 'white')
    position = `${from} nyt ${reading} · Viivaimen väli ${scale} m`
    tex.needsUpdate = true
    return position
  }
}
