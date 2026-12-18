import * as T from 'three'
import { release } from '../../core/Dispose'
import type { Arena, ActivityGame } from '../Contracts'
import { cabin } from './cabin'
import { group } from './props'
import { arcade } from './arcade'
import { rhythm } from './rhythm'

export function createRoom(arena: Arena): ActivityGame {
  const { camera, scene, activity } = arena,
    root = group(scene)
  const sauna = activity === 'sauna',
    duel = activity === 'duel'
  const old = scene.background,
    oldFog = scene.fog,
    oldFov = camera.fov
  scene.fog = null
  cabin(arena, root)
  const actors: (() => void)[] = []
  const tick = sauna || duel ? rhythm(arena, root, actors) : arcade(arena, root)
  let aspect = -1
  function frame() {
    if (aspect === camera.aspect) return
    aspect = camera.aspect
    const y = sauna ? 1.18 : 1.35
    const depth = sauna ? 3.7 : duel ? 2.54 : 4.03
    const scale = Math.max(1, (sauna ? 1.39 : duel ? 1.45 : 0.91) / aspect)
    camera.fov = duel ? 34 : 42
    camera.position.set(0, y + (sauna ? 0.65 : duel ? 0.18 : 0.16) * scale, depth * scale)
    camera.lookAt(0, y, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  frame()
  return {
    update(dt) {
      frame()
      tick(dt)
    },
    dispose() {
      actors.forEach((f) => f())
      release(root)
      scene.background = old
      scene.fog = oldFog
      camera.fov = oldFov
      camera.updateProjectionMatrix()
    },
  }
}
