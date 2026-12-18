import * as T from 'three'
import { cel, applyAnime } from '../../core/AnimeShader'
import type { Arena } from '../Contracts'
import { barX, mat } from './flight'
const blue = 0x1147a8,
  navy = 0x12304d,
  white = 0xfffdf1,
  yellow = 0xffc42c,
  red = 0xef3840
const box = new T.BoxGeometry(),
  ball = new T.IcosahedronGeometry(1, 0),
  fir = new T.ConeGeometry(1, 1, 7)
type Item = [number, number, number, number, number, number, number, number?]
export class Stadium {
  root = new T.Group()
  bar = new T.Group()
  mark = new T.Group()
  shoe = new T.Group()
  private items = new Map<T.BufferGeometry, Item[]>()
  private signs = new Map<string, T.MeshBasicMaterial>()
  private b = (...args: Item) => this.put(box, args)
  private put(g: T.BufferGeometry, args: Item) {
    if (!this.items.has(g)) this.items.set(g, [])
    this.items.get(g)!.push(args)
  }
  private label(text: string, x: number, y: number, z: number, w: number, h: number, bg = '#1147a8', fg = '#ffffff', flat = false) {
    const id = text + bg + fg
    if (!this.signs.has(id)) {
      const c = document.createElement('canvas')
      c.width = 640
      c.height = 128
      const ctx = c.getContext('2d')!
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 640, 128)
      ctx.fillStyle = fg
      ctx.font = 'italic 1000 91px Arial'
      ctx.textAlign = 'center'
      ctx.fillText(text, 320, 96, 598)
      const map = new T.CanvasTexture(c)
      map.colorSpace = T.SRGBColorSpace
      map.anisotropy = 4
      this.signs.set(id, new T.MeshBasicMaterial({ map, toneMapped: false }))
    }
    const o = new T.Mesh(new T.PlaneGeometry(w, h), this.signs.get(id))
    this.root.add(o)
    o.position.set(x, y, z)
    if (flat) o.rotation.x = -Math.PI / 2
    return o
  }
  constructor(public a: Arena) {
    a.scene.add(this.root)
    this.root.userData.weather = a.weather
    this.root.add(this.bar, this.mark, this.shoe)
    const wet = a.weather === 'rain' || a.weather === 'storm' || a.weather === 'snow'
    a.scene.background = new T.Color(wet ? 0x9cb8cb : 0x73caff)
    a.scene.fog = new T.Fog(wet ? 0xb5cdd7 : 0xd9f4ff, 11, wet ? 47 : 69)
    const light = new T.DirectionalLight(0xfff1de, wet ? 1.65 : 2.55)
    light.position.set(6, 10, 5)
    this.root.add(light, new T.HemisphereLight(0xe4f6ff, 0xffd0b1, 1.67))
    const { b } = this,
      sprint = a.activity === 'sprint',
      high = a.activity === 'high',
      end = sprint ? 140 : 42
    let n = a.seed | 0
    const rand = () => (n = (Math.imul(n, 1664525) + 1_013_904_223) >>> 0) / 4294967296
    b(40, -0.14, 0, 300, 0.2, 120, 0x73bb57)
    for (let i = -9; i < end / 5; i++) b(i * 5, -0.06, -8, 5, 0.06, 26, i % 2 ? 0x7dc857 : 0x8bcf5c)
    // Terraces, handrails, floodlights, spruce forest, flags and a home crowd.
    const shirts = [blue, 0x21a8ae, white, 0xff5a43, 0xf5c244, 0x405eae, 0x2c8499, white]
    for (let i = -52; i < end + 30; i++) {
      const h = 4 + rand() * 5.4,
        x = i + rand(),
        z = -26 - rand() * 12
      this.put(fir, [x, h * 0.37, z, 3, h, 3, i % 2 ? 0x12665c : 0x297866])
      this.put(fir, [x, h * 0.72, z, 2, h * 0.67, 2, 0x2f8969])
      if (i % 9 === 0) for (let k = 0; k < 5; k++) this.put(ball, [x + k * 2, 7 + rand() * 3, z - 8, 6, 2.4, 4, 0xffffff])
      if (i % 20 === 0) {
        b(i, 6, -18, 0.16, 12, 0.16, navy)
        b(i, 12, -18, 3.8, 1.4, 0.28, navy)
        for (let l = 0; l < 12; l++) b(i + (l % 6) * 0.59 - 1.47, 11.67 + Math.floor(l / 6) * 0.65, -17.84, 0.5, 0.5, 0.08, white)
      }
      if (i % 7 === 0) {
        b(i, 3.05, -13, 0.07, 6.1, 0.07, white)
        b(i + 1, 5.4, -13, 2, 1.26, 0.05, white)
        b(i + 0.72, 5.4, -12.96, 0.34, 1.26, 0.05, blue)
        b(i + 1, 5.4, -12.96, 2, 0.34, 0.05, blue)
      }
      if (i % 6 === 0) {
        b(i, 0.39, -8.6, 6, 0.78, 0.22, navy)
        b(i, 0.84, -8.6, 6, 0.08, 0.26, white)
        const j = Math.abs(i / 6) % 3
        this.label(
          ['SUOMI   //   FIN', 'KESÄKISAT', 'SISU   0,0 %'][j],
          i,
          0.407,
          -8.47,
          5.92,
          0.65,
          ['#104d9d', '#effbff', '#ffbf32'][j],
          !j ? '#ffffff' : '#123053',
        )
      }
      for (let j = 0; j < 5; j++) {
        const y = 0.66 + j * 0.42,
          z = -10 - j * 0.8
        b(i, y / 2, z, 1, y, 0.82, j % 2 ? 0x38709b : 0x28527b)
        if (i % 12 === 0 || rand() < 0.24) continue
        const X = i + rand() * 0.31,
          Y = y + 0.5 + rand() * 0.2
        const shirt = shirts[Math.floor(rand() * shirts.length)]
        this.put(ball, [X, y + 0.22, z, 0.275, 0.36, 0.19, shirt])
        for (const s of [-1, 1]) {
          const cheer = (i + j) % 3 === 0
          b(X + s * 0.246, y + 0.29, z, 0.104, 0.29, 0.145, shirt)
          b(X + s * 0.31, y + (cheer ? 0.56 : 0.19), z + 0.06, 0.084, cheer ? 0.47 : 0.21, 0.084, 0xffc198)
        }
        this.put(ball, [X, Y, z, 0.185, 0.21, 0.18, 0xffc198])
        this.put(ball, [X, Y + 0.117, z - 0.024, 0.2, 0.17, 0.19, i % 2 ? 0x51384b : 0xd89655])
      }
    }
    // Athletics track with lane numbers and a continuous inner curb.
    for (let i = -3; i <= 3; i++) {
      const z = 1.34 * i
      b(40, -0.057, z, 200, 0.11, 1.34, i % 2 ? 0xc64c40 : 0xd55546)
      b(40, 0.001, z - 0.67, 200, 0.007, 0.046, white)
      if (sprint) {
        this.label(String(i + 4), -0.69, 0.012, z, 2, 0.77, '#c54938', '#ffffff', true)
        for (let x = 10; x < 101; x += 10) b(x, 0.007, z, 0.066, 0.007, 0.27, yellow)
      }
    }
    b(40, 0.004, 4.69, 200, 0.01, 0.05, white)
    if (sprint) {
      for (const x of [0, 100]) b(x, 0.009, 0, 0.098, 0.01, 9.37, white)
      for (let i = 0; i < 38; i++) b(100.18, 0.009, -4.55 + i * 0.246, 0.24, 0.014, 0.244, i % 2 ? navy : white)
      for (let x = 10; x <= 100; x += 10) {
        b(x, 0.38, -5.15, 1.6, 0.76, 0.23, navy)
        this.label(x === 100 ? 'MAALI' : `${x} m`, x, 0.39, -5.025, 1.54, 0.59, x === 100 ? '#e04826' : '#0e3764')
      }
      for (const z of [-4.84, 4.84]) b(100, 2.3, z, 0.18, 4.6, 0.18, blue)
      b(100, 4.48, 0, 0.28, 0.26, 9.8, white)
    } else {
      b(-10, 0.007, 0, 22, 0.009, 1.9, 0xac3e35)
      for (const z of [-0.95, 0.95]) b(-10, 0.012, z, 22, 0.01, 0.05, white)
      for (let i = -17; i < 0; i++) for (const z of [-0.83, 0.83]) b(i, 0.018, z, 0.042, 0.006, 0.2, white)
      b(-0.56, 0.017, 0, 1.12, 0.01, 1.85, 0x28b888)
      b(-0.1, 0.024, 0, 0.2, 0.01, 1.86, white)
      b(0.053, 0.024, 0, 0.105, 0.01, 1.86, red)
      const block = (parent: T.Group, x: number, y: number, z: number, w: number, h: number, d: number, c: number) => {
        const m = new T.Mesh(box, cel(c))
        m.position.set(x, y, z)
        m.scale.set(w, h, d)
        parent.add(m)
      }
      block(this.shoe, 0, 0.038, 0, 0.052, 0.014, 1.25, yellow)
      if (high) {
        b(barX + 2, 0.28, 0, 4, 0.56, 4.44, blue)
        b(barX + 2, mat - 0.045, 0, 4.04, 0.09, 4.48, 0x45b2df)
        for (const z of [-2.32, 2.32]) {
          b(barX, 1.26, z, 0.064, 2.52, 0.066, navy)
          b(barX, 0.065, z, 0.67, 0.13, 0.34, yellow)
          for (let i = 0; i < 13; i++) b(barX, 1.2 + i * 0.1, z + 0.037, 0.06, 0.02, 0.01, white)
        }
        this.label('SUOMI', barX + 2, 0.27, 2.23, 2.2, 0.41)
        block(this.bar, 0, 0, 0, 0.052, 0.048, 4.68, yellow)
        for (let i = -4; i <= 4; i++) block(this.bar, 0, 0, i * 0.53, 0.055, 0.05, 0.22, red)
      } else {
        b(5.5, 0.008, 0, 9, 0.022, 3.3, 0xe9b363)
        for (let i = 0; i < 630; i++)
          b(1.05 + 8.9 * rand(), 0.02, rand() * 3.24 - 1.62, 0.02 + rand() * 0.05, 0.004, 0.019, i % 2 ? 0xd89a4c : 0xffd884)
        for (const z of [-1.69, 1.69]) {
          b(5.5, 0.036, z, 9.1, 0.08, 0.134, white)
          for (let i = 10; i < 101; i++) b(i / 10, 0.079, z, 0.02, 0.011, i % 10 ? 0.07 : 0.13, navy)
        }
        for (let x = 2; x < 10; x++) this.label(`${x} m`, x, 0.235, -1.77, 0.82, 0.39, x % 2 ? '#1147a8' : '#142d48')
        block(this.mark, 0, 0.034, 0, 0.036, 0.012, 3.27, red)
        for (const z of [-0.14, 0.14]) block(this.mark, 0.13, 0.033, z, 0.28, 0.01, 0.15, 0x986039)
      }
    }
    this.mark.visible = false
    for (const [geo, rows] of this.items) {
      const surface = cel(0xffffff)
      // Broad horizontal surfaces should not inherit the character Fresnel highlight.
      applyAnime(surface).rim.value = 0
      const mesh = new T.InstancedMesh(geo, surface, rows.length),
        tmp = new T.Object3D()
      rows.forEach(([x, y, z, w, h, d, c], i) => {
        tmp.position.set(x, y, z)
        tmp.scale.set(w, h, d)
        tmp.updateMatrix()
        mesh.setMatrixAt(i, tmp.matrix)
        mesh.setColorAt(i, new T.Color(c))
      })
      this.root.add(mesh)
    }
    this.items.clear()
    a.camera.clearViewOffset()
    Object.assign(a.camera, { fov: 44, near: 0.045, far: 115 })
    a.camera.updateProjectionMatrix()
  }
  view(x: number, up = 0, lead = 1.05) {
    const c = this.a.camera,
      sprint = this.a.activity === 'sprint',
      scale = T.MathUtils.clamp(1.14 / c.aspect, 1, 1.85)
    const focus = x + lead * Math.min(1, c.aspect),
      h = 1.05 + up * 0.36
    c.position.set(focus + (sprint ? -3.2 : 1.75) * scale, h + (sprint ? 1.29 : 0.66) * scale, (sprint ? 5.65 : 5.4) * scale)
    c.lookAt(focus, h, sprint ? -0.6 : 0)
  }
}