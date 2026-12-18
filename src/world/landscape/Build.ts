import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { cel } from '../../core/ShaderLibrary'

export { seeded as rand } from '../../core/MathUtils'
export const pick = (r: () => number, colors: number[]) => colors[Math.floor(r() * colors.length)]
export { clock } from './Surface'
export function paint(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Instance a unit prototype per shape; signed axes never flip the winding.
const shapes = {
  box: () => new T.BoxGeometry(),
  round: () => new RoundedBoxGeometry(1, 1, 1, 1, 0.13),
  pebble: () => new T.IcosahedronGeometry(0.5, 0),
  puff: () => new T.DodecahedronGeometry(0.5, 0),
  orb: () => new T.SphereGeometry(0.5, 12, 8),
  pole: () => new T.CylinderGeometry(0.5, 0.5, 1, 10),
  stem: () => new T.CylinderGeometry(0.26, 0.5, 1, 7),
  cone: () => new T.ConeGeometry(0.5, 1, 7),
  ring: () => new T.TorusGeometry(0.44, 0.06, 6, 24),
}
type Shape = keyof typeof shapes
type Vec = [number, number, number]
const up = new T.Vector3(0, 1, 0)
export class Build {
  private items = new Map<Shape, { m: T.Matrix4; c: number }[]>()
  private pose = new T.Object3D()
  put = (shape: Shape, c: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) => {
    this.pose.rotation.set(rx, ry, rz, 'YXZ')
    this.record(shape, c, x, y, z, w, h, d)
  }
  box = (...args: [number, number, number, number, number, number, number, number?, number?, number?]) =>
    this.put('box', ...args)
  line = (c: number, a: Vec, b: Vec, width: number, shape: Shape = 'pole') => {
    const v = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),
      h = v.length()
    this.pose.quaternion.setFromUnitVectors(up, v.normalize())
    this.record(shape, c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, width, h, width)
  }
  private record(shape: Shape, c: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    const o = this.pose
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.updateMatrix()
    if (!this.items.has(shape)) this.items.set(shape, [])
    this.items.get(shape)!.push({ m: o.matrix.clone(), c })
  }
  finish(root: T.Object3D, cast = true, material: T.Material = cel(0xffffff, { roughness: 0.88 })) {
    const tint = new T.Color()
    for (const [shape, items] of this.items) {
      // Avoid feeding an entire kilometre of trees into both beauty and shadow
      // passes. Keep world coordinates for the wind shader and share prototypes.
      const prototype = shapes[shape]()
      const chunks = new Map<number, typeof items>()
      const chunked = items.some(item => Math.abs(item.m.elements[14])>200)
      for (const item of items) {
        const key = chunked ? Math.round(item.m.elements[14]/56)*56 : 0
        if (!chunks.has(key)) chunks.set(key,[])
        chunks.get(key)!.push(item)
      }
      for (const [center,batch] of chunks) {
        const mesh = new T.InstancedMesh(prototype, material, batch.length)
        batch.forEach(({ m, c }, i) => {
          mesh.setMatrixAt(i, m)
          mesh.setColorAt(i, tint.set(c))
        })
        mesh.name = 'Kerrasto / ' + shape
        mesh.castShadow = cast
        mesh.receiveShadow = true
        if (!chunked) root.add(mesh)
        else {
          const lod = new T.LOD()
          lod.position.z = center
          mesh.position.z = -center
          lod.addLevel(mesh,0).addLevel(new T.Group(),208)
          root.add(lod)
        }
      }
    }
    this.items.clear()
  }
}

// Warp the ring field around elliptical knots and offset each instance along its long axis.
export function wood() {
  const mat = cel(0xffffff, { roughness: 0.76 })
  const base = mat.onBeforeCompile
  mat.onBeforeCompile = (s, r) => {
    base.call(mat, s, r)
    s.vertexShader =
      'varying vec2 vTimber;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vec3 dim = vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 p=position*dim;
      if(dim.z>max(dim.x,dim.y))p=p.zyx;else if(dim.y>dim.x)p=p.yxz;
      vTimber=vec2(p.x,p.y+p.z)+instanceMatrix[3].xz*vec2(1.44,.32)+instanceMatrix[3].y;
    `,
      )
    s.fragmentShader =
      'varying vec2 vTimber;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      vec2 uvWood=vTimber*vec2(1.25,4.7);
      vec2 offset=uvWood+sin(floor(uvWood.y)*67.1)*vec2(1.,0.);
      vec2 cell=floor(offset/vec2(2.4,1.));
      float roll=fract(sin(dot(cell,vec2(31.3,17.1)))*471.74);
      vec2 knotUV=mod(offset,vec2(2.4,1.)) - vec2(.5+1.4*roll,.5);
      float knot=exp(-dot(knotUV,knotUV)*53.)*smoothstep(.42,.54,roll);
      float grain=uvWood.y*32.+sin(uvWood.x*3.+uvWood.y)*.87 + sin(uvWood.x*.96+uvWood.y*8.)*.68+4.*knot;
      float ring=sin(grain)+sin(grain*2.7)*.29+sin(grain*5.2)*.1;
      diffuseColor.rgb*=1.-.39*knot+(.057*ring-.091*smoothstep(.83,1.15,ring))*(1.-smoothstep(.6,2.,fwidth(grain)));
    `,
      )
  }
  mat.customProgramCacheKey = () => 'hirsiseina-v1'
  return mat
}
