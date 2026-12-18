import * as T from 'three'
import { cel } from '../../core/AnimeShader'

export type Point = [number, number, number]
export type XY = [number, number]

// Model in millimetres. Each independently pickable assembly costs one draw.
export class Facets {
  private positions: number[] = []
  private colors: number[] = []
  private tint = new T.Color()

  tri(a: Point, b: Point, c: Point, color: number, light = 1) {
    this.tint.setHex(color).multiplyScalar(light)
    for (const [x, y, z] of [a, b, c]) {
      this.positions.push(x * 0.001, y * 0.001, z * 0.001)
      this.colors.push(this.tint.r, this.tint.g, this.tint.b)
    }
  }
  quad(a: Point, b: Point, c: Point, d: Point, color: number, light = 1) {
    this.tri(a, b, c, color, light)
    this.tri(a, c, d, color, light)
  }
  stripe(a: Point, b: Point, width: number, color: number) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      k = width / (2 * Math.hypot(dx, dy))
    const offset = ([x, y, z]: Point, s: number): Point => [x - s * dy * k, y + s * dx * k, z]
    this.quad(offset(a, -1), offset(b, -1), offset(b, 1), offset(a, 1), color)
  }
  polygon(shape: XY[], z: number, color: number) {
    const pts = shape.map(([x, y]) => new T.Vector2(x, y))
    const v = (i: number): Point => [...shape[i], z]
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(pts, [])) {
      if (z > 0) this.tri(v(a), v(b), v(c), color)
      else this.tri(v(c), v(b), v(a), color)
    }
  }
  mesh(name: string, roughness: number) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    geo.computeVertexNormals()
    const mesh = new T.Mesh(geo, cel(0xffffff, { vertexColors: true, roughness, side: T.DoubleSide }))
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    mesh.layers.enable(1)
    return mesh
  }
}
