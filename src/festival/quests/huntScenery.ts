import * as T from 'three'
import { Art, cream, gold, group, ink, pine, red } from './art'
import type { Play } from './play'
import { random } from './course'
import type { HuntCourse, Solid } from './huntCourse'

function obstacle(a: Art, { x, z, kind, half, radius }: Solid) {
  a.blob(x + 0.14, z, half + radius + 0.24, radius + 0.16)
  const bark = 0x794731,
    rope = 0xba8246,
    steel = 0x57707a
  switch (kind) {
    case 'rock':
      a.part('stone', 0x697880, x, 0.52, z, 0.99, 0.96, 0.96, 0.26, 0.7)
      a.part('stone', 0xaab3a4, x + 0.1, 1.08, z, 0.71, 0.36, 0.65, 0.19, 0.5)
      break
    case 'tires':
      for (let j = 0; j < 3; j++) {
        a.part('post', 0x212337, x, 0.17 + j * 0.33, z, 0.66, 0.31, 0.66)
        a.part('post', 0x475062, x, 0.26 + j * 0.33, z, 0.67, 0.04, 0.67)
      }
      a.part('post', 0x101324, x, 1, z, 0.39, 0.04, 0.39)
      break
    case 'barrel':
      a.part('post', red, x, 0.62, z, 0.45, 1.24, 0.45)
      for (const y of [0.08, 0.44, 0.84, 1.21]) a.part('post', steel, x, y, z, 0.47, 0.063, 0.47)
      a.part('post', cream, x, 0.64, z, 0.46, 0.29, 0.46)
      a.part('post', ink, x + 0.22, 1.25, z, 0.08, 0.04, 0.08)
      break
    case 'log':
      for (const [w, r, color] of [
        [3.06, 0.36, bark],
        [3.1, 0.29, 0xe7b56a],
        [3.12, 0.17, rope],
        [3.13, 0.13, 0xe7b56a],
      ])
        a.part('post', color, x, 0.37, z, r, w, r, Math.PI / 2)
      a.part('post', bark, x - 0.78, 0.62, z, 0.11, 0.62, 0.11, 0.43)
      break
    case 'bale':
      a.box(0xe4a52e, x, 0.62, z, 1.94, 1.24, 1.42)
      for (const s of [-1, 1]) a.box(bark, x + s * 0.53, 0.63, z, 0.075, 1.26, 1.45)
      for (let i = 0; i < 8; i++) a.box(i % 2 ? gold : 0xffdd64, x, 0.12 + i * 0.14, z, 1.95, 0.05, 1.427)
      break
    case 'fence':
      for (const s of [-1, 1]) {
        a.box(bark, x + s * half, 0.7, z, 0.17, 1.4, 0.21)
        a.box(cream, x + s * half, 1.37, z, 0.19, 0.13, 0.23)
      }
      for (const y of [0.48, 1]) {
        a.box(rope, x, y, z, half * 2, 0.24, 0.14)
        for (let i = -3; i <= 3; i++) a.box(i % 2 ? cream : red, x + i * 0.42, y, z + 0.08, 0.42, 0.18, 0.025)
      }
      break
    case 'hut':
      a.box(0xad3627, x, 1.42, z, 3.8, 2.84, 3.04)
      for (const s of [-1, 1]) {
        a.box(ink, x + s * 1.04, 3.2, z, 2.46, 0.24, 3.6, -s * 0.44)
        a.box(cream, x + s * 1.06, 3.14, z + 1.81, 2.47, 0.19, 0.12, -s * 0.44)
        a.box(cream, x + s * 1.85, 1.43, z + 1.51, 0.18, 2.85, 0.18)
      }
      a.box(0xad3627, x, 2.73, z, 1.37, 1.37, 3, Math.PI / 4)
      a.box(bark, x + 0.88, 3.59, z, 0.48, 1.75, 0.48)
      a.box(cream, x - 0.87, 1.13, z + 1.54, 1.29, 2.26, 0.12)
      a.box(bark, x - 0.87, 1.05, z + 1.61, 1.06, 2.1, 0.04)
      a.box(cream, x + 0.85, 1.6, z + 1.54, 1.23, 1.22, 0.13)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) a.box(0x2887ac, x + 0.85 + i * 0.28, 1.61 + j * 0.28, z + 1.62, 0.49, 0.5, 0.04)
      break
    case 'tower':
      for (const s of [-1, 1]) {
        for (const t of [-1, 1]) a.box(bark, x + s * 0.81, 3, z + t * 0.81, 0.18, 6, 0.18)
        for (let i = 0; i < 2; i++) a.box(rope, x, 1.27 + i * 2.52, z + s * 0.81, 0.14, 3.04, 0.14, s * 0.58)
      }
      a.box(0x115e99, x, 5.47, z, 2.47, 1.2, 2.47)
      a.box(cream, x, 6.1, z, 2.53, 0.14, 2.53)
      a.box(ink, x, 7, z, 0.09, 2, 0.09)
      a.box(gold, x + 0.59, 7.58, z, 1.16, 0.65, 0.05)
  }
}

const palettes = {
  summer: [0x74a441, 0x528334, 0x99c345, 0x47873c, 0x68a338, 0x98c144, 0xb5d847],
  spring: [0x90b456, 0x5c943d, 0xc0df63, 0x669744, 0xa8c55c, 0xf5c1cc, 0xffddec],
  autumn: [0xb38a43, 0x8a682e, 0xd7ac50, 0x983925, 0xce5328, 0xeb8527, 0xffbe38],
  winter: [0xd6e8f4, 0xaac7db, 0xf5faff, 0x738999, 0xb7d3e2, 0xdce9ee, 0xfafcff],
}
export function huntScenery(q: Play, c: HuntCourse) {
  const { p, art: a, root } = q,
    {
      bounds: { left, right, top, bottom },
      trees,
      season,
      view,
    } = c,
    [ground, shade, light, ...leaves] = palettes[season],
    winter = season === 'winter',
    r = random(q.a.seed ^ 519),
    wood = new Art(),
    canopy = group(root),
    w = right - left,
    d = bottom - top,
    mid = (top + bottom) / 2
  a.box(ground, 0, -0.18, mid + 11, w + 52, 0.36, d + 24)
  if (view === 'lake') {
    a.box(winter ? 0x9fe0fa : 0x2698bd, 0, -0.17, top - 18, w + 60, 0.24, 34)
    for (let i = 0; i < 100; i++) a.box(0xbde9f1, (r() - 0.5) * (w + 30), -0.04, top - 2 - r() * 18, 1 + r() * 3, 0.015, 0.1)
    for (let j = 0; j < 14; j++) a.box(0x995d3a, 0, 0.03, top - 0.9 - 0.45 * j, 2.1, 0.12, 0.43)
  } else a.box(ground, 0, -0.19, top - 17, w + 52, 0.36, 34)
  for (let i = -w / 2 - 12; i < w / 2 + 20; i += 6) {
    if (view === 'fell') {
      const h = 14 + r() * 18
      a.part('cone', 0x5d7480, i, h * 0.24, top - 15, 13, h, 13)
      a.part('cone', 0xe8f5fb, i, h * 0.59, top - 15, 4, h * 0.31, 4)
    } else if (view === 'meadow') obstacle(a, { x: i, z: top - 5 - r() * 5, kind: 'bale', half: 0.26, radius: 0.79 })
    else pine(wood, i, top - (view === 'lake' ? 22 : 7), 1.6 + r())
  }
  // Mark the actual playable edge, not the decorative fringe of forest.
  for (const x of [left, right]) a.box(cream, x, 0.016, mid, 0.13, 0.022, d)
  for (const z of [top, bottom]) a.box(cream, 0, 0.016, z, w, 0.022, 0.13)
  for (const b of c.blocks) obstacle(b.kind === 'hut' || b.kind === 'tower' ? wood : a, b)
  for (const { x, z } of trees) {
    const s = 0.68 + r() * 0.65
    if (r() < 0.59) {
      pine(wood, x, z, s)
      if (winter)
        for (let j = 0; j < 3; j++) {
          const rad = (1.24 - j * 0.22) * s * 0.78
          wood.part('cone', 0xe4f6ff, x, (2.43 + j * 0.89) * s, z, rad, 1.8 * s, rad, 0, j * 0.7)
        }
    } else {
      wood.blob(x + 0.4, z, 1.3, 1)
      wood.part('post', cream, x, 2.1 * s, z, 0.15, 4.2 * s, 0.15)
      for (let j = 1; j <= 6; j++) wood.part('post', 0x584447, x, 0.46 * j * s, z, 0.155, 0.05 + r() * 0.11, 0.155)
      for (let j = 0; j < 4; j++)
        wood.part(
          'stone',
          leaves[j],
          x + Math.sin(j * 2.7) * 0.65,
          (3.4 + j * 0.44) * s,
          z + 0.4 * Math.cos(j * 2),
          1.4 * s,
          1.6 * s,
          1.15 * s,
          0,
          r() * 4,
        )
    }
    a.part('stone', shade, x, 0.02, z, 1 + r(), 0.09, 1 + r(), 0, r() * 4)
  }
  wood.flush(canopy)
  // Trim only foreground instances between the camera and the runner.
  canopy.traverse((o) => {
    if (o instanceof T.InstancedMesh && o.material instanceof T.MeshStandardMaterial) {
      o.material.onBeforeCompile = (shader) => {
        shader.uniforms.runner = { value: p }
        shader.vertexShader =
          'uniform vec3 runner;\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `
          vec3 q = instanceMatrix[3].xyz - runner;
          float nearView=(1.-smoothstep(1.7,3.6,abs(q.x)))*smoothstep(-.8,.85,q.z)*(1.-smoothstep(8.,13.,q.z));
          transformed.y -= 11.*nearView/max(.02,length(instanceMatrix[1].xyz));
          #include <project_vertex>`,
          )
      }
    }
  })
  for (let i = 0; i < Math.min(4200, w * d * 0.53); i++) {
    const x = left + r() * w,
      z = top + r() * d,
      y = 0.07 + r() * 0.12
    if (i % 7 === 0) a.part('stone', i % 2 ? light : shade, x, -0.016, z, 0.6 + r(), 0.039, 0.5 + r(), 0, r() * 4)
    if (winter) continue
    a.part('cone', i % 3 ? light : shade, x, y, z, 0.083, y * 2, 0.08, 0.42)
    a.part('cone', shade, x + 0.11, y * 0.7, z, 0.056, y * 1.6, 0.068, -0.38)
    if (i % (view === 'meadow' ? 2 : 5) === 0)
      a.part('stone', [0xffb837, 0xfffcdd, 0xf4a4b8][i % 3], x - 0.08, y * 2, z, 0.085, 0.075, 0.09)
    if (i % 23 === 0) {
      a.part('post', cream, x, 0.12, z, 0.057, 0.25, 0.057)
      a.part('orb', red, x, 0.26, z, 0.18, 0.114, 0.18)
    }
  }
}

export function huntWeather(q: Play, c: HuntCourse) {
  const weather = q.a.weather,
    storm = weather === 'storm',
    snow = weather === 'snow',
    wind = weather === 'wind',
    wet = weather === 'rain' || storm
  if (wet) q.light(storm ? 0x526581 : 0x809bbc, storm ? 0x708798 : 0xa7bfcb, storm ? 28 : 36, 0x9baec0, 0x697677)
  else if (snow) q.light(0xb3c8dd, 0xe1eaf2, 32, 0xc1dbff, 0xa9c4df)
  else q.light(0x9cddff, c.season === 'autumn' ? 0xffdda2 : 0xd7f4d2, c.view === 'fell' ? 65 : 44, 0xffeda5, 0xc0d886)
  if (weather === 'clear') return () => {}
  const r = random(q.a.seed ^ 166),
    n = storm ? 760 : wind ? 100 : 440,
    mat = new T.MeshBasicMaterial({
      color: snow ? 0xffffff : wind ? palettes[c.season][6] : 0xbce7ff,
      transparent: true,
      opacity: wet ? 0.53 : 0.9,
      depthWrite: false,
    }),
    drops = new T.InstancedMesh(
      snow
        ? new T.OctahedronGeometry(0.043)
        : new T.BoxGeometry(wind ? 0.14 : 0.015, wind ? 0.056 : storm ? 0.52 : 0.33, wind ? 0.085 : 0.015),
      mat,
      n,
    ),
    seeds = Array.from({ length: n }, () => [r() * 24, r() * 9, r() * 21]),
    o = new T.Object3D()
  drops.frustumCulled = false
  drops.name = 'hunt-' + weather
  q.root.add(drops)
  return () => {
    const t = q.time,
      x = q.p.x,
      z = q.p.z
    for (let i = 0; i < n; i++) {
      const [u, v, w] = seeds[i],
        y = T.MathUtils.euclideanModulo(v - t * (storm ? 17 : wet ? 12 : snow ? 2 : 0.73), 9),
        drift = t * (wind ? 7 : storm ? 8 : wet ? 2.8 : 1.55) + (wet ? 0 : Math.sin(t * 2 + w))
      o.position.set(
        x + T.MathUtils.euclideanModulo(u + drift - x, 24) - 12,
        y,
        z + T.MathUtils.euclideanModulo(w - z, 21) - 16,
      )
      o.rotation.z = wet ? (storm ? 0.44 : 0.23) : t * 4 + i
      o.updateMatrix()
      drops.setMatrixAt(i, o.matrix)
    }
    drops.instanceMatrix.needsUpdate = true
  }
}
