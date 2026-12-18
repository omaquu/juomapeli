import * as T from 'three'
import type { Look, Pose } from '../core/Types'
import { cel } from '../core/AnimeShader'
import { skull } from './portrait/Pack'
import { joinNeck, skinLight } from './portrait/Neck'
import { paint, type Expression } from './portrait/Illustration'
import { sculpt, stretch } from './portrait/Sculpt'
import { pigment } from './portrait/Pigment'
import { bindFringe } from './portrait/Fringe'
export { skin, makeupNames } from './portrait/Illustration'

function reaction(p: Pose, sad: boolean): Expression {
  if (p.emotion && p.emotion !== 'auto') return p.emotion
  if (p.out) return 'cry'
  if (p.finished) return 'smile'
  if (p.down) return 'panic'
  if (sad || p.getup > 0) return 'sad'
  if (p.mud || p.crawl) return 'grit'
  if (p.boost > 0 || p.speed > 7.5) return 'blush'
  return 'calm'
}

export function face(head: T.Group, l: Look) {
  const female = l.body === 'female',
    g = skull(female)
  // Match the untouched rest mesh before shaping; the actor's unit conversion
  // already lives on this socket. Hair, hats and mouth inherit its scale once.
  const join = joinNeck(head, g),
    baseScale = head.scale.clone()
  const scale = 1 + 0.1 * (l.headSize ?? 0)
  sculpt(g, l, scale, join?.rim)
  head.scale.multiplyScalar(scale)
  const { art, relief, map, normalMap, roughnessMap, upload } = pigment()
  const mat = cel(0xffffff, { map, normalMap, roughnessMap, roughness: 1, vertexColors: true })
  mat.addEventListener('dispose', () => {
    normalMap.dispose()
    roughnessMap.dispose()
  })
  skinLight(mat)
  const mesh = new T.Mesh(g, mat)
  mesh.name = 'Kasvot'
  mesh.userData.lipOffset = stretch(-83, l.faceLength) / 1000
  mesh.userData.source = female ? 'animeGirlBase.fbx' : 'animemaleriganimations.glb'
  mesh.castShadow = true
  head.add(mesh)
  let prev = '',
    broken = 0,
    sadUntil = -1
  let reliefKey = ''
  let fringe: Path2D | undefined
  const update = (pose: Pose, t: number) => {
    // The first pose runs after the cut has been fitted but before springs.
    if (female && fringe === undefined) fringe = bindFringe(head)
    join?.update()
    if (pose.broken > broken) sadUntil = t + 1.6
    if (pose.broken < broken) sadUntil = -1
    broken = pose.broken
    const state = reaction(pose, t < sadUntil)
    const blink = t % 4.1 > 3.97 && state !== 'grit' && state !== 'panic'
    const key = blink ? state + '-blink' : state
    if (key !== prev) {
      paint(art, l, state, blink, false, fringe)
      const surface = `${key}:${l.eye}:${l.makeup}:${l.eyeDepth}`
      if (surface !== reliefKey) {
        paint(relief, l, state, blink, true)
        upload()
        reliefKey = surface
      } else map.needsUpdate = true
      mesh.userData.expression = prev = key
    }
  }
  function refresh(next: Look) {
    const changed = (k: keyof Look) => next[k] !== l[k]
    if (features.some(changed)) {
      // Always start at bind pose. Keep live buffer identities for ink, neck pins and the GPU.
      const fresh = skull(female),
        size = 1 + 0.1 * (next.headSize ?? 0)
      sculpt(fresh, next, size, join?.rim)
      for (const field of ['position', 'normal', 'color', 'uv']) {
        const dst = g.attributes[field]
        dst.array.set(fresh.attributes[field].array)
        dst.needsUpdate = true
      }
      g.computeBoundingSphere()
      head.scale.copy(baseScale).multiplyScalar(size)
      mesh.userData.lipOffset = stretch(-83, next.faceLength) / 1000
    }
    if (female && (changed('faceWidth') || changed('faceLength'))) {
      fringe = undefined
      reliefKey = prev = ''
    }
    if (cosmetics.some(changed)) prev = ''
    l = next
  }
  return Object.assign(update, { refresh })
}
const features: (keyof Look)[] = ['headSize', 'faceWidth', 'jaw', 'cheeks', 'faceLength', 'chinSharpness']
const cosmetics: (keyof Look)[] = ['eye', 'eyeColor', 'makeup', 'makeupColor', 'lipColor', 'eyeDepth']
export const portraitKeys = new Set([...features, ...cosmetics])
