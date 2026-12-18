import * as T from 'three'
import { air, field, runner, wetSky } from '../landscape/Surface'
import { clock } from '../landscape/Build'
import type { Course } from '../../core/Types'

// A single instanced wet skin, clipped to nearby flat gravel sections. Grass,
// elevated wood, moving rafts and mud all have their own surface response.
export class Puddles {
  private material = new T.ShaderMaterial({
    uniforms: { uAir: air, uTime: clock, uRunner: runner },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: `varying vec3 world;
      void main(){
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: field + wetSky + `
      varying vec3 world;
      uniform float uTime;
      uniform vec3 uAir;
      uniform vec4 uRunner;
      void main(){
        vec2 p=world.xz;
        float shape=drift(p*1.17);
        vec2 basin=p*vec2(.63,.48)+.62*shape;
        float level=.52*drift(basin)+.31*shape+.17*field(p*5.7);
        float flood=.635-.081*uAir.x;
        float edge=max(fwidth(level)*.6,.005);
        float pool=smoothstep(flood-edge,flood+edge,level);
        float damp=smoothstep(flood-.18,flood,level);
        vec3 eye=normalize(cameraPosition-world);
        float fresnel=pow(1.-clamp(eye.y,0.,1.),2.);
        float radius=distance(p,uRunner.xy);
        float wake=cos(36.*radius-18.*uTime)*uRunner.z*(1.-smoothstep(.16,1.1,radius));
        vec3 glaze=wetSky(eye,p+.15*wake,uTime,uAir.z)*(.53+.81*fresnel+.13*wake);
        vec3 stain=mix(vec3(.068,.038,.019),vec3(.025,.013,.008),damp);
        vec3 tint=mix(stain,glaze,pool)+.105*pool*(1.-smoothstep(.004,.012,abs(level-flood)));
        float fade=1.-smoothstep(27.,45.,distance(world,cameraPosition));
        gl_FragColor=vec4(tint,fade*(.19+.23*damp+.43*pool)*(.58+.42*uAir.x));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  mesh = new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2), this.material, 24)
  private matrix = new T.Matrix4()
  constructor() {
    this.mesh.name = 'Sadevesi soralla'
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.mesh.count = 0
  }
  update(course: Course,z: number) {
    const m = this.mesh
    m.count = 0
    for (const b of course.boxes) {
      if (b.kind || b.rx || Math.abs(b.z-z) > 46+b.d/2 || m.count >= 24) continue
      m.setMatrixAt(m.count++, this.matrix.makeScale(b.w,1,b.d).setPosition(b.x,b.y+b.h*.5+.002,b.z))
    }
    m.instanceMatrix.needsUpdate = true
  }
}
