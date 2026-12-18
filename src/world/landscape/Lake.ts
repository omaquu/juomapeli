import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { clock, paint, rand } from './Build'
import { air, field, wetSky, floats } from './Surface'

// A direction-only sky. Compose the cumulus silhouette separately from its lower shade.
export function sky() {
  const r = rand(47)
  const clouds = paint(4096, 768, (g) => {
    for (let i = 0; i < 26; i++) {
      const x = 75 + i * 156 + r() * 80,
        y = 640 - r() * 198,
        sz = 42 + r() * 83
      const lobes: number[][] = []
      for (let j = 0; j < 30; j++) {
        const u = (r() - 0.5) * 3.1,
          q = Math.exp(-1.6 * u * u),
          rad = (0.08 + r() * 0.33) * sz * (0.42 + 0.85 * q)
        lobes.push([x + u * sz, y - q * sz * (0.17 + r() * 0.54), rad])
      }
      for (const dx of [-4096, 0, 4096]) {
        const cloud = g.createLinearGradient(0, y - sz, 0, y + sz * 0.19)
        cloud.addColorStop(0, '#fffefa')
        cloud.addColorStop(0.55, '#fffdf5')
        cloud.addColorStop(0.85, '#e3f3ff')
        cloud.addColorStop(1, '#badcf4')
        g.fillStyle = cloud
        g.beginPath()
        const puff = (a: number, b: number, w: number, h: number) => {
          g.moveTo(a + w + dx, b)
          g.ellipse(a + dx, b, w, h, 0, 0, Math.PI * 2)
        }
        puff(x, y, sz * 1.72, sz * 0.18)
        puff(x, y - sz * 0.22, sz, sz * 0.32)
        for (const [a, b, rad] of lobes) puff(a, b, rad * 1.32, Math.min(rad, y - b + sz * 0.12))
        g.fill()
        g.fillStyle = '#fffcf3'
        g.fillRect(x + dx - sz * 1.65, y + sz * 0.24, sz * 0.68, 2)
      }
    }
  })
  clouds.wrapS = T.RepeatWrapping
  const mesh = new T.Mesh(
    new T.SphereGeometry(1, 36, 22),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { t: clock, clouds: { value: clouds }, uAir: air },
      vertexShader: `varying vec3 dir;
    void main(){dir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);gl_Position=p.xyww;}`,
      fragmentShader: field + `varying vec3 dir;uniform float t;uniform sampler2D clouds;uniform vec3 uAir;
    void main(){
      vec3 v=normalize(dir);float h=max(0.,v.y);
      float s=max(0.,dot(v,normalize(vec3(-10.,12.,-14.))));
      vec3 c=mix(vec3(.79,.951,1.),vec3(.058,.452,.922),smoothstep(.0,.48,h));
      c=mix(c,vec3(.027,.178,.59),smoothstep(.41,.97,h));
      vec4 f=texture2D(clouds,vec2(atan(v.x,-v.z)*.15915494+.5+.00056*t,h*.93));
      c=mix(c,f.rgb,f.a*smoothstep(.03,.16,h));
      c+=vec3(1.,.84,.49)*(.42*pow(s,13.)+.6*pow(s,110.)+1.6*smoothstep(.9988,.9991,s));
      if(uAir.z>0.){
        vec2 deck=v.xz/(h+.15)*1.48-vec2(.073,-.018)*t;
        float bank=drift(deck+drift(deck*.69))+.13*drift(deck*3.1+vec2(.051*t,0.));
        vec3 cloud=mix(vec3(.051,.082,.14),vec3(.39,.5,.59),smoothstep(.26,.77,bank));
        cloud*=1.-.39*smoothstep(.77,1.,uAir.z);
        cloud=mix(vec3(.35,.449,.54),cloud,smoothstep(.0,.29,h));
        c=mix(c,cloud,uAir.z);
      }
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  )
  mesh.material.addEventListener('dispose', () => clouds.dispose())
  mesh.name = 'Kesätaivas'
  mesh.frustumCulled = false
  mesh.renderOrder = 900
  return mesh
}

const vertexShader = `uniform mat4 textureMatrix;varying vec4 screen;varying vec3 pos;varying vec2 tile;
void main(){pos=(modelMatrix*vec4(position,1.)).xyz;tile=uv;screen=textureMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`
// Surface optics after threejs-water (MIT): derive both normal components from
// neighbouring height samples. Analytic advection avoids a simulation RT per pool.
const fragmentShader = field + wetSky + `uniform float t;uniform vec3 uAir;uniform sampler2D tDiffuse;varying vec4 screen;varying vec3 pos;varying vec2 tile;
uniform vec4 uFloats[4];
float surface(vec2 p,float closeUp){
  vec2 q=p*vec2(.91,2.38)+vec2(.26,-.45)*t;
  vec2 r=mat2(.84,-.54,.54,.84)*p*vec2(1.7,5.9)-vec2(.41,.82)*t;
  return field(q)*.053+field(r)*.025+closeUp*field(p*vec2(3.9,11.3)+q*.51+t*.86)*.012;
}
void main(){
  vec3 ray=normalize(cameraPosition-pos);
  vec2 p=pos.xz;
  float farFade=1.-smoothstep(10.,48.,distance(cameraPosition,pos));
  float a=drift(p*.53+vec2(-.11,.03)*t);
  vec2 q=p+vec2(.64,.42)*a;
  float level=surface(q,farFade);
  vec2 gradient=(level-vec2(surface(q+vec2(.036,0.),farFade),surface(q+vec2(0.,.036),farFade)))/.036;
  gradient*=.75+.39*uAir.y;
  vec3 n=normalize(vec3(gradient.x,1.,gradient.y));
  vec3 sun=normalize(vec3(-10.,12.,-14.));
  float fres=pow(1.-clamp(dot(n,ray),0.,1.),3.);
  float spec=max(dot(n,normalize(sun+ray)),0.);
  vec3 deep=mix(vec3(.008,.11,.214),vec3(.013,.429,.435),smoothstep(.15,.83,a));
  deep*=.86+.25*smoothstep(.038,.044,level);
  #ifdef LAKE
    vec2 uv=screen.xy/screen.w+gradient*vec2(.046,.154)*(.31+farFade*.69);
    vec3 reflected=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
    vec3 color=mix(deep,reflected*vec3(.72,.93,1.),.32+.54*fres);
  #else
    vec2 edge=min(tile,1.-tile);
    float rim=1.-smoothstep(.01,.126,min(edge.x,edge.y)+gradient.y*.05);
    vec3 color=mix(deep*(1.-uAir.x*.42),wetSky(ray,p+gradient,t,uAir.z),.14+.66*fres)+vec3(.08,.27,.15)*rim;
  #endif
  color+=vec3(1.,.96,.79)*(1.6*pow(spec,195.)+.09*pow(spec,20.))*(1.-uAir.z*.9);
  color+=vec3(.55,.88,.94)*smoothstep(.166,.199,gradient.y)*farFade*smoothstep(.34,.62,a);
  #ifndef LAKE
    // Narrow moving wakes and an occlusion band tethered to actual raft centres.
    for(int i=0;i<4;i++){
      vec4 boat=uFloats[i];
      if(boat.w<.5)break;
      vec2 border=abs(p-boat.xy)-vec2(2.55,1.70);
      float gap=length(max(border,0.));
      color*=.44+.56*smoothstep(.04,.57,gap+.08*boat.z);
      float crest=abs(gap+.062*boat.z-.23+.39*gradient.y);
      color+=vec3(.39,.65,.71)*(1.-smoothstep(.012,.065,crest))*smoothstep(.25,.68,a);
    }
  #endif
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export function water(w: number, d: number, segments=1): T.Mesh {
  const mat = new T.ShaderMaterial({
    uniforms: { t: clock, uAir: air, uFloats:floats, textureMatrix: { value: new T.Matrix4() } },
    vertexShader,
    fragmentShader,
  })
  return new T.Mesh(new T.PlaneGeometry(w, d, 1, segments).rotateX(-Math.PI / 2), mat)
}
export function lake() {
  const mesh = new Reflector(new T.PlaneGeometry(200, 137), {
    textureWidth: 576,
    textureHeight: 320,
    multisample: 0,
    clipBias: 0.001,
    shader: {
      uniforms: { textureMatrix: { value: null }, tDiffuse: { value: null }, color: { value: null } },
      vertexShader,
      fragmentShader: '#define LAKE\n' + fragmentShader,
    },
  })
  const mat = mesh.material as T.ShaderMaterial
  mat.uniforms.t = clock
  mat.uniforms.uAir = air
  mat.addEventListener('dispose', () => mesh.getRenderTarget().dispose())
  mesh.rotation.x = -Math.PI * 0.5
  mesh.position.set(0, -0.65, -51)
  mesh.name = 'Järvenselkä'
  // Reproject cached planar colour between passes; no duplicate shadow pass.
  const reflect = mesh.onBeforeRender,
    oldCamera = new T.Matrix4()
  let last = -Infinity
  mesh.onBeforeRender = function (...args) {
    const camera = args[2],
      moved = !oldCamera.equals(camera.matrixWorld)
    if (!moved && Math.abs(clock.value - last) < 0.18) return
    last = clock.value
    oldCamera.copy(camera.matrixWorld)
    reflect.apply(this, args)
  }
  return mesh
}
export function tickWater(t: number) {
  clock.value = t
}
