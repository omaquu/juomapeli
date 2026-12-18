import * as T from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

interface Packed {
  n: number
  count: number
  vertices: Uint8Array
  indices: Uint8Array
}
const groups = new Map<number, Packed>()
const heads: T.BufferGeometry[] = []
let loading: Promise<void> | undefined
async function get(name: string) {
  const r = await fetch(import.meta.env.BASE_URL + 'hair/' + name + '.bin')
  if (!r.ok) throw Error(`${name}: ${r.status}`)
  return r.arrayBuffer()
}
async function load() {
  const [hair, skull] = await Promise.all([get('samor'), get('heads'), MeshoptDecoder.ready])
  const d = new DataView(hair)
  for (let k = 0; k < hair.byteLength;) {
    const [id, n, count, vb, ib] = [0, 4, 8, 12, 16].map((i) => d.getUint32(k + i, true))
    k += 20
    groups.set(id, { n, count, vertices: new Uint8Array(hair, k, vb), indices: new Uint8Array(hair, k + vb, ib) })
    k += vb + ib
  }
  if (groups.size !== 105) throw Error('Vajaa hiuspaketti')
  const header = new DataView(skull)
  for (let k = 0; k < skull.byteLength;) {
    const n = header.getUint32(k, true),
      count = header.getUint32(k + 4, true)
    k += 8
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(skull, k, n * 3), 3))
    k += n * 12
    g.setIndex(new T.BufferAttribute(new Uint16Array(skull, k, count), 1))
    k += count * 2 + (count % 2) * 2
    g.computeVertexNormals()
    heads.push(g)
  }
}
export function preloadHair(): Promise<void> {
  return (loading ??= load().catch((e) => {
    loading = undefined
    heads.length = 0
    groups.clear()
    throw e
  }))
}
export function skull(female: boolean) {
  return heads[female ? 0 : 1].clone()
}
export function cut(id: number) {
  const { n, count, vertices, indices } = groups.get(id)!
  const p = new Int16Array(n * 4),
    index = new Uint16Array(count)
  MeshoptDecoder.decodeVertexBuffer(new Uint8Array(p.buffer), n, 8, vertices)
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), count, 2, indices)
  const out = new T.BufferGeometry()
  out.setIndex(new T.BufferAttribute(index, 1))
  out.setAttribute(
    'position',
    new T.BufferAttribute(
      Float32Array.from({ length: 3 * n }, (_, i) => p[i + Math.floor(i / 3)] / 512),
      3,
    ),
  )
  return out
}
