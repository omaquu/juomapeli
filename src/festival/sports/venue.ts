import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { cel } from '../../core/ShaderLibrary'
import { applyAnime } from '../../core/AnimeShader'
import { houseZ, type Sport } from './rules'
import { mesh, lettering, paint } from './props'

export function venue(root: T.Group, sport: Sport, seed: number) {
  const curl = sport === 'curl',
    field = sport === 'throw',
    pins = sport === 'pins'
  let state = seed | 0
  const rnd = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const pieces: T.BufferGeometry[] = []
  function part(g: T.BufferGeometry, color: string, x: number, y: number, z: number, rz = 0) {
    g.rotateZ(rz)
    g.translate(x, y, z)
    const c = new T.Color(color),
      n = g.attributes.position.count,
      colors = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) c.toArray(colors, 3 * i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    pieces.push(g)
  }
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, rz = 0) =>
    part(new T.BoxGeometry(w, h, d), c, x, y, z, rz)
  const post = (x: number, y: number, z: number, r: number, h: number, c: string, top = r) =>
    part(new T.CylinderGeometry(top, r, h, 12), c, x, y, z)
  const cream = '#fff2ca',
    navy = '#163e54',
    red = '#d8402d',
    gold = '#ffb92a'
  function sign(text: string, x: number, y: number, z: number, w: number, h: number, color = navy) {
    const map = paint(768, 192, (c) => {
      c.fillStyle = color
      c.fillRect(0, 0, 768, 192)
      c.strokeStyle = cream
      c.lineWidth = 7
      c.strokeRect(12, 12, 744, 168)
      lettering(c, text, 384, 103, 122, cream, 694)
    })
    mesh(root, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }), x, y, z)
  }
  function surface(w: number, d: number, z: number, sand = false) {
    const map = paint(768, 1536, (c) => {
      if (sand) {
        c.fillStyle = '#edbf81'
        c.fillRect(0, 0, 768, 1536)
        for (let i = 0; i < 12000; i++) {
          c.fillStyle = i % 2 ? '#b774362c' : '#fff4bb44'
          c.fillRect(rnd() * 768, rnd() * 1536, 2 + rnd() * 6, 1 + rnd() * 3)
        }
      } else {
        c.fillStyle = '#723628'
        c.fillRect(0, 0, 768, 1536)
        for (let i = 0; i < 12; i++) {
          c.fillStyle = ['#bd6d39', '#d98748', '#d07940', '#df8f4e'][i % 4]
          c.fillRect(i * 64, 0, 62, 1536)
          for (let j = 0; j < 90; j++) {
            c.fillStyle = j % 2 ? '#72250c24' : '#ffce8b35'
            c.fillRect(i * 64 + 62 * rnd(), 1536 * rnd(), 2, 50 + 270 * rnd())
          }
        }
      }
    })
    const material = cel('#ffffff', { map, roughness: sand ? 0.93 : 0.36 })
    applyAnime(material).rim.value = 0.01
    mesh(root, new T.PlaneGeometry(w, d), material, 0, 0, z).rotation.x = -Math.PI / 2
  }
  const house = new T.Group()
  root.add(house)
  house.position.z = houseZ
  if (curl) {
    surface(3.2, 8, -3.15)
    box(0, -0.17, -3.15, 3.2, 0.33, 8, '#743823')
    ;[1.08, 0.79, 0.48, 0.22].forEach((radius, i) => {
      const color = ['#215ac1', cream, red, gold][i]
      mesh(
        house,
        new T.CircleGeometry(radius, 72),
        new T.MeshBasicMaterial({ color, toneMapped: false }),
        0,
        0.007 + i * 0.002,
      ).rotation.x = -Math.PI / 2
    })
    box(0, -2.14, -3, 25, 0.15, 26, '#994d36')
    box(0, 1, -10, 20, 7, 0.2, '#174453')
    for (let i = -16; i <= 16; i++) box(0.56 * i, 1, -9.88, 0.5, 7, 0.06, '#275665')
    for (const x of [-1, 1]) {
      box(x * 1.52, 0.005, -3.15, 0.043, 0.01, 8, gold)
      for (let j = 0; j < 18; j++) box(x * 1.386, 0.005, -0.4 * j, 0.12, 0.01, 0.024, cream)
      for (let i = 0; i < 5; i++) {
        const z = -i * 1.86
        post(x * 2.39, -1.34, z, 0.07, 1.43, navy)
        post(x * 2.39, -1.99, z, 0.35, 0.13, navy)
        post(x * 2.39, -0.63, z, 0.39, 0.17, red)
        post(x * 2.39, -0.74, z, 0.38, 0.055, gold)
      }
      for (let k = 0; k < 3; k++) {
        box(x * 3.4, 0.15 + k, -9.42, 3.35, 0.09, 0.65, '#bf6839')
        for (let i = 0; i < 9; i++) {
          const px = x * (1.96 + i * 0.36),
            y = 0.2 + k,
            c = ['#23a072', '#922431', '#ea8c13'][Math.floor(rnd() * 3)]
          post(px, y + 0.22, -9.43, 0.123, 0.44, c)
          post(px, y + 0.48, -9.43, 0.048, 0.22, c)
          post(px, y + 0.18, -9.43, 0.125, 0.19, cream)
        }
      }
      for (let k = 0; k < 3; k++) {
        post(4 * x, 2.1, -k * 3, 0.56, 0.47, '#bd3d29', 0.17)
        post(4 * x, 1.86, -k * 3, 0.48, 0.08, cream)
        post(4 * x, 3.1, -k * 3, 0.025, 1.6, navy)
      }
    }
    sign('BAARI', 0, 0.44, -9.68, 2.4, 0.62, '#b52f23')
    box(0, 0.006, -0.4, 2.9, 0.012, 0.06, cream)
    for (let j = 0; j < 11; j++) box(0, 0.006, -0.8 - j * 0.34, 0.022, 0.012, 0.18, cream)
  } else {
    const far = field ? 76 : 11
    box(0, -0.32, -38, 130, 0.49, 130, '#76b944')
    box(0, -0.37, -far - 20, 110, 0.7, 36, '#38a9c5')
    for (let i = 0; i < 90; i++) box(58 * rnd() - 29, -0.012, -far - 3 - rnd() * 22, 1 + rnd() * 3, 0.01, 0.085, '#a1f7ee')
    for (let i = 0; i < 70; i++) {
      const x = (i % 2 ? 1 : -1) * (6 + 18 * rnd()),
        z = 3 - rnd() * (far + 2),
        h = 1.3 + rnd() * 4
      post(x, h * 0.27, z, 0.115, h * 0.6, '#7c422c')
      for (let j = 0; j < 3; j++)
        post(x, h * (0.45 + j * 0.19), z, h * (0.26 - j * 0.04), h * 0.55, ['#125448', '#127558', '#39a466'][j], 0)
    }
    for (let j = 0; j < 52; j++) post(-50 + 2 * j, 0, -far - 31 - rnd() * 5, 4, 7 + 11 * rnd(), '#377c68', 0)
    if (!field)
      for (const side of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const x = side * (3.25 + i * 0.76),
            z = -10.3 + rnd() * 0.7,
            h = 1.3 + rnd() * 1.7
          post(x, 0.4, z, 0.112, 0.8, '#753522')
          post(x, h * 0.65, z, 0.76, h * 0.85, '#12624a', 0.038)
          post(x, h * 0.92, z, 0.59, h * 0.75, '#218155', 0.025)
        }
    for (let i = 0; i < 430; i++) {
      const x = (i % 2 ? 1 : -1) * ((field ? 4.7 : 3) + rnd() * 4.6),
        z = 1 - rnd() * far
      box(x, 0.008, z, 0.042, 0.22, 0.05, '#458632', rnd() - 0.5)
      if (i % 3 === 0) {
        const c = [cream, gold, '#e478af'][(i % 7) % 3]
        for (let j = 0; j < 3; j++) box(x, 0.12, z, 0.167, 0.041, 0.046, c, (j * Math.PI) / 3)
        box(x, 0.12, z + 0.026, 0.049, 0.049, 0.04, gold)
      }
    }
    if (field) {
      for (let i = 0; i < 14; i++) box(0, -0.044, -2.5 - i * 5, 9, 0.087, 5, i % 2 ? '#83c24b' : '#6eb949')
      for (const s of [-1, 1]) {
        box(s * 4.5, 0.008, -34, 0.1, 0.02, 70, cream)
        for (let i = 1; i <= 13; i++) {
          box(s * 3.94, 0.008, -5 * i, 1.1, 0.02, 0.1, cream)
          post(s * 5, 0.36, -5 * i, 0.035, 0.9, navy)
          sign(`${i * 5} m`, s * 5, 0.72, -5 * i + 0.05, 1.35, 0.53, i % 2 ? navy : red)
        }
      }
      box(0, -0.04, 0.8, 4, 0.08, 1.9, red)
      box(0, 0.01, 0, 4, 0.03, 0.12, cream)
    } else {
      const w = pins ? 5.8 : 3.72
      surface(w, 10.5, -4, pins)
      for (const s of [-1, 1]) {
        box(s * (w / 2 + 0.065), -0.031, -4, 0.13, 0.15, 10.5, pins ? '#b16e3e' : navy)
        box(s * 3.52, 1.6, -9.5, 0.12, 3.35, 0.12, cream)
        for (let i = 0; i < 7; i++) box(s * (3.52 + i * 0.68), 0.38, -9.5, 0.135, 0.94, 0.13, '#c27843')
        box(s * 5.58, 0.58, -9.48, 4.2, 0.15, 0.13, cream)
        if (!pins) {
          box(s * 1.69, 0.005, -4, 0.048, 0.01, 10.45, cream)
          for (let i = 0; i < 4; i++) box(s * (0.19 + i * 0.34), 0.006, -3 + i * 0.21, 0.086, 0.01, 0.14, navy)
        }
      }
      box(0, 0.01, 0.23, 1.8, 0.02, 0.08, cream)
      for (const s of [-1, 1])
        sign(pins ? 'KYLÄKISAT' : 'KAATORATA', s * 2.39, 0.53, -9.38, 1.85, 0.49, pins ? navy : '#bd3024')
    }
  }
  const scenery = cel('#ffffff', { vertexColors: true })
  applyAnime(scenery).rim.value = 0.008
  mesh(root, mergeGeometries(pieces), scenery)
  pieces.forEach((p) => p.dispose())
  const flags: T.Mesh[] = []
  if (!curl) {
    for (let i = 0; i < 17; i++) {
      const z = field ? -71 : -9.5,
        x = (i - 8) * 0.44
      const g = new T.ConeGeometry(0.199, 0.31, 3)
      g.translate(0, -0.155, 0)
      const flag = mesh(
        root,
        g,
        cel([red, cream, navy, gold][i % 4]),
        x,
        field ? 2.45 : pins ? 1.27 + 0.012 * x * x : 1.55 + 0.012 * x * x,
        z,
      )
      flag.rotation.z = Math.PI
      flags.push(flag)
    }
  }
  return {
    house,
    animate: (t: number) =>
      flags.forEach((f, i) => {
        f.rotation.x = 0.22 * Math.sin(3 * t + i * 0.7)
      }),
  }
}
