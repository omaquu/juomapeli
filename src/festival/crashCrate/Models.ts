import * as T from 'three'
import { Build, paint } from '../../world/landscape/Build'
import { cel } from '../../core/AnimeShader'
import { width, depth } from './Rules'

const teams = [0xf34130, 0x138bfa, 0x36b647, 0xb341de, 0xff9f10, 0x08c6b5]
const ink = 0x182439,
  cream = 0xffefb4
export function crate(scene: T.Scene, id: number, mine: boolean, name: string) {
  const color = teams[id],
    b = new Build(),
    root = new T.Group()
  root.name = `Kori ${id}`
  b.put('round', ink, 0, 0, 0, width + 0.1, 0.21, depth + 0.1)
  b.box(color, 0, 0.098, 0, width, 0.075, depth)
  for (const s of [-1, 1]) {
    const x = (width / 2 - 0.05) * s,
      z = (depth / 2 - 0.05) * s
    for (const y of [0.18, 0.43]) {
      b.box(color, x, y, 0, 0.12, 0.166, depth)
      b.box(color, 0, y, z, width, 0.166, 0.12)
    }
    for (let i = -3; i <= 3; i++) b.box(color, i * 0.36, 0.28, z, 0.074, 0.39, 0.166)
    for (let i = -2; i <= 2; i++) b.box(color, x, 0.28, i * 0.36, 0.166, 0.39, 0.074)
    b.box(cream, 0, 0.31, z * 1.08, 0.72, 0.26, 0.045)
    for (let i = -1; i <= 1; i++) b.box(color, i * 0.14, 0.31, z * 1.11, 0.07, 0.19, 0.018, 0, 0, -0.38)
    for (const k of [-1, 1]) {
      b.put('round', ink, x, 0.149, k * z, 0.22, 0.33, 0.23)
      b.box(cream, x, 0.495, k * z, 0.18, 0.05, 0.18)
    }
  }
  b.finish(root)
  scene.add(root)
  const boost = new T.Mesh(new T.RingGeometry(1.48, 1.61, 64), new T.MeshBasicMaterial({ color: 0xffe953 }))
  boost.rotation.x = -Math.PI / 2
  boost.position.y = -0.068
  root.add(boost)
  const map = paint(384, 96, () => {}),
    ctx = (map.image as HTMLCanvasElement).getContext('2d')!
  const tag = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }),
  )
  tag.renderOrder = mine ? 4 : 3
  scene.add(tag)
  let previous = -1
  function update(held: number, camera: T.PerspectiveCamera, boosted: boolean) {
    boost.visible = boosted
    if (held !== previous) {
      previous = held
      ctx.clearRect(0, 0, 384, 96)
      ctx.fillStyle = mine ? '#ffde46' : '#16293f'
      ctx.beginPath()
      ctx.roundRect(2, 2, 380, 78, 32)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(172, 77)
      ctx.lineTo(212, 77)
      ctx.lineTo(192, 96)
      ctx.fill()
      ctx.fillStyle = '#' + color.toString(16).padStart(6, '0')
      ctx.beginPath()
      ctx.arc(43, 41, 23, 0, 7)
      ctx.fill()
      ctx.fillStyle = mine ? '#142738' : '#fff'
      ctx.font = '900 48px Arial'
      ctx.textAlign = 'left'
      ctx.fillText(mine ? 'SINÄ' : name, 81, 58, 197)
      ctx.textAlign = 'right'
      ctx.fillText(String(held), 352, 58)
      map.needsUpdate = true
    }
    const p = tag.position.copy(root.position)
    p.y += 1.62
    p.z -= 0.62
    p.project(camera)
    // Pin distant opponents to the edge of the view as direction markers.
    const divisor = Math.max(1, Math.abs(p.x) / 0.84, Math.abs(p.y) / 0.83)
    p.x /= divisor
    p.y /= divisor
    if(p.x<-.38 && p.y>.4)p.y=.4
    if(p.x>.56 && p.y>.68)p.y=.68
    p.z = 0.99
    p.unproject(camera)
    tag.quaternion.copy(camera.quaternion)
    const span = camera.position.distanceTo(p) * Math.tan((camera.fov * Math.PI) / 360) * 2
    const w = span * Math.min(mine ? 0.185 : 0.156, camera.aspect * 0.26) * (divisor === 1 ? 1 : 0.75)
    tag.scale.set(w, w * 0.25, 1)
  }
  return { root, tag, update }
}

// One draw for the entire field. Crisp rings in the profile separate the
// glass, printed label, shoulder, foil and crimped crown.
export function bottles(scene: T.Scene, count: number) {
  const green = 0x174132,
    gold = 0xffb52b
  const profile = [
    [0, -0.34, green],
    [0.126, -0.34, green],
    [0.151, -0.309, green],
    [0.151, -0.23, green],
    [0.153, -0.229, cream],
    [0.153, -0.19, cream],
    [0.154, -0.189, 0xe94022],
    [0.154, -0.086, 0xe94022],
    [0.153, -0.085, cream],
    [0.153, -0.02, cream],
    [0.15, -0.019, green],
    [0.15, 0.058, green],
    [0.14, 0.095, green],
    [0.071, 0.18, 0x3e754b],
    [0.059, 0.275, green],
    [0.072, 0.281, gold],
    [0.077, 0.315, gold],
    [0.066, 0.34, cream],
    [0, 0.34, gold],
  ]
  const g = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    12,
  )
  const tints = new Float32Array(g.attributes.position.count * 3),
    color = new T.Color()
  for (let i = 0; i < tints.length / 3; i++) color.setHex(profile[i % profile.length][2]).toArray(tints, i * 3)
  g.setAttribute('color', new T.BufferAttribute(tints, 3))
  const mesh = new T.InstancedMesh(g, cel(0xffffff, { vertexColors: true, roughness: 0.27 }), count)
  mesh.name = 'Pullot'
  mesh.castShadow = true
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  return mesh
}

export function fragments(scene: T.Scene) {
  const count = 140,
    mesh = new T.InstancedMesh(new T.OctahedronGeometry(0.088), new T.MeshBasicMaterial(), count)
  const o = new T.Object3D(),
    color = new T.Color(),
    r = Math.random
  mesh.frustumCulled = false
  mesh.count = 0
  scene.add(mesh)
  const shards = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, color.setHex([0xffea87, 0x286d56, 0xfffbda, 0xa0f3db][i % 4]))
    return { p: new T.Vector3(), v: new T.Vector3(), life: 0 }
  })
  let index = 0
  return {
    burst(p: T.Vector3) {
      for (let i = 0; i < 9; i++) {
        const s = shards[index++ % count]
        s.p.copy(p)
        s.v.set(r() * 7 - 3.5, 2 + r() * 4, r() * 7 - 3.5)
        s.life = 0.33 + r() * 0.21
      }
    },
    update(dt: number) {
      mesh.count = 0
      for (const s of shards) {
        if (s.life <= 0) continue
        s.life -= dt
        s.v.y -= 20 * dt
        s.p.addScaledVector(s.v, dt)
        o.position.copy(s.p)
        o.rotation.set(s.life * 15, s.v.x, s.life * 9)
        o.scale.set(0.5, Math.max(0.01, Math.min(1.6, s.life * 7)), 0.64)
        o.updateMatrix()
        mesh.setMatrixAt(mesh.count++, o.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}
