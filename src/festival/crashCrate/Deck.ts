import * as T from 'three'
import { Build, paint, rand } from '../../world/landscape/Build'
import { cel } from '../../core/AnimeShader'
import { water, type Setup } from './Rules'
import { obstacles } from './Props'
import type { Arena } from '../Contracts'

function planks() {
  return paint(2048, 2048, (g) => {
    const r = rand(638)
    g.fillStyle = '#77462b'
    g.fillRect(0, 0, 2048, 2048)
    for (let y = 0; y < 2048; y += 48) {
      for (let x = -r() * 600; x < 2048; x += 617) {
        g.fillStyle = `hsl(${29 + r() * 5} 49% ${56 + r() * 11}%)`
        g.fillRect(x, y, 615, 46)
        g.fillStyle = '#ffedb963'
        g.fillRect(x, y, 615, 2)
        for (let i = 0; i < 34; i++) {
          g.fillStyle = i % 3 ? '#7b371016' : '#ffeba828'
          const ox = x + 4 + r() * 417,
            oy = y + 4 + r() * 38
          g.beginPath()
          g.ellipse(ox, oy, 5 + r() * 90, 0.2 + r() * 1.04, 0, 0, Math.PI * 2)
          g.fill()
        }
        for (const ox of [x + 12, x + 604])
          for (const oy of [y + 8, y + 38]) {
            g.fillStyle = '#623716aa'
            g.beginPath()
            g.arc(ox, oy, 2.1, 0, Math.PI * 2)
            g.fill()
          }
      }
    }
    g.translate(1024, 1024)
    const ring = (radius: number, w: number, c: string) => {
      g.beginPath()
      g.arc(0, 0, radius, 0, 2 * Math.PI)
      g.lineWidth = w
      g.strokeStyle = c
      g.stroke()
    }
    const white = '#fff1cd',
      navy = '#163e4d'
    ring(984, 88, navy)
    ring(986, 68, white)
    for (let i = 0; i < 64; i++) {
      g.rotate(Math.PI / 32)
      g.fillStyle = i % 2 ? '#ce3c2b' : white
      g.beginPath()
      g.moveTo(-44, -953)
      g.lineTo(50, -953)
      g.lineTo(64, -1026)
      g.lineTo(-38, -1026)
      g.fill()
      if (i % 4 === 0) {
        g.fillStyle = navy
        g.fillRect(-6, -945, 12, 60)
      }
    }
    g.globalAlpha = 0.6
    ring(907, 6, white)
    ring(305, 8, white)
    ring(285, 6, white)
    g.setLineDash([25, 25])
    ring(781, 6, white)
    g.setLineDash([])
    g.rotate(-0.11)
    g.globalAlpha = 0.78
    g.fillStyle = navy
    g.fillRect(-336, -62, 672, 124)
    g.fillStyle = white
    g.font = 'italic 1000 91px Arial'
    g.textAlign = 'center'
    g.fillText('KORIRALLI', 0, 32, 604)
    for (let i = -1; i <= 1; i++) {
      g.save()
      g.translate(i * 66, -87)
      g.rotate(i * 0.21)
      g.beginPath()
      g.roundRect(-22, -104, 44, 104, 10)
      g.fill()
      g.fillRect(-10, -142, 20, 50)
      g.fillRect(-13, -145, 26, 10)
      g.fillStyle = navy
      g.fillRect(-22, -73, 44, 40)
      g.restore()
    }
    g.font = '900 96px Arial'
    g.fillText('24', 0, 180)
    for (const s of [-1, 1]) for (const y of [114, 138, 162]) g.fillRect(s * 92, y, s * (110 - (y - 114) * 1.14), 9)
    g.globalAlpha = 0.12
    g.fillStyle = '#672a16'
    for (let i = 0; i < 3400; i++) g.fillRect(r() * 2048 - 1024, r() * 2048 - 1024, 2 + r() * 35, 1 + r() * 3)
  })
}
function shore(a: Arena, setup: Setup) {
  const { scene, field } = a,
    r = rand(setup.seed),
    b = new Build(),
    snow = field?.season === 'winter' || a.weather === 'snow'
  const leaves = snow ? 0xe9f9ff : field?.season === 'autumn' ? 0xcb6631 : field?.season === 'spring' ? 0x92be4d : 0x387454
  const basin = new T.Mesh(new T.PlaneGeometry(230, 230), cel(snow ? 0x6593b2 : 0x287f99, { roughness: 0.5 }))
  basin.rotation.x = -Math.PI / 2
  basin.position.y = water
  scene.add(basin)
  for (let i = 0; i < 1400; i++) {
    const x = (r() - 0.5) * 95,
      z = (r() - 0.5) * 95
    b.box(i % 3 ? 0x4b9ca9 : 0x8dd4cd, x, water + 0.01, z, 0.22 + r() * 1.25, 0.017, 0.02 + r() * 0.095, 0, r() * 0.12)
  }
  for (let i = 0; i < 64; i++) {
    const angle = (Math.PI * i) / 32,
      dx = Math.sin(angle),
      dz = Math.cos(angle),
      dist = setup.radius + 5 + r() * 5
    const x = dx * dist,
      z = dz * dist
    if (i % 4 === 0) {
      const x = dx * (setup.radius + 1.65),
        z = dz * (setup.radius + 1.65)
      b.put('orb', 0xef4924, x, water + 0.25, z, 0.83, 0.94, 0.83)
      b.put('pole', 0xffefcf, x, water + 0.36, z, 0.855, 0.22, 0.855)
      b.put('pole', 0x293d48, x, water + 0.75, z, 0.12, 0.43, 0.12)
    }
    if (field?.view === 'lake' || !field?.view) {
      if (i % 14 > 6) continue
    }
    b.put('puff', snow ? 0xf6faff : 0x809747, x, water - 0.23, z, 6, 2.1, 6)
    for (let j = 0; j < 4; j++)
      b.put('pebble', 0x627889, x - dx * (1.9 + r()) + r(), water, z - dz * (2 + r()) + r(), 1.6, 1.3, 1.6)
    if (field?.view === 'fell') b.put('pebble', 0x788494, x, water + 0.6, z, 3.8, 2 + r() * 2, 3.8)
    else if (field?.view !== 'meadow' || i % 5 === 0) {
      const h = 2 + r() * 2
      b.put('pole', 0x624030, x, water + 1, z, 0.41, 2.4, 0.41)
      for (let j = 0; j < 3; j++)
        b.put(
          'cone',
          j === 0 ? 0x1f584d : leaves,
          x,
          water + 1.5 + h * (0.2 + j * 0.21),
          z,
          h * (0.78 - j * 0.12),
          h * 0.79,
          h * (0.78 - j * 0.12),
        )
    }
  }
  b.finish(scene, false)
}
export function deck(a: Arena, setup: Setup) {
  const { scene, weather } = a,
    overcast = weather === 'storm' || weather === 'rain'
  const sun = new T.DirectionalLight('#fff1cb', overcast ? 1.79 : 2.4),
    r = setup.radius + 2
  sun.position.set(-r * 0.57, r * 1.45, r * 0.69)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.25, far: 4 * r })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = 0.023
  sun.shadow.bias = -0.0002
  scene.add(sun, new T.HemisphereLight('#d2f3ff', '#e7cdc3', 1.8))
  scene.background = new T.Color(0x96ccd8)
  shore(a, setup)
  const change = obstacles(scene, setup.dots),
    base = new T.Group()
  const top = new T.Mesh(new T.CircleGeometry(1, 144), cel('#ffffff', { map: planks(), roughness: overcast ? 0.45 : 0.76 }))
  top.rotation.x = -Math.PI / 2
  top.receiveShadow = true
  const edge = new T.Mesh(new T.CylinderGeometry(1, 1, 1.3, 144, 1, true), cel(0x793f2a))
  edge.position.y = -0.65
  const rim = new T.Mesh(new T.CylinderGeometry(1.002, 1.002, 0.23, 144, 1, true), cel(0x963428))
  rim.position.y = -0.12
  base.add(edge, rim, top)
  scene.add(base)
  function update(radius: number) {
    base.scale.set(radius, 1, radius)
    change(radius)
  }
  update(setup.radius)
  return { update, dispose: () => sun.shadow.dispose() }
}
