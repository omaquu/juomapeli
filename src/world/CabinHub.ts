import * as T from 'three'
import { Build, rand, pick, wood, clock } from './landscape/Build'
import { scoreboard, rug, bunting } from './landscape/Textiles'
import { hearth } from './landscape/Hearth'
import { details } from './landscape/Details'
import type { Box } from '../core/Types'

const white = 0xffeed1,
  bark = 0x6a3626,
  honey = 0xca7d42,
  blue = 0x11579d
export class CabinHub {
  root = new T.Group()
  boxes: Box[] = []
  board: T.Object3D
  private fire: T.PointLight
  private collision = (x: number, y: number, z: number, w: number, h: number, d: number) =>
    this.boxes.push({ x, y, z, w, h, d })
  constructor() {
    const logs = new Build(),
      decor = new Build()
    this.root.name = 'Rantamökki'
    this.shell(logs)
    this.terrace(logs, decor)
    this.furnish(decor)
    this.board = scoreboard(logs)
    this.fire = hearth(decor, this.root)
    details(this.root, decor)
    this.collision(4.17, 0.37, -1.03, 0.96, 0.74, 0.66)
    this.collision(-4.19, 0.41, -1.52, 0.62, 0.82, 0.62)
    this.root.add(this.board, rug(decor), bunting(logs))
    this.collision(-2.65, 1.27, -2.5, 2.72, 2.54, 0.48)
    this.collision(2.93, 2, -2.24, 2.42, 4, 1.37)
    this.collision(2.93, 0.084, -2.24, 2.52, 0.168, 1.9)
    logs.finish(this.root, true, wood())
    decor.finish(this.root)
  }
  update(t: number) {
    clock.value = t
    this.fire.intensity = 3.35 + 0.32 * Math.sin(t * 7) + 0.21 * Math.sin(t * 13.8)
  }
  private shell(b: Build) {
    const r = rand(444),
      log = () => pick(r, [0xb96e3c, 0xc37840, 0xb96b38, 0xc9854c, 0xd18a52])
    const { box } = b
    box(bark, 0, -0.209, -1.25, 10.22, 0.19, 11.56)
    this.collision(0, -0.15, -1.25, 10.22, 0.3, 11.58)
    for (let i = 0; i < 46; i++) {
      const z = 4.375 - i * 0.25,
        joint = r() * 6 - 3
      for (const side of [-1, 1]) {
        const x = side * 5.1
        box(
          i < 30 ? pick(r, [0xe39c57, 0xe4a569, 0xd89556, 0xe3aa70]) : pick(r, [0xc8844e, 0xd39452, 0xc5804c]),
          (x + joint) / 2,
          -0.067,
          z,
          Math.abs(x - joint) - 0.009,
          0.134,
          0.241,
        )
      }
    }
    this.collision(0, 1.8, 4.62, 10.42, 3.6, 0.24)
    // Recessed chinking: the dark joints should not leak skylight.
    box(bark, 0, 1.82, 4.63, 10.21, 3.64, 0.269)
    box(bark, 0, 3.83, 0.69, 10.77, 0.09, 8.36)
    for (const s of [-1, 1]) {
      box(bark, s * 5.1, 0.55, 0.78, 0.26, 1.1, 8.03)
      box(bark, s * 5.1, 3.23, 0.78, 0.26, 0.81, 8.03)
      for (const z of [-2.06, 3.6]) box(bark, s * 5.1, 1.96, z, 0.26, 1.75, 2.38)
      box(bark, s * 4.535, 1.82, -2.96, 1.45, 3.64, 0.276)
    }
    for (let i = 0; i < 13; i++) {
      const y = 0.138 + i * 0.28
      box(log(), 0, y, 4.63, 10.57, 0.272, 0.3)
      for (const s of [-1, 1]) {
        const x = 5.1 * s
        if (i < 4 || i > 9) box(log(), x, y, 0.78, 0.31, 0.272, 8.05)
        else for (const z of [-2.06, 3.6]) box(log(), x, y, z, 0.31, 0.272, 2.39)
        box(log(), s * 4.535, y, -2.96, 1.47, 0.272, 0.3)
      }
    }
    for (const s of [-1, 1]) {
      this.collision(5.1 * s, 1.85, 0.78, 0.31, 3.7, 7.77)
      this.collision(4.53 * s, 1.85, -2.96, 1.47, 3.7, 0.3)
      box(bark, 3.92 * s, 1.75, -2.92, 0.31, 3.5, 0.4)
      box(bark, 4.87 * s, 1.8, 4.4, 0.29, 3.6, 0.35)
      for (const y of [1.08, 2.826]) box(white, 5 * s, y, 0.78, 0.36, 0.13, 3.48)
      box(white, 5 * s, 1.955, 0.78, 0.11, 0.06, 3.38)
      for (const z of [-0.88, 0.78, 2.44]) box(white, 5 * s, 1.95, z, 0.27, 1.68, 0.117)
      box(bark, 4.94 * s, 1, 0.78, 0.55, 0.13, 3.68)
      b.line(honey, [s * 3.94, 2.46, -2.96], [s * 3.04, 3.39, -2.96], 0.184, 'box')
    }
    for (let i = 0; i < 20; i++) box(log(), (i - 9.5) * 0.54, 3.73, 0.69, 0.529, 0.16, 8.39)
    for (const z of [-3.02, -0.88, 1.45, 3.88]) box(bark, 0, 3.47, z, 10.65, 0.34, 0.31)
    box(bark, 0, 0.104, 4.415, 10, 0.208, 0.103)
    for (const s of [-1, 1]) box(bark, 4.894 * s, 0.104, 0.72, 0.125, 0.208, 7.61)
  }
  private terrace(b: Build, d: Build) {
    for (const s of [-1, 1]) {
      for (const z of [-3.17, -5.1, -6.9]) {
        b.box(honey, s * 4.946, -0.14, z, 0.212, 2.5, 0.212)
        b.box(white, s * 4.946, 1.136, z, 0.28, 0.089, 0.28)
      }
      for (const y of [0.23, 0.91]) {
        b.box(honey, s * 4.95, y, -5, 0.16, 0.13, 4.03)
        b.box(honey, s * 3.65, y, -6.9, 2.68, 0.13, 0.16)
      }
      this.collision(4.95 * s, 0.5, -5, 0.19, 1, 4.1)
      this.collision(3.65 * s, 0.5, -6.9, 2.7, 1, 0.18)
      b.box(honey, s * 2.35, 0.543, -6.9, 0.196, 1.086, 0.196)
      b.box(white, 2.35 * s, 1.13, -6.9, 0.26, 0.092, 0.26)
      for (let j = 1; j < 10; j++) b.box(white, s * (2.35 + j * 0.26), 0.56, -6.9, 0.079, 0.62, 0.086)
      for (let j = 0; j < 15; j++) b.box(white, s * 4.95, 0.565, -3.4 - j * 0.235, 0.071, 0.62, 0.078)
      this.flowers(d, 3.56 * s, -6.69)
    }
    this.collision(0, 0.27, -7.12, 4.63, 0.54, 0.11)
    // Finnish flag: 18:11 fly, 5:3:10 vertical division.
    d.put('pole', white, 4.91, 2.61, -6.91, 0.068, 5.22, 0.068)
    d.put('orb', 0xffc333, 4.91, 5.25, -6.91, 0.14, 0.14, 0.14)
    d.box(white, 4.01, 4.47, -6.91, 1.8, 1.1, 0.034)
    d.box(blue, 4.26, 4.47, -6.91, 0.3, 1.1, 0.046)
    d.box(blue, 4.01, 4.47, -6.91, 1.8, 0.3, 0.049)
  }
  private flowers(d: Build, x: number, z: number) {
    d.box(0x9d3e2e, x, 0.799, z, 1.63, 0.306, 0.351)
    d.box(white, x, 0.913, z, 1.66, 0.063, 0.364)
    const r = rand(42)
    for (let j = 0; j < 27; j++) {
      const X = x + (r() - 0.5) * 1.62,
        Z = z + r() * 0.3 - 0.16,
        Y = 1.02 + r() * 0.17
      d.put('pebble', pick(r, [0x548532, 0x37804c, 0x8db735]), X, 1.006, Z, 0.22, 0.295, 0.185, 0.3, r(), 0.45)
      d.put('puff', pick(r, [0xffd856, 0xfa4939, 0xff784d, 0xfffada]), X, Y + 0.057, Z, 0.138, 0.136, 0.14)
    }
  }
  private furnish(b: Build) {
    for (const s of [-1, 1]) {
      const tex = s < 0 ? 0x287a82 : 0x326589
      this.collision(4.27 * s, 0.319, 0.974, 1.27, 0.638, 3.29)
      this.collision(4.73 * s, 0.582, 0.974, 0.34, 1.164, 3.29)
      b.box(bark, 4.28 * s, 0.218, 0.98, 1.19, 0.24, 3.16)
      b.put('round', tex, 4.75 * s, 0.68, 0.98, 0.324, 1.01, 3.19)
      for (let j = 0; j < 3; j++) {
        const z = j * 0.963 + 0.029
        b.put('round', tex, 4.146 * s, 0.473, z, 1.031, 0.297, 0.961)
        b.put('round', tex, 4.51 * s, 0.91, z, 0.37, 0.721, 0.94, 0.06, 0, -s * 0.16)
      }
      for (const a of [-1, 1]) {
        const z = 0.98 + a * 1.534
        b.put('round', tex, 4.263 * s, 0.508, z, 1.245, 0.718, 0.283)
        this.collision(4.263 * s, 0.435, z, 1.25, 0.87, 0.28)
        b.put(
          'round',
          a === s ? 0xf9af32 : 0xf46d4a,
          4.157 * s,
          0.914,
          z - a * 0.452,
          0.293,
          0.63,
          0.632,
          a * 0.29,
          0,
          -s * 0.28,
        )
        for (const x of [3.84, 4.69]) b.box(bark, s * x, 0.11, z, 0.13, 0.22, 0.13)
      }
    }
    // A timber shelf with books and enamel coffee cups at the back.
    for (const y of [1.39, 2.01, 2.61]) b.box(bark, 2.87, y, 4.262, 2.94, 0.09, 0.38)
    const r = rand(41)
    for (let j = 0; j < 11; j++) {
      const h = 0.29 + r() * 0.19,
        x = 1.61 + j * 0.133
      b.box(pick(r, [0x2d6872, 0xdf482f, white, 0xe49336]), x, 1.44 + h / 2, 4.25, 0.127, h, 0.275)
      b.box(white, x, 1.5, 4.102, 0.122, 0.021, 0.029)
    }
    for (let j = 0; j < 4; j++) {
      const x = 3.05 + j * 0.35
      b.put('pole', white, x, 2.18, 4.225, 0.211, 0.242, 0.211)
      b.put('pole', blue, x, 2.302, 4.225, 0.219, 0.021, 0.219)
      b.put('ring', white, x + 0.108, 2.181, 4.225, 0.158, 0.18, 0.196)
    }
    // Painted door, frame, lintel and brass handle.
    b.box(white, -0.17, 1.25, 4.401, 1.68, 2.5, 0.169)
    for (let i = 0; i < 9; i++) b.box(0x357d7c, -0.81 + 0.16 * i, 1.174, 4.29, 0.157, 2.348, 0.064)
    for (const y of [0.27, 2.11]) b.box(0x246769, -0.17, y, 4.24, 1.44, 0.165, 0.074)
    b.box(0xffc443, 0.318, 1.068, 4.187, 0.253, 0.051, 0.056)
    for (const y of [1.67, 2.23]) b.box(bark, -2.86, y, 4.27, 2.17, 0.142, 0.19)
    for (let i = 0; i < 5; i++) {
      const x = -3.63 + i * 0.386
      b.put('pole', honey, x, 1.65, 4.11, 0.081, 0.271, 0.081, Math.PI * 0.5)
      b.put('orb', white, x, 1.65, 3.97, 0.11, 0.11, 0.11)
    }
  }
}
