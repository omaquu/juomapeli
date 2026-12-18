import * as T from 'three'
import type { Pose } from '../core/Types'
import { surfaceFunctions, surfaceResponse, surfaceGlints } from './ExposureShader'
import { skinFunctions, skinBase, skinMoisture, skinGlints } from './ExposureSkin'

type Update = (p: Pose, dt: number) => void
const installed = new WeakMap<T.Group, Update>()

// One inventory per athlete. No per-frame traversal or additional draw calls.
// Freeze the authored rest frame in metres before the first animation update:
// the two rigs, their skinned cloth and their socket props use different scales.
export function exposure(model: T.Group): Update {
  const known = installed.get(model)
  if (known) return known
  const coat = new T.Vector4(0, 0, 0, 0) // liquid, snow, boot splashes, crawl stains
  const clock = { value: 0 }
  const sweat = { value: 0 }
  const seen = new Set<T.Material>()
  model.updateWorldMatrix(true, true)
  const local = model.parent ? model.parent.matrixWorld.clone().invert() : new T.Matrix4()
  model.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    const face = o.name === 'Kasvot'
    const skin = face || o.userData.kitPart === 'skin'
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!(m instanceof T.MeshStandardMaterial) || seen.has(m)) continue
      seen.add(m)
      const frame = new T.Matrix4().multiplyMatrices(local, o.matrixWorld)
      const compile = m.onBeforeCompile, key = m.customProgramCacheKey()
      m.customProgramCacheKey = () => key + (face ? ':portrait-2' : skin ? ':skin-2' : ':exposure-1')
      m.onBeforeCompile = (shader, renderer) => {
        compile.call(m, shader, renderer)
        Object.assign(shader.uniforms, {
          uCoat: { value: coat }, uFlow: clock, uRestFrame: { value: frame },
          uSkin: { value: +skin }, uFace: { value: +face },
        })
        shader.vertexShader = 'uniform mat4 uRestFrame; varying vec3 vRestPoint; varying float vRestSlope;\n' +
          shader.vertexShader.replace('#include <project_vertex>',
            `vRestPoint=(uRestFrame*vec4(position,1.)).xyz;
             vRestSlope=normalize(mat3(uRestFrame)*normal).y;
             #include <project_vertex>`)
        if (skin) shader.uniforms.uSweat = sweat
        const response = skin ? skinBase(face) + surfaceResponse + skinMoisture : surfaceResponse
        const glints = skin ? skinGlints + surfaceGlints : surfaceGlints
        shader.fragmentShader = surfaceFunctions + (skin ? skinFunctions : '') + shader.fragmentShader
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + response)
          .replace('#include <opaque_fragment>', glints + '\n#include <opaque_fragment>')
      }
      m.needsUpdate = true
    }
  })
  // Preview material states without overwriting the athlete's accumulated weather.
  const saved = new T.Vector4()
  let previewing = false, previousSweat = 0, previousClock = 0
  const update: Update = (p, dt) => {
    const mode = p.surfacePreview
    if (mode) {
      if (!previewing) {
        saved.copy(coat); previousSweat = sweat.value; previousClock = clock.value
        previewing = true
      }
      coat.set(mode === 'soaked' ? 1 : mode === 'rain' ? .68 : 0,
        mode === 'snow' ? .85 : 0, mode === 'mud' ? 1 : 0, mode === 'mud' ? 1 : 0)
      sweat.value = mode === 'sweat' ? 1 : 0
      clock.value = coat.x ? clock.value + dt : 0
      return
    }
    if (previewing) {
      coat.copy(saved); sweat.value = previousSweat; clock.value = previousClock
      previewing = false
    }
    if (!(dt > 0)) return
    const storm = p.weather === 'storm', rain = storm || p.weather === 'rain'
    const snow = p.weather === 'snow' && !p.soaked
    const rinse = p.soaked ? 1.65 : storm ? .13 : rain ? .064 : .015
    const dry = p.weather === 'wind' ? .16 : .084
    // Exertion leaves a thin film on skin only. Let it build over several
    // strides and evaporate more slowly than surface water after the finish.
    const effort = p.down || p.out || p.finished || p.soaked ? 0 : T.MathUtils.smoothstep(p.speed || 0, 1.65, 6.7)
    const rate = effort > sweat.value ? .26 : dry * 1.8
    sweat.value = T.MathUtils.damp(sweat.value, effort, rate, dt)
    if (!effort && sweat.value < .001) sweat.value = 0
    const melt = Math.min(coat.y, dt * (p.soaked ? 3 : rain ? .53 : .105))
    if (snow) coat.y = Math.min(1, coat.y + dt * .095)
    else coat.y -= melt
    coat.x = p.soaked ? 1 : rain ? Math.min(1, coat.x + dt * (storm ? .88 : .43))
      : T.MathUtils.clamp(coat.x + (snow ? 0 : melt) - dry * dt, 0, 1)
    const mud = !p.air && p.mud && !p.soaked
    const contact = !p.air && (p.crawl || (p.down && mud))
    coat.z = Math.max(0, Math.min(1, coat.z + dt * (mud ? 2.4 : -rinse)))
    coat.w = contact && !p.soaked ? Math.max(coat.w, Math.min(mud ? 1 : .58, coat.w + dt * (mud ? 2.9 : 1.2)))
      : Math.max(0, coat.w - dt * rinse)
    if (coat.x > 0) clock.value += dt
    else clock.value = 0
  }
  installed.set(model, update)
  return update
}
