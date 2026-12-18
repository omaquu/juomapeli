import * as T from 'three'
import { applyAnime, cel } from '../../core/AnimeShader'

// Stroke groups fan out from the parting, then hang straight on the lengths.
// Fade each octave before it becomes subpixel. The broad sheen stays in
// view space and responds to the key, independently of the painted fibres.
const highlights = `
  vec3 viewHair = normalize(vViewPosition);
  float facingHair = max(0.,dot(normal,viewHair));
  float h=(strand.y-.033)/.113;
  float a=atan(strand.x,strand.z+.025);
  float sweep=sin(2.*a)*smoothstep(-.4,1.1,h)*.22+.031*sin(4.*a+2.*h);
  float phase=a+sweep;
  float coarse=sin(phase*39.+.34*sin(11.*a));
  float med=sin(phase*96.+.83*coarse);
  float fine=sin(phase*218.+.56*med);
  vec3 aa=1.-smoothstep(vec3(.75),vec3(3.1),fwidth(phase)*vec3(39.,96.,218.));
  // Below the jaw, the rig sweeps the free ends back over the shoulders.
  // Taper the angular pattern before those turns project it across a lock.
  aa*=smoothstep(-1.1,-.38,h);
  float body=coarse*aa.x;
  float fibre=med*aa.y;
  float thread=fine*aa.z;
  float ridge=dot(normal,silkAxis);
  float line=h-.46+.14*cos(2.*a)-.074*ridge+.038*sin(16.*a)+.024*body;
  float width=.075+.041*body+.033*fibre;
  float soft=max(fwidth(line),.014);
  float band=1.-smoothstep(width*.3-soft,width+soft,abs(line));
  float cloud=1.-smoothstep(0.,.26+soft,abs(line));
  float flecks=smoothstep(.16,.76,.53*body+.33*fibre+.32*thread);
  vec3 hue=diffuseColor.rgb;
  float gloss=.39;
  float sheen=0.;
  #if NUM_DIR_LIGHTS > 0
    vec3 keyHair=directionalLights[0].direction;
    vec3 tangentHair=normalize(silkAxis-normal*(ridge-.17));
    float th=dot(normalize(keyHair+viewHair),tangentHair);
    sheen=pow(max(0.,1.-th*th),14.);
    gloss+=.61*smoothstep(-.36,.62,dot(keyHair,normal));
  #endif
  gloss*=smoothstep(.0,.68,facingHair);
  float variation=.095*body+.082*fibre+.052*thread;
  outgoingLight*=mix(vec3(.67,.58,.81),vec3(.95,.91,1.),smoothstep(-.94,.34,h))*(1.+variation);
  outgoingLight+=gloss*(.16*cloud+.23*sheen+.56*band+1.6*flecks*cloud)*
    (hue*.68+vec3(.122,.101,.136));
  outgoingLight+=gloss*flecks*(hue*.18+vec3(.031,.024,.038));
  #include <opaque_fragment>`

// A narrow, interrupted light band across the curved tips. Model space
// keeps the drawn-in rhythm stationary during a camera pan or a head turn.
export function silk(color: string, female: boolean) {
  const mat = cel(color, { roughness: 0.72, side: T.DoubleSide })
  const u = applyAnime(mat),
    base = mat.onBeforeCompile
  u.strength.value = 0.9
  u.rim.value = 0.063
  if (female) u.strength.value = 0.63
  mat.customProgramCacheKey = () => (female ? 'portrait-silk-v3' : 'portrait-silk-v2')
  mat.onBeforeCompile = (s, r) => {
    base.call(mat, s, r)
    s.uniforms.silkOrigin = { value: female ? 0.033 : 0.01 }
    s.vertexShader =
      (female ? 'attribute vec3 silkRest;\n' : '') +
      'varying vec3 strand, silkAxis;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      strand=${female ? 'silkRest' : 'position'};
      silkAxis=normalize(normalMatrix*vec3(0.,1.,.04));`,
      )
    s.fragmentShader =
      'varying vec3 strand, silkAxis;uniform float silkOrigin;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        female
          ? highlights
          : `
      float h=(strand.y-silkOrigin)/(silkOrigin+0.08);
      float a=atan(strand.x,strand.z+.025);
      float jitter=sin(a*25.+h*3.)*.017+sin(a*51.-h*7.)*.011;
      float line=abs(h-.47+.095*cos(2.*a)+jitter);
      float width=.022+.035*smoothstep(-.4,.85,sin(a*20.));
      float aa=max(fwidth(line),.006);
      float ribbon=1.-smoothstep(width-aa,width+aa,line);
      float gloss=pow(max(0.,dot(normal,normalize(vViewPosition))),1.3);
      #if NUM_DIR_LIGHTS > 0
        vec3 key=directionalLights[0].direction;
        vec3 tangentHair=normalize(silkAxis-normal*(dot(normal,silkAxis)-.16));
        vec3 halfHair=normalize(key+normalize(vViewPosition));
        float th=dot(halfHair,tangentHair);
        float sheen=pow(max(0.,1.-th*th),9.);
        float lit=smoothstep(.06,.68,dot(normal,key));
        gloss*=lit;
        outgoingLight+=lit*sheen*(.52+.48*smoothstep(.88,.92,sheen))*
          (.15*diffuseColor.rgb+vec3(.021,.016,.018));
      #endif
      outgoingLight*=mix(.78,1.,smoothstep(-1.25,.25,h));
      outgoingLight+=ribbon*gloss*(.28*diffuseColor.rgb+vec3(.055,.041,.045));
      #include <opaque_fragment>`,
      )
  }
  return mat
}
