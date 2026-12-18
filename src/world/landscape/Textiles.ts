import * as T from 'three'
import { cel } from '../../core/ShaderLibrary'
import { paint, rand, Build, clock } from './Build'

export function scoreboard(b: Build) {
  const map = paint(1200, 820, (g) => {
    const r = rand(42),
      cream = '#fff6d8',
      gold = '#ffd456'
    const background = g.createLinearGradient(0, 0, 1100, 800)
    background.addColorStop(0, '#1b5950')
    background.addColorStop(1, '#0c3034')
    g.fillStyle = background
    g.fillRect(0, 0, 1200, 820)
    for (let i = 0; i < 32000; i++) {
      g.fillStyle = 'rgba(243,239,209,.055)'
      g.fillRect(r() * 1200, r() * 820, r() * 9, 1)
    }
    g.strokeStyle = '#94c0a3'
    g.lineWidth = 4
    g.strokeRect(22, 22, 1156, 776)
    g.fillStyle = cream
    g.font = '900 151px Arial Black,Arial'
    g.textAlign = 'center'
    g.fillText('KISATAULU', 600, 191, 937)
    for (const x of [94, 1106]) {
      g.fillStyle = gold
      g.beginPath()
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2,
          d = i % 2 ? 17 : 37
        g.lineTo(x + d * Math.cos(a), 136 + d * Math.sin(a))
      }
      g.fill()
    }
    g.fillStyle = gold
    g.fillRect(64, 242, 1072, 8)
    const list = ['Valitse laji', 'Olympialaiset • 23 lajia', 'Omat kartat']
    list.forEach((text, i) => {
      const y = 347 + i * 172
      g.fillStyle = [gold, '#75e0df', '#ff9860'][i]
      g.beginPath()
      g.arc(135, y, 57, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = '#153739'
      g.textAlign = 'center'
      g.font = '900 78px Arial'
      g.fillText(String(i + 1), 135, y + 27)
      g.font = 'bold 92px Arial'
      g.textAlign = 'left'
      g.fillStyle = cream
      g.fillText(text, 238, y + 31, 883)
      if (i < 2) {
        g.fillStyle = '#659484'
        g.fillRect(70, y + 85, 1060, 3)
      }
    })
  })
  const group = new T.Group()
  group.position.set(-2.65, 1.58, -2.5)
  group.name = 'KISATAULU'
  const panel = new T.Mesh(new T.PlaneGeometry(2.42, 1.66), new T.MeshBasicMaterial({ map, toneMapped: false }))
  panel.position.z = 0.118
  group.add(panel)
  b.box(0x40251b, -2.65, 1.58, -2.5, 2.7, 1.95, 0.19)
  for (const s of [-1, 1]) {
    b.box(0xbd7139, -2.65, 1.58 + s * 0.893, -2.4, 2.72, 0.133, 0.097)
    b.box(0xd38c47, -2.65 + s * 1.277, 1.58, -2.397, 0.13, 1.66, 0.102)
    b.box(0x884a28, -2.65 + s * 1.02, 0.52, -2.54, 0.15, 1.04, 0.18)
    b.box(0x663522, -2.65 + s * 1.02, 0.074, -2.48, 0.24, 0.148, 0.71)
    for (const y of [0.68, 2.47]) b.put('orb', 0xfdd073, -2.65 + s * 1.26, y, -2.334, 0.066, 0.066, 0.038)
  }
  b.box(0x99512c, -2.65, 0.679, -2.275, 2.76, 0.07, 0.224)
  b.box(0xfff6d5, -2.02, 0.74, -2.23, 0.17, 0.041, 0.045, 0, -0.18)
  b.box(0xffc937, -2.32, 0.74, -2.24, 0.14, 0.045, 0.045, 0, 0.2)
  return group
}

export function rug(b: Build) {
  const map = paint(1024, 1024, (g) => {
    const cream = '#fff1cb',
      indigo = '#16385a',
      red = '#c63828',
      teal = '#2c8495'
    g.fillStyle = cream
    g.fillRect(0, 0, 1024, 1024)
    function band(y: number, h: number, color: string) {
      g.fillStyle = color
      g.fillRect(0, y, 1024, h)
      g.fillRect(0, 1024 - y - h, 1024, h)
    }
    function diamond(x: number, y: number, d: number, color: string) {
      g.fillStyle = color
      for (let i = 0; i < d; i += 4) {
        g.fillRect(x - d + i, y + i, 2 * (d - i), 4)
        g.fillRect(x - d + i, y - i - 4, 2 * (d - i), 4)
      }
    }
    for (const y of [0, 256]) {
      band(y, 14, indigo)
      band(y + 23, 6, teal)
      band(y + 37, 23, red)
      band(y + 72, 7, indigo)
      band(y + 91, 119, y ? teal : indigo)
      band(y + 221, 8, red)
      band(y + 236, 12, indigo)
      for (let x = 0; x <= 1024; x += 128)
        for (const cy of [y + 150, 874 - y]) {
          diamond(x, cy, 54, cream)
          diamond(x, cy, 36, red)
          diamond(x, cy, 16, cream)
          diamond(x + 64, cy, 13, cream)
        }
    }
    const r = rand(101)
    for (let i = 0; i < 1024; i += 2) {
      g.fillStyle = `rgba(36,16,18,${r() * 0.24})`
      g.fillRect(0, i, 1024, 1)
      g.fillStyle = 'rgba(255,235,202,.13)'
      g.fillRect(i, 0, 1.1, 1024)
    }
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(4.5, 3.55), cel(0xffffff, { map, roughness: 1 }))
  mesh.rotation.x = -Math.PI * 0.5
  mesh.position.set(0, 0.012, 0.45)
  mesh.receiveShadow = true
  for (let i = 0; i < 94; i++)
    for (const s of [-1, 1])
      b.box(0xffedc4, i * 0.048 - 2.23, 0.009, 0.45 + s * 1.83, 0.031, 0.015, 0.151, 0, 0.12 * Math.sin(i))
  return mesh
}

export function bunting(b: Build) {
  const pos: number[] = [],
    colors: number[] = [],
    cord = 0x663e24
  const y = (x: number) => 2.93 + 0.37 * (x / 4.5) ** 2
  for (let i = 0; i < 23; i++) {
    const x = (i - 11) * 0.4,
      a = x - 0.17,
      d = x + 0.17
    b.line(cord, [x - 0.201, y(x - 0.201), -2.12], [x + 0.201, y(x + 0.201), -2.12], 0.019)
    pos.push(a, y(a), -2.12, x + 0.03, y(x) - 0.412, -2.1, d, y(d), -2.12)
    const c = new T.Color([0xfc5835, 0xffcb38, 0x14b7ac, 0xfff0d7, 0x2284cd][i % 5])
    for (let j = 0; j < 3; j++) colors.push(c.r, c.g, c.b)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const m = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  m.customProgramCacheKey = () => 'viirit'
  m.onBeforeCompile = (s) => {
    s.uniforms.t = clock
    s.vertexShader =
      'uniform float t;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    if(gl_VertexID%3==1)transformed.z+=.08*sin(position.x*2.+t*3.);`,
      )
  }
  return new T.Mesh(g, m)
}
