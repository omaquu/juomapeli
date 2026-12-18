import * as T from 'three'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const bytes = (name) => new Uint8Array(readFileSync('public/modellit/' + name)).buffer
const manager = new T.LoadingManager().addHandler(
  /^\./,
  Object.assign(new T.TextureLoader(), { load: () => new T.Texture() }),
)
const female = new FBXLoader(manager).parse(bytes('animeGirlBase.fbx'), '')
const male = (await new GLTFLoader().parseAsync(bytes('animemaleriganimations.glb'), '')).scene
mkdirSync('qa', { recursive: true })
for (const scene of [female, male]) {
  const f = scene === female,
    model = new T.Group()
  model.add(scene)
  model.scale.setScalar(f ? 0.0113 : 1.84)
  model.position.z = f ? 0 : 0.092
  model.updateMatrixWorld(true)
  const origin = scene
    .getObjectByName(f ? 'face' : 'Head')
    .getWorldPosition(new T.Vector3())
    .add(new T.Vector3(0, f ? 0.106 : 0.096, f ? 0.018 : 0.021))
  console.log('socket', origin.toArray())
  scene.traverse((m) => {
    if (!m.isMesh) return
    const g = m.geometry,
      p = g.attributes.position
    console.log(
      m.name,
      p.count,
      g.index?.count,
      [].concat(m.material).map((m) => m.name),
      g.groups.slice(0, 20),
    )
    const pos = [],
      index = [],
      map = new Map(),
      vertices = []
    for (let i = 0; i < p.count; i++)
      vertices.push(m.getVertexPosition(i, new T.Vector3()).applyMatrix4(m.matrixWorld))
    for (let i = 0; i < (g.index?.count ?? p.count); i += 3) {
      const tri = [i, i + 1, i + 2].map((j) => g.index?.getX(j) ?? j)
      if (tri.reduce((s, j) => s + vertices[j].y, 0) < 3 * (f ? 1.47 : 1.5)) continue
      for (const j of tri) {
        const v = vertices[j].clone().sub(origin).multiplyScalar(1000).toArray()
        const key = v.map((a) => a.toFixed(3)).join(',')
        if (!map.has(key)) {
          map.set(key, pos.length)
          pos.push(v)
        }
        index.push(map.get(key))
      }
    }
    console.log(pos.length, index.length / 3)
    writeFileSync(`qa/portrait-${f ? 'f' : 'm'}.json`, JSON.stringify({ pos, index }))
  })
}
