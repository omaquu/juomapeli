import * as T from 'three'
import type { Look } from '../../core/Types'

// Medial axes sampled from horizontal sections in the two different pattern
// spaces (mm). Interpolate the *vector*, never the angle across its wrap.
const glb = [
  [80, 190, -32],
  [160, 177, -56],
  [240, 165, -46],
  [340, 156, -34],
  [410, 148, -21],
  [480, 136, 12],
  [530, 128, 34],
  [610, 124, 36],
  [740, 118, 40],
]
const fbx = [
  [80, 51, -19],
  [120, 50, -33],
  [240, 55, -44],
  [360, 61, -49],
  [420, 62, -48],
  [520, 62, -23],
  [580, 63, -7],
  [660, 70, -4],
  [740, 82, -2],
]

const knit = `
varying vec3 vHose;
uniform vec3 yarn, piping;
uniform float hoseCut, knee;
// Keep the energy of unresolved intersections instead of flashing at distance.
float strand(float t, float w){
  float phase=abs(fract(t+.5)-.5);
  float a=min(w,.48);
  return mix(1.-smoothstep(.067-a,.067+a,phase),.134,smoothstep(.15,.43,w));
}
vec3 stocking(vec3 original){
  float h=vHose.y, angle=atan(vHose.x,vHose.z)/6.2831853;
  float around=abs(angle), dx=max(.00001,length(fwidth(vHose.xz))/max(.05,length(vHose.xz)*6.2831853));
  float dh=max(.00001,fwidth(h));
  if(h>.75) return original;
  bool garter=hoseCut==4.||hoseCut==5.;
  bool net=hoseCut==2.||hoseCut==5.;
  bool shortSock=hoseCut==3.||hoseCut==7.||hoseCut==8.;
  vec3 dark=vec3(.008,.005,.017), silver=vec3(.71,.75,.84);
  float edge=garter?.624:(shortSock?knee:.75);
  float d=edge-h;
  vec3 cloth=yarn;
  if(net){
    float count=13., w=.5*(count*dx+dh*29.);
    float a=strand(angle*count+h*29.,w),b=strand(angle*count-h*29.,w);
    if (a+b-a*b<.29 && d>.046) discard;
    cloth=mix(original*.96,yarn,a+b-a*b);
  }else if(hoseCut==6.){
    cloth=mix(original,yarn,.78);
    if(around>.494)cloth=yarn;
  }else{
    float rib=cos(around*6.2831853*60.)*(1.-smoothstep(.002,.008,dx));
    cloth*=1.+.085*rib;
    if(hoseCut==7.)cloth=mix(cloth,piping,step(.5,fract(d*16.)));
    if(hoseCut==3. && (abs(d-.017)<.006||abs(d-.036)<.004))cloth=piping;
  }
  if(shortSock){
    if(d<0.)return original;
    if(d<.007||abs(d-.051)<.0017)cloth=mix(yarn,dark,.58);
    if(d<.004)cloth*=1.34;
  }
  if(garter){
    float scallop=.5+.5*cos(angle*6.2831853*18.);
    if(d>.039&&d<.046+.007*scallop)cloth=mix(original,yarn,.69+.26*scallop);
    if(d>=0.&&d<=.039){
      cloth=mix(yarn,dark,.38);
      if(abs(d-.007)<.0015||abs(d-.033)<.0015)cloth=mix(yarn,silver,.24);
      if(abs(d-.020)+.023*abs(fract(angle*18.+.5)-.5)<.007)cloth=piping;
    }
    if(d<0. && min(abs(around-.088),abs(around-.412))>.022)discard;
    // Mirrored pairs of straps with buckles at the hem.
    float u=min(abs(around-.088),abs(around-.412));
    if(d<.024&&u<.022)cloth=u<.016?yarn:dark;
    vec2 rect=abs(vec2(u,d-.002));
    if(rect.x<.031&&rect.y<.012&&(rect.x>.022||rect.y>.008||rect.y<.0017))cloth=silver;
    if(length(vec2(u*.38,d-.016))<.0035)cloth=silver;
  }
  return cloth;
}
`

// Knit, trim and openings belong only to the independently cut stocking.
export function hosiery(skin: T.SkinnedMesh, look: Look, cut: number) {
  const sock = skin.children.find((o) => o.userData.kitPart === 'socks') as T.SkinnedMesh | undefined
  if(cut===10)return // articulated boot shafts use their own sewn material
  if (!cut) {
    if (sock && sock.material instanceof T.MeshStandardMaterial) {
      const mat = sock.material,
        base = mat.onBeforeCompile,
        key = mat.customProgramCacheKey()
      mat.customProgramCacheKey = () => key + '-cuff'
      mat.onBeforeCompile = (shader, renderer) => {
        base.call(mat, shader, renderer)
        shader.uniforms.cuffDye = { value: new T.Color(look.legColor!) }
        shader.fragmentShader =
          'uniform vec3 cuffDye;\n' +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            `#include <color_fragment>
        if (abs(restKit.y-.2)>.008 && abs(restKit.y-.17)>.005) diffuseColor.rgb*=cuffDye;`,
          )
      }
      mat.needsUpdate = true
    }
    return
  }
  if (!sock) return
  sock.visible = cut !== 9
  const mat = sock.material,
    data = sock.geometry.attributes.tailoring
  if (cut === 9 || !data || !(mat instanceof T.MeshStandardMaterial)) return
  const female = look.body === 'female',
    rows = female ? fbx : glb
  const coord = new T.BufferAttribute(new Float32Array(data.count * 3), 3)
  for (let i = 0; i < data.count; i++) {
    const y = data.getY(i) * 1000
    if (y > 800) {
      coord.setXYZ(i, 0, 1, 1)
      continue
    }
    let j = 1
    while (j < rows.length - 1 && y > rows[j][0]) j++
    const a = rows[j - 1],
      b = rows[j],
      t = T.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1)
    const mid = (k: number) => T.MathUtils.lerp(a[k], b[k], t) * 0.001
    coord.setXYZ(i, Math.abs(data.getX(i)) - mid(1), y * 0.001, data.getZ(i) - mid(2))
  }
  sock.geometry.setAttribute('stockingCoord', coord)
  const compile = mat.onBeforeCompile,
    key = mat.customProgramCacheKey()
  mat.customProgramCacheKey = () => key + '-hosiery-v1'
  mat.onBeforeCompile = (shader, renderer) => {
    compile.call(mat, shader, renderer)
    Object.assign(shader.uniforms, {
      hoseCut: { value: cut },
      knee: { value: female ? 0.504 : 0.448 },
      yarn: { value: new T.Color(look.legColor ?? '#282136') },
      piping: { value: new T.Color(look.accentBottom ?? look.accent ?? '#e9d8c8') },
    })
    shader.vertexShader =
      'attribute vec3 stockingCoord; varying vec3 vHose;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHose=stockingCoord;')
    shader.fragmentShader =
      knit +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb=stocking(diffuseColor.rgb);',
      )
  }
  mat.needsUpdate = true
}