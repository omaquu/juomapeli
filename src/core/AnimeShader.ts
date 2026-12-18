// Directional Fresnel adapted from ZaneAtega/Three-js-Anime-Shader (public/CREDITS.txt).
import * as T from 'three'

// One live master for the game, including new outfits and separate event scenes.
// Local material controls still protect painted faces, fabric and distant terrain.
export const animeAmount = { value: 0.78 }
function controls() {
  return {
    strength: { value: 0.97 },
    rim: { value: 0.113 },
    threshold: { value: 0.48 },
    exponent: { value: 0.52 },
  }
}
const installed = new WeakMap<T.MeshStandardMaterial, ReturnType<typeof controls>>()
function replaceOnce(src: string, marker: string, code: string) {
  if (src.split(marker).length !== 2) throw new Error(`AnimeShader: audit three r${T.REVISION} marker ${marker}`)
  return src.replace(marker, code)
}
// Filter just the transitions, not the plateaux. At zero use the stock irradiance.
const bands = replaceOnce(
  T.ShaderChunk.lights_physical_pars_fragment,
  'vec3 irradiance = dotNL * directLight.color;',
  `
    float penumbra = clamp(fwidth(dotNL)*0.55,0.015,0.08);
    float toon = 0.56*smoothstep(0.13-penumbra,0.13+penumbra,dotNL)
               + 0.34*smoothstep(0.56-penumbra,0.56+penumbra,dotNL)
               + 0.18*smoothstep(0.90-penumbra,0.90+penumbra,dotNL);
    vec3 irradiance = mix(dotNL,toon,clamp(uAnimeBands*uAnimeAmount,0.,1.))*directLight.color;`,
)

// Reuse the shadowed key from Three's loop. No second shadow lookup or rim through walls.
const lights = T.ShaderChunk.lights_fragment_begin
const dir = lights.indexOf('DirectionalLight directionalLight;')
const direct = lights.indexOf('RE_Direct( directLight,', dir)
if (dir < 0 || direct < 0) throw new Error(`AnimeShader: audit three r${T.REVISION} directional lights`)
const accumulation =
  `vec3 animeKey = vec3(0.0);\n` +
  lights.slice(0, direct) +
  `
    #if UNROLLED_LOOP_INDEX == 0
      animeKey = directLight.color;
    #endif
    ` +
  lights.slice(direct)

const bounce = `
#include <aomap_fragment>
#if NUM_DIR_LIGHTS > 0
{
  // Lavender bounce on the unlit plane; leave specular, texture and emission intact.
  float lit = dot(normal,directionalLights[0].direction);
  float fade = clamp(fwidth(lit)*.55,.02,.08);
  float shade = 1.-smoothstep(-.16-fade,-.16+fade,lit);
  float weight = uAnimeBands*uAnimeAmount*min(1.,dot(directionalLights[0].color,vec3(.5)));
  float accent = smoothstep(.015,.048,uAnimeRim)*uAnimeAmount*uAnimeAmount;
  vec3 cool = mix(vec3(.64,.55,.88),vec3(.46,.35,.76),accent);
  reflectedLight.indirectDiffuse *= mix(vec3(1.),cool,shade*weight);
  // Hold a broad highlight plane even in open shade, without colouring the horizon.
  float sunward = smoothstep(.34-fade,.34+fade,lit);
  reflectedLight.indirectDiffuse *= 1.+.38*accent*weight*sunward;
}
#endif`
const fresnel = `
#if NUM_DIR_LIGHTS > 0
{
  float facing = 1.-saturate(dot(normal,normalize(vViewPosition)));
  float NdotL = max(dot(normal,directionalLights[0].direction),0.0);
  float intensity = facing * pow(NdotL, max(uAnimeExponent,0.001));
  float aa = clamp(fwidth(intensity)*.55,.012,.08);
  float rim = smoothstep(uAnimeThreshold-aa,uAnimeThreshold+aa,intensity);
  outgoingLight += uAnimeAmount*uAnimeRim*(1.9*rim+.12*facing*facing*NdotL)*animeKey;
}
#endif
#include <opaque_fragment>`

export function applyAnime(m: T.MeshStandardMaterial) {
  const known = installed.get(m)
  if (known) return known
  if (!m.isMeshStandardMaterial) throw new TypeError('Expected MeshStandardMaterial')
  if (m.onBeforeCompile !== T.Material.prototype.onBeforeCompile) {
    throw new Error('Already patched: integrate the existing shader hook explicitly')
  }
  const u = controls()
  m.customProgramCacheKey = () => 'anime-standard-ramp-v2'
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uAnimeBands: u.strength,
      uAnimeRim: u.rim,
      uAnimeAmount: animeAmount,
      uAnimeThreshold: u.threshold,
      uAnimeExponent: u.exponent,
    })
    let source = replaceOnce(shader.fragmentShader, '#include <lights_physical_pars_fragment>', bands)
    source = replaceOnce(source, '#include <lights_fragment_begin>', accumulation)
    source = replaceOnce(source, '#include <aomap_fragment>', bounce)
    shader.fragmentShader =
      'uniform float uAnimeAmount,uAnimeBands,uAnimeRim,uAnimeThreshold,uAnimeExponent;\n' +
      replaceOnce(source, '#include <opaque_fragment>', fresnel)
  }
  installed.set(m, u)
  m.needsUpdate = true
  return u
}
export function cel(color: T.ColorRepresentation, options: T.MeshStandardMaterialParameters = {}) {
  const m = new T.MeshStandardMaterial({ roughness: 0.79, color, ...options })
  applyAnime(m)
  return m
}
