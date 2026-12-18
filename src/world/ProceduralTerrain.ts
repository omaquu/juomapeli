import * as T from 'three'
import { cel } from '../core/ShaderLibrary'
import type { Course } from '../core/Types'
import { Build, rand, pick, wood } from './landscape/Build'
import { Ground } from './landscape/Ground'
import { forest } from './landscape/Forest'
import { lake, sky, tickWater, water } from './landscape/Lake'
export { water, tickWater } from './landscape/Lake'

export class ProceduralTerrain {
  root = new T.Group()
  private boat = new T.Group()
  constructor(course?: Course,range?:[number,number]) {
    const land = new Ground(course,range)
    this.root.name = course ? 'Kisametsä' : 'Rantamaisema'
    if(!range)this.root.add(sky())
    this.root.add(land.mesh())
    if(course&&land.view==='lake'){
      const start=(range?.[0]??0)-18,end=(range?.[1]??course.finish)+14
      const shore=land.season==='winter'
        ? new T.Mesh(new T.PlaneGeometry(63,end-start,1,Math.ceil(end-start)).rotateX(-Math.PI/2),cel('#99cfe6',{roughness:.36}))
        : water(63,end-start,Math.ceil(end-start))
      shore.name='Järvenselkä'
      shore.position.set(37,-.65,-(start+end)/2)
      const p=shore.geometry.attributes.position
      for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+land.center(shore.position.z+p.getZ(i)))
      this.root.add(shore)
    }
    forest(land, this.root)
    if (!course) {
      this.root.add(lake(), this.boat)
      this.ranta(land)
      this.update(0)
    }
  }
  update(t: number) {
    tickWater(t)
    this.boat.position.set(3.55, -0.65 + 0.026 * Math.sin(t * 1.41), -11.4)
    this.boat.rotation.set(0.041 * Math.cos(t * 1.55), -0.48 + 0.042 * Math.sin(t * 0.79), 0.022 * Math.sin(t))
  }
  private ranta(land: Ground) {
    const p = new Build(),
      r = rand(48),
      white = 0xfff8de,
      red = 0xc63828
    // Pier with paired pilings and a small swimming ladder.
    for (let i = 0; i < 34; i++)
      p.box(pick(r, [0xc89055, 0xd7ae76, 0xe3b98a]), -1.6, -0.24, -7 - 0.222 * i, i > 24 ? 4.7 : 1.75, 0.13, 0.214)
    for (const x of [-2.26, -0.95]) p.box(0x875338, x, -0.36, -10.8, 0.14, 0.18, 7.6)
    for (const z of [-8, -10.3, -12.25, -14.22])
      for (const side of [-1, 1]) {
        const x = -1.6 + side * (z < -12.4 ? 2.16 : 0.79)
        p.put('pole', 0x895737, x, -0.56, z, 0.161, 1.52, 0.161)
        p.put('pole', white, x, 0.17, z, 0.18, 0.093, 0.18)
      }
    for (const x of [-3.34, -2.83]) {
      p.line(white, [x, -0.75, -14.69], [x, 0.34, -14.69], 0.052)
      p.line(white, [x, 0.34, -14.69], [x, -0.2, -14.34], 0.052)
    }
    for (const y of [-0.31, -0.54]) p.box(white, -3.085, y, -14.7, 0.54, 0.045, 0.12)
    // Red sauna, pale corner boards and projecting gable, on the far bank.
    let z = -47
    while (z > -87 && land.bed(12, z) < 0.42) z--
    const y = land.bed(12, z)
    p.box(red, 12, y + 1, z, 6, 4, 4.7)
    p.box(0x493d3b, 13.4, y + 4.1, z, 0.65, 1.9, 0.65)
    for (const s of [-1, 1]) {
      p.box(white, 12 + s * 2.9, y + 1, z + 2.42, 0.22, 4, 0.2)
      p.box(0x483534, 12 + s * 1.72, y + 3.68, z, 4.05, 0.25, 5.6, 0, 0, -s * 0.43)
      p.box(white, 12 + s * 1.6, y + 1.48, z + 2.38, 1.45, 1.56, 0.12)
      p.box(0x3e7994, 12 + s * 1.6, y + 1.48, z + 2.46, 1.12, 1.24, 0.12)
      p.box(white, 12 + s * 1.6, y + 1.48, z + 2.57, 0.1, 1.34, 0.1)
    }
    p.box(white, 12, y + 1, z + 2.42, 1.38, 2.5, 0.15)
    p.box(0x5b3931, 12, y + 0.96, z + 2.52, 1.12, 2.39, 0.12)
    p.box(0x855536, 12, y - 0.1, z + 3.1, 6.6, 0.25, 1.65)
    for (const s of [-1, 1]) p.box(white, 12 + 2.86 * s, y + 1.38, z + 3.51, 0.19, 3.09, 0.19)
    for (let j = 0; j < 9; j++) p.box(red, 12, y + 3 + j * 0.16, z, 6 - j * 0.66, 0.17, 4.69)
    for (let i = 0; i < 16; i++) p.box(0xb88153, 12, y - 0.11 - i * 0.025, z + 4 + i * 0.29, 1.55, 0.19, 0.28)
    p.finish(this.root, false, wood())
    // Loft the two clinker sides between a common keel and curved gunwales.
    const hull = new Build(),
      beam = (u: number) => 0.76 * (1 - u * u) ** 0.75
    const points: number[] = [],
      colors: number[] = []
    const profile = [
      [0, 0.054],
      [0.68, 0.058],
      [0.84, 0.18],
      [1, 0.294],
      [1.025, 0.353],
      [0.916, 0.353],
      [0.9, 0.298],
      [0.72, 0.088],
      [0, 0.077],
    ]
    const tint = [0x732f26, red, 0xd6442b, white, white, white, 0xa53c28, 0x854227]
    for (let i = 0; i < 36; i++)
      for (let j = 0; j < profile.length - 1; j++) {
        const color = new T.Color(tint[j])
        for (const sign of [-1, 1])
          for (const k of [0, 1, 2, 2, 1, 3]) {
            const u = (i + (k % 2)) / 18 - 1,
              [w, h] = profile[j + (k >> 1)]
            points.push(u * 2.28, h + u * u * 0.189 - 0.25 * (1 - u * u) * Math.max(0, 1 - h * 6), sign * w * beam(u))
            colors.push(color.r, color.g, color.b)
          }
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    g.computeVertexNormals()
    this.boat.add(new T.Mesh(g, cel(0xffffff, { vertexColors: true, side: T.DoubleSide })))
    for (const x of [-1.22, 0, 1.22]) hull.box(0xd8a067, x, 0.192, 0, 0.33, 0.067, beam(x / 2.28) * 1.755)
    hull.box(0x743c26, 0, 0.071, 0, 2.8, 0.048, 0.676)
    for (const sign of [-1, 1]) {
      hull.line(0xe4ac62, [-1.28 * sign, 0.263, sign * 0.275], [1.11 * sign, 0.263, sign * 0.21], 0.058)
      hull.put('round', 0xe4ac62, 1.2 * sign, 0.266, sign * 0.2, 0.497, 0.053, 0.169)
    }
    hull.finish(this.boat, false)
  }
}
