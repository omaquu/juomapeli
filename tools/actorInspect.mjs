import fs from 'node:fs'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
const buf = (n) => fs.readFileSync('public/modellit/' + n).buffer
const { scene, animations } = await new GLTFLoader().parseAsync(buf('animemaleriganimations.glb'), '')
T.TextureLoader.prototype.load = () => new T.Texture()
const girl = new FBXLoader().parse(buf('animeGirlBase.fbx'), '')
const arr = (v) =>
  v
    .toArray()
    .map((i) => +i.toFixed(4))
    .join(',')
for (let r of [scene, girl]) {
  r.updateMatrixWorld(true)
  console.log('bounds', arr(new T.Box3().setFromObject(r, true).min), arr(new T.Box3().setFromObject(r, true).max))
  r.traverse((n) => {
    if (!/ring|thumb|index|middle|pinky/i.test(n.name))
      console.log(
        n.type,
        n.name,
        n.parent?.name,
        arr(n.getWorldPosition(new T.Vector3())),
        arr(n.getWorldQuaternion(new T.Quaternion())),
        arr(n.getWorldScale(new T.Vector3())),
        n.geometry?.attributes.position.count || '',
      )
  })
}
for (const r of [scene, girl]) {
  const m = r.getObjectByProperty('isSkinnedMesh', true),
    s = r === scene ? 1.84 : 0.0113
  const bins = {}
  for (let i = 0; i < m.geometry.attributes.position.count; i++) {
    let v = m.localToWorld(m.getVertexPosition(i, new T.Vector3())).multiplyScalar(s)
    if (r === scene) v.z += 0.092
    const row = Math.floor(v.y * 40),
      key = m.skeleton.bones[m.geometry.attributes.skinIndex.getX(i)].name
    if (!bins[row]) bins[row] = []
    bins[row].push([Math.abs(v.x), v.z, key])
  }
  for (let [k, l] of Object.entries(bins)) {
    const mid = l.filter(([x]) => x < 0.17)
    if (!mid.length) continue
    const z = mid.map((v) => v[1]),
      x = mid.map((v) => v[0])
    console.log(
      k / 40,
      arr(new T.Vector3(Math.max(...x), Math.min(...z), Math.max(...z))),
      l.length,
      [...new Set(l.map((v) => v[2]))].slice(0, 5).join(','),
    )
  }
}
const mixer = new T.AnimationMixer(scene)
for (let a of animations.filter((a) =>
  /^(idle_loop|sprint|walk_loop|jog_fwd|jump_loop|crouch_fwd|sitting_idle)/.test(a.name),
)) {
  console.log(
    a.name,
    a.duration,
    a.tracks.length,
    a.tracks.slice(0, 4).map((t) => t.name),
  )
  const action = mixer.clipAction(a).play()
  for (let t of [0, 0.25, 0.5, 0.75, 0.99]) {
    mixer.setTime(a.duration * t)
    scene.updateMatrixWorld(true)
    let line = []
    scene.traverse((n) => {
      if (/hips|pelvis|head|foot/i.test(n.name)) line.push(n.name + ':' + arr(n.getWorldPosition(new T.Vector3())))
    })
    console.log(t, line.join(' '))
  }
  action.stop()
}
