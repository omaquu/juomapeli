import * as T from 'three'
import { cel, applyAnime } from '../../core/AnimeShader'
import type { Look } from '../../core/Types'
import { ink, mix } from '../../customization/Trim'
import type { Part } from './Tailoring'

import { swatch, weave } from './Weave'
import { printKit } from './RacePrint'
import { netShirt } from './NetShirt'
import { pulseTop,pulseLower,pulseBoot } from './Pulse'
import { swimStyle } from './SwimStyle'
import { selection, tops, bottoms, patterns, skirtCuts } from './Designs'

const mainPrint = `
    ivory=trimDye;
    bool back=z<(girl>.5?.026:0.);
    float u=(back?.75:.25)+clamp((back?-1.:1.)*restKit.x/.86,-.235,.235);
    cloth=texture2D(map,vec2(u,kitUv.y)).rgb;
    if(arm>.009){
      cloth=cut==2.?dye:mix(dye,navy,.17);
      if(cut!=3. && arm<.046)cloth=mix(navy,cloth,smoothstep(.04,.046,arm));
      if(cut!=3. && (abs(arm-.082)<.008||abs(arm-.058)<.004))cloth=ivory;
      if(cut==1. && z>.012)cloth=mix(cloth,navy,.76);
    }
    float band=y<1.17&&arm<.01?.025:(arm>.01&&warm?.025:.014);
    if(d<band)cloth=navy;
    if(abs(d-band*.65)<.0025)cloth=ivory;
    if(cut==1. && !back && x<.005)cloth=x<.001?ivory:navy;
`
const legPrint = `
    ivory=trimDye;
    cloth=cut==3.?navy:dye;
    float shin=smoothstep(.18,.58,y), thigh=smoothstep(.56,.9,y);
    float mid=girl>.5?mix(-.041,-.005,smoothstep(.38,.57,y)):mix(-.057,.04,shin);
    float outer=girl>.5?.053+.043*thigh:.176-.035*shin-.038*thigh;
    float side=abs(z-mid+.008*cos(y*12.)*shin), width=.011+.008*shin+.009*thigh;
    if(x>outer){
      if(side<width)cloth=navy;
      if(abs(side-width)<.0035 || (cut==2.&&abs(side-width*.47)<.0025))cloth=ivory;
      if(cut==4. && y<.47 && side<width*.7)cloth=mix(dye,ivory,.23);
    }
    if(cut==2. && y>.41 && abs(y-.5-.28*x)<.014)cloth=ivory;
    float band=y>.98?.03:(warm?.026:.014);
    if(d<band)cloth=navy;
    if(abs(d-band*.67)<.0025)cloth=ivory;
    if(cut==0. && y<.78 && abs(d-.024)<.002)cloth=ivory;
`
const socks = `
    cloth=abs(y-.2)<.008||abs(y-.17)<.005?dye:ivory;
    if(y<.088)cloth=navy;
`

const sport = `
    float elastic=cut==9.?.011:(cut==6.?.023:.015);
    if(d<elastic)cloth=trimDye;
    if(abs(d-.005)<.0017)cloth=dye;
    if(cut==10. && abs(d-.021)<.0025)cloth=trimDye;
`
const corset = `
    if(cut==8.) {
      if(arm>.11){
        if(abs(arm-.165)<.012 || abs(arm-.437)<.008)cloth=trimDye;
      } else cloth=mix(dye*.72,cloth,.32);
      if(arm<.11 && z>.036 && x<.046){
        float spacing=.048, course=fract((y-1.11)/spacing);
        float crossing=abs(x-.032*abs(2.*course-1.));
        float eyelet=length(vec2(x-.032,spacing*min(course,1.-course)));
        cloth=dye*.46;
        if(abs(x-.041)<.002 || (crossing<.0043 && y>1.10 && y<1.393))cloth=trimDye;
        if(eyelet<.007)cloth=eyelet<.003?dye*.29:mix(ivory,trimDye,.35);
      }
    }
`
const hem = `
    float belt=1.091-y;
    if(belt<.033 || d<.014)cloth=trimDye;
    if(abs(d-.006)<.002 || abs(belt-.022)<.002)cloth=dye;
    if(abs(d-.024)<.002 || (cut==10. && abs(d-.036)<.002))cloth=trimDye;
    if(cut==8.){
      float scallop=.043+.008*cos(kitUv.y*174.533);
      if(abs(d-scallop)<.004)cloth=trimDye;
      if(belt<.035)cloth=mod(kitUv.y,.045)<.007 ? trimDye : dye*.45;
    }
    cloth*=arm;
`
export function material(l: Look, part: Part | 'skirt', skin: string) {
  const lower = part === 'lower' || part === 'skirt',
    top = selection(l.outfit, tops)
  const variant = lower ? selection(l.bottom ?? top, bottoms) : top
  const chosen = selection((lower ? l.patternBottom : l.pattern) ?? 0, patterns)
  const original = variant < 5 && !chosen && part !== 'skirt'
  const lined = part === 'lower' && skirtCuts.has(variant)
  const dye = lower ? (l.bottomColor ?? (variant === 3 || variant >= 5 ? l.color : mix(l.color, ink, 0.81))) : l.color
  const trim = (lower ? l.accentBottom : l.accent) ?? (variant === 8 ? '#ec509b' : '#fffcec')
  const design = chosen || [1, 1, 1, 6, 1, 1, 2, 6, 7, 3, 1, 4, 1][variant]
  const outer = lower || part === 'upper'
  const map = !outer || lined ? null : original ? (part === 'upper' ? printKit(l) : null) : swatch(design)
  const m = cel('white', { map, side: T.DoubleSide, roughness: part === 'skin' ? 0.8 : variant === 12 ? .46 : variant === 9 ? 0.52 : 0.89 })
  // The opaque sewn liner follows skin tone, independently of skirt dye.
  if (lined) m.userData.lining = skin
  const style = applyAnime(m)
  style.rim.value = part === 'skin' ? 0.069 : 0.054
  const base = m.onBeforeCompile
  const print = lined
    ? 'cloth=flesh*(.965+.035*smoothstep(0.,.004,d));'
    : original
      ? part === 'upper'
        ? mainPrint
        : legPrint
      : `cloth=mix(dye,trimDye,texture2D(map,clothUV/.18).r);\n` +
        (part === 'skirt' ? hem : sport + (part === 'upper' ? corset : ''))
  const boot=part==='socks' && l.hosiery===10
  const pulse=outer && variant===12
  const shading = boot ? pulseBoot : pulse ? (part==='upper'?pulseTop:pulseLower) : outer ? print : part === 'socks' && !l.hosiery ? socks : ''
  const cache = m.customProgramCacheKey()
  const net = part==='upper' && variant===4
  const swim = part==='upper' && variant===9 && l.body==='female'
  m.customProgramCacheKey = () => `${cache}-knit-5-${part}-${!!l.hosiery}-${outer && original}-${lined}-${net}-${swim}-${boot}-${pulse}`
  m.onBeforeCompile = (shader, renderer) => {
    base.call(m, shader, renderer)
    Object.assign(shader.uniforms, {
      dye: { value: new T.Color(boot ? l.legColor??'#211c28' : dye) },
      trimDye: { value: new T.Color(boot?l.accentBottom??'#fa5496':trim) },
      flesh: { value: new T.Color(skin) },
      cut: { value: variant },
      girl: { value: +(l.body === 'female') },
    })
    shader.vertexShader =
      'attribute vec4 tailoring;varying vec4 restKit;varying vec2 kitUv;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n restKit=tailoring;kitUv=uv;')
    shader.fragmentShader =
      'varying vec4 restKit; varying vec2 kitUv; uniform vec3 dye,flesh,trimDye;uniform float cut,girl;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec3 navy=vec3(.011,.022,.071),ivory=vec3(.96,.96,.89),cloth=flesh;
      float x=abs(restKit.x),y=restKit.y,z=restKit.z,arm=restKit.w,d=kitUv.x;
      bool warm=cut==1.||cut==2.;
      vec2 clothUV=${part === 'skirt' ? 'vec2(kitUv.y,y)' : 'vec2(restKit.x+.25*z,y+.13*z)'};
      ${shading}
      ${net ? (original ? '\n#define NET_BIB\n' : '') + netShirt : swim ? swimStyle : ''}
      ${part === 'skin' || lined ? '' : weave + '\n if(!gl_FrontFacing) cloth*=.66;'}
      diffuseColor.rgb*=cloth;`,
      )
  }
  return m
}