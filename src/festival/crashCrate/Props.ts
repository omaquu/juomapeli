import * as T from 'three'
import { Build } from '../../world/landscape/Build'
import { size, submerged, type Dot } from './Rules'

function draw(b: Build, dot: Dot) {
  const { kind, x, z } = dot,
    [w, h, d] = size[kind],
    ink = 0x232b3e
  b.put('pole', 0x815233, x + 0.08, 0.008, z + 0.08, w * 1.14, 0.014, d * 1.16)
  if (kind === 'rock') {
    b.put('puff', 0x6a7283, x, h * 0.4, z, w * 1.17, h * 1.24, d * 1.16, 0.06, 0.22)
    b.put('pebble', 0x9ca99e, x - 0.21, h * 0.76, z - 0.13, w * 0.8, 0.58, d * 0.71, 0.1, 0.4)
    b.put('pebble', 0x9aab54, x - 0.44, h * 0.88, z - 0.22, 0.56, 0.27, 0.54)
  } else if (kind === 'tires') {
    for (let i = 0; i < 3; i++) {
      const y = ((i + 0.5) * h) / 3,
        c = i === 1 ? 0xf9cb43 : ink
      b.put('pole', c, x, y, z, w, 0.29, d)
      b.put('pole', i === 1 ? 0xdf8f2e : 0x101a2d, x, y, z, w + 0.02, 0.08, d + 0.02)
      b.put('pole', 0x465168, x, y + 0.151, z, w - 0.19, 0.041, d - 0.19)
    }
    b.put('pole', 0x101927, x, h, z, w * 0.5, 0.04, d * 0.5)
  } else if (kind === 'barrel') {
    b.put('pole', 0xde4534, x, h / 2, z, w, h, d)
    for (const y of [0.08, 0.44, 1.08, h - 0.08]) b.put('pole', ink, x, y, z, w + 0.07, 0.093, d + 0.07)
    b.put('pole', 0xffedb5, x, h * 0.5, z, w + 0.01, 0.29, d + 0.01)
    b.put('pole', 0x873423, x, h, z, w - 0.17, 0.04, d - 0.17)
    b.put('pole', 0xe8c29a, x + 0.26, h + 0.05, z, 0.2, 0.08, 0.2)
  } else if (kind === 'log') {
    b.put('pole', 0x77412e, x, h / 2, z, h, w, d, 0, 0, Math.PI / 2)
    for (const s of [-1, 1]) {
      b.put('pole', 0xf3bd74, x + (s * w) / 2, h / 2, z, h - 0.1, 0.04, d - 0.1, 0, 0, Math.PI / 2)
      b.put('pole', 0x4c3027, x + s * w * 0.31, h / 2, z, h + 0.03, 0.1, d + 0.03, 0, 0, Math.PI / 2)
    }
    b.box(0xb6703a, x, h - 0.019, z, w, 0.04, 0.135)
  } else if (kind === 'bale') {
    b.put('round', 0xe6a43b, x, h / 2, z, w, h, d)
    for (let i = 0; i < 7; i++) b.box(0xf6c750, x, 0.19 + i * 0.134, z, w - 0.14, 0.052, d + 0.006)
    for (const s of [-1, 1]) b.put('round', 0x894627, x + s * w * 0.29, h / 2, z, 0.085, h + 0.035, d + 0.05)
  } else {
    for (const s of [-1, 1]) b.box(0x753a20, x + s * (w / 2 - 0.14), h * 0.5, z, 0.25, h, d)
    for (const y of [0.34, 0.95]) {
      b.box(0xfff0cc, x, y, z, w, 0.32, d - 0.012)
      for (let i = -2; i <= 2; i++) b.box(0xd5362c, x + i * 0.48, y, z, 0.27, 0.33, d, 0.0, 0, -0.28)
    }
  }
}

// Draw arbitrary editor layouts as a few batches. Keep original centres for
// the same submersion test as the worker even for multi-part obstacles.
export function obstacles(scene: T.Scene, dots: Dot[]) {
  const batches: { mesh: T.InstancedMesh; parts: Dot[] }[] = []
  const matrix = new T.Matrix4(),
    color = new T.Color(),
    sunken = new T.Matrix4().makeTranslation(0, -25, 0)
  for (const kind of new Set(dots.map((d) => d.kind))) {
    const items = dots.filter((d) => d.kind === kind),
      b = new Build(),
      group = new T.Group()
    draw(b, { kind, x: 0, z: 0 })
    b.finish(group)
    for (const obj of group.children) {
      const src = obj as T.InstancedMesh,
        parts: Dot[] = []
      const mesh = new T.InstancedMesh(src.geometry, src.material, src.count * items.length)
      for (const d of items)
        for (let i = 0; i < src.count; i++) {
          src.getMatrixAt(i, matrix)
          src.getColorAt(i, color)
          matrix.elements[12] += d.x
          matrix.elements[14] += d.z
          mesh.setMatrixAt(parts.length, matrix)
          mesh.setColorAt(parts.length, color)
          parts.push(d)
        }
      mesh.name = 'Este / ' + kind
      mesh.castShadow = mesh.receiveShadow = true
      scene.add(mesh)
      batches.push({ mesh, parts })
      src.dispose()
    }
  }
  let previous = Infinity
  return (radius: number) => {
    if (radius >= previous) return
    for (const { mesh, parts } of batches)
      parts.forEach((d, i) => {
        if (submerged(d, radius) && !submerged(d, previous)) {
          mesh.setMatrixAt(i, sunken)
          mesh.instanceMatrix.needsUpdate = true
        }
      })
    previous = radius
  }
}
