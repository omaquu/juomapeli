import * as T from 'three'
import { applyAnime } from './AnimeShader'
import type { Weather } from '../festival/Contracts'

// Attenuate only the skylight under the roof, not the outside seen through it.
// The deck and floor, like the inside and outside logs, share instanced draws.
const alcove = `
#include <aomap_fragment>
{
  vec3 room = cameraPosition - vViewPosition * mat3(viewMatrix);
  float cover = smoothstep(-3.65,-1.80,room.z)*(1.-smoothstep(3.47,3.83,room.y));
  float jamb = abs(room.x);
  vec3 toWindow = vec3(jamb-5.,room.y-1.92,room.z-.78);
  float spill = 1./(1.+.62*dot(toWindow,toWindow));
  float recess = smoothstep(2.6,4.45,room.z)+smoothstep(4.1,5.,jamb);
  vec3 fill = vec3(.32,.23,.26) * max(.46,1.-.33*recess) + vec3(.45,.55,.72)*spill;
  reflectedLight.indirectDiffuse *= mix(vec3(1.),fill,cover);
  // Soft contact under the athlete even when the real sun is blocked by the roof.
  vec2 foot = (room.xz-hubFoot.xz)*vec2(2.5,3.65);
  float contact = exp(-dot(foot,foot))*(1.-smoothstep(.06,.68,abs(room.y-hubFoot.y)));
  reflectedLight.indirectDiffuse *= 1.-.73*contact;
  reflectedLight.directDiffuse *= 1.-.46*contact;
}`

const skies: Record<Weather, [number, number, number, number, number]> = {
  clear: [2.78, 0xffedd0, 1.65, 0xcfeaf5, 0.008],
  wind: [2.18, 0xfff6e1, 1.65, 0xc2e3ef, 0.012],
  rain: [1.32, 0xe9f3ff, 1.5, 0xa2bfcd, 0.021],
  storm: [0.74, 0xb3d2ff, 1.28, 0x7d99b2, 0.034],
  snow: [1.48, 0xe0f3ff, 1.82, 0xe4eff7, 0.027],
}

export class CabinLight {
  readonly sun = new T.DirectionalLight()
  private sky = new T.HemisphereLight('#d4edff', '#e4bc96')
  private softbox = new T.PointLight('#fff8eb', 0, 4.65)
  private foot = { value: new T.Vector3() }
  constructor(scene: T.Scene, cabin: T.Group) {
    const { sun, sky, softbox } = this
    // Keep the fire's own flicker, but give its bounce an amber midtone.
    cabin.traverse((o) => {
      if (o instanceof T.PointLight) o.color.setHex(0xff9842)
    })
    softbox.position.set(1.55, 2.52, 1.93)
    scene.add(sun, sun.target, sky)
    cabin.add(softbox)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    const seen = new Set<T.Material>()
    cabin.traverse((o) => {
      if (!(o instanceof T.Mesh) || !(o.material instanceof T.MeshStandardMaterial)) return
      const m = o.material
      if (seen.has(m)) return
      seen.add(m)
      applyAnime(m).rim.value = 0.009
      const base = m.onBeforeCompile,
        key = m.customProgramCacheKey()
      m.customProgramCacheKey = () => key + ':cabin-light'
      m.onBeforeCompile = (shader, r) => {
        base.call(m, shader, r)
        shader.uniforms.hubFoot = this.foot
        shader.fragmentShader =
          'uniform vec3 hubFoot;\n' + shader.fragmentShader.replace('#include <aomap_fragment>', alcove)
      }
    })
  }
  update(hub: boolean, editing: boolean, follow: T.Vector3, foot: T.Vector3, weather: Weather, fog: T.FogExp2) {
    const { sun, sky, softbox } = this,
      shadow = sun.shadow,
      cam = shadow.camera
    const [intensity, color, fill, haze, density] = skies[weather] ?? skies.clear
    this.foot.value.copy(foot)
    fog.color.setHex(haze)
    fog.density = density
    sun.color.setHex(hub && weather === 'clear' ? 0xffe1ae : color)
    sun.intensity = hub ? intensity * 1.27 : intensity
    sky.intensity = fill
    softbox.intensity = editing ? 10.2 : 2.45
    if (hub) {
      // Fixed projection keeps the window mullions stationary as the player walks.
      sun.target.position.set(0, 1, -1.8)
      sun.position.set(-23, 11.4, -4.4)
    } else {
      sun.target.position.copy(follow)
      sun.position.set(follow.x - 15, follow.y + 18, follow.z - 21)
    }
    const extent = hub ? 9 : 14
    if (cam.right !== extent) {
      shadow.normalBias = hub ? 0.009 : 0.018
      shadow.bias = hub ? -0.00011 : -0.00023
      // Limit the projection to the cabin so distant crowns don't black out the windows.
      Object.assign(cam, { left: -extent, right: extent, top: extent, bottom: -extent, near: hub ? 17 : 0.2, far: 65 })
      cam.updateProjectionMatrix()
    }
  }
}
