// Animated cell-edge highlights adapted from Christian Ortiz, stylized-components, MIT.
import * as T from 'three'
import { air, field } from './landscape/Surface'
export function foam() {
  const time = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time, uAir: air },
    vertexShader: `varying vec2 world,coords;void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xz;coords=uv;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader: field + `uniform float uTime;uniform vec3 uAir;varying vec2 world,coords;
    float seam(vec2 p){
      vec2 i=floor(p),f=fract(p);
      float nearest=8.,soft=8.;
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        vec2 n=vec2(float(x),float(y));
        vec2 seed=vec2(cellRand(i+n),cellRand(i+n+13.41));
        vec2 pt=.5+.4*sin(uTime*.72+6.2831*seed);
        float dist=length(n+pt-f);
        nearest=min(nearest,dist);
        float h=max(.31-abs(soft-dist),0.)/.31;
        soft=min(soft,dist)-h*h*h*.31/6.;
      }
      return nearest-soft;
    }
    void main(){
      vec2 q=world+vec2(-.19,.06)*uTime;
      float swirl=drift(q*.68);
      float breaking=drift(q*2.9+vec2(.04,-.23)*uTime);
      vec2 p=q*vec2(.77,1.47)+vec2(.91,-.64)*swirl+.35*breaking;
      vec2 edge=min(coords,1.-coords);
      float bank=min(edge.y,edge.x+.039);
      float fringe=1.-smoothstep(.016,.039,bank+.033*(breaking-.5));
      float lace=smoothstep(.019,.036,seam(p))*smoothstep(.48,.65,swirl*.52+breaking*.48);
      float fleck=smoothstep(.72,.79,breaking)*smoothstep(.42,.55,swirl);
      float alpha=.52*lace+.44*fleck+fringe*smoothstep(.29,.64,breaking)*.73;
      gl_FragColor=vec4(vec3(.73,.97,.94)*(1.-uAir.z*.48),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(10.3, 11), material)
  mesh.rotation.x = -Math.PI / 2
  return { mesh, time }
}
