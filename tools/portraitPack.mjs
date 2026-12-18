// Offline only: node tools/portraitPack.mjs [path/to/cartoonhairstyles.obj]
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { MeshoptEncoder as encoder, MeshoptSimplifier as simplify } from 'meshoptimizer'
await Promise.all([encoder.ready, simplify.ready])
const file = process.argv[2] ?? homedir() + '/Documents/Cartoon_Hairstyles_Pack/cartoonhairstyles.obj'
const text = readFileSync(file, 'utf8')
const parts = [],
  seen = new Set()
let offset = 1,
  points = [],
  tris = [],
  id
let before = 0,
  after = 0
function finish() {
  if (!id) return
  if (seen.has(id)) throw Error(`Duplicate group ${id}`)
  seen.add(id)
  const p = new Float32Array(points)
  const remap = simplify.generatePositionRemap(p, 3)
  const indices = Uint32Array.from(tris, (i) => remap[i])
  if (tris.some((i) => !(i >= 0 && i < remap.length))) throw Error('non-local index')
  const [trim] = simplify.simplify(indices, p, 3, 3 * 3400, 0.0028)
  const [order, n] = encoder.reorderMesh(trim, true, true)
  const packed = new Int16Array(n * 4)
  // The artist laid out 15 columns on seven rows. Use the fixed head
  // datum, NOT the centre of bounds (off-centre ponies, buns and braids).
  const xs = [],
    ys = []
  for (let i = 0; i < p.length; i += 3) {
    xs.push(p[i])
    ys.push(p[i + 1])
  }
  const centre = (Math.min(...xs) + Math.max(...xs)) / 2,
    top = Math.max(...ys)
  const x = id === 2 ? -50.44 : Math.round((centre - 2.437) / 50) * 50 + 2.437
  const y =
    [29, 100, 169, 236, 297, 357, 426].reduce((a, b) => (Math.abs(a - top) < Math.abs(b - top) ? a : b)) - 12
  for (let j = 0; j < order.length; j++) {
    const k = order[j] * 4
    if (k >= packed.length) continue
    const v = [p[j * 3] - x, p[j * 3 + 1] - y, p[j * 3 + 2] - (id === 2 ? 1 : 1.35)]
    v.forEach((value, i) => {
      if (Math.abs(value) > 63) throw Error('range')
      packed[k + i] = Math.round(value * 512)
    })
  }
  const vb = encoder.encodeVertexBuffer(new Uint8Array(packed.buffer), n, 8)
  const ib = encoder.encodeIndexBuffer(new Uint8Array(trim.buffer), trim.length, 4)
  parts.push(new Uint8Array(new Uint32Array([id, n, trim.length, vb.length, ib.length]).buffer), vb, ib)
  before += indices.length / 3
  after += trim.length / 3
  offset += points.length / 3
  points = []
  tris = []
  id = 0
}
for (const m of text.matchAll(/^(g |v |f )(.+)$/gm)) {
  const [, type, data] = m
  if (type === 'g ') {
    if (data.trim() === 'default') finish()
    else id = Number(data.split('_').at(-1))
  }
  if (type === 'v ') points.push(...data.trim().split(/\s+/).slice(0, 3).map(Number))
  if (type === 'f ') {
    const face = data
      .trim()
      .split(/\s+/)
      .map((k) => parseInt(k) - offset)
    for (let i = 2; i < face.length; i++) tris.push(face[0], face[i - 1], face[i])
  }
}
finish()
if (seen.size !== 105) throw Error(`Found ${seen.size} groups`)
const buf = Buffer.concat(parts)
mkdirSync('public/hair', { recursive: true })
writeFileSync('public/hair/samor.bin', buf)
console.log({ groups: seen.size, before, after, bytes: buf.length })
