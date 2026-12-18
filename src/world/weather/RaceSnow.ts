import * as T from 'three'
import { seeded } from '../../core/MathUtils'

// A world-locked lattice centred ahead of the chase camera. Only the visible
// tile changes on a camera cut. Phase, flutter and the gust integral are absolute.
export function raceSnow() {
  const count = 8800, rand = seeded(772931)
  const seeds = new Float32Array(count * 4)
  for (let i = 0; i < seeds.length; i++) seeds[i] = rand()
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([-1,-1,0, 1,-1,0, 1,1,0, -1,1,0], 3))
  geo.setIndex([0,1,2, 0,2,3])
  geo.setAttribute('crystal', new T.InstancedBufferAttribute(seeds, 4))
  geo.instanceCount = count
  const anchor = new T.Vector3(), lead = new T.Vector3()
  const time = { value: 0 }, drift = { value: 0 }
  const mat = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: time, uAnchor: { value: anchor }, uDrift: drift },
    vertexShader: `
      attribute vec4 crystal;
      uniform vec3 uAnchor;
      uniform float uTime,uDrift;
      varying vec2 vPlate;
      varying float vOpacity,vBlur;
      void main() {
        vec3 span=vec3(30.,18.,30.);
        float phase=crystal.z*54.+crystal.y*17.;
        float size=crystal.w*crystal.w;
        float twist=uTime*(1.3+crystal.x)+phase;
        vec3 p=crystal.xyz*span;
        p.x+=uDrift+.28*sin(twist);
        p.y-=uTime*(.84+.73*crystal.w+.21*crystal.x);
        p.z+=.13*uTime+.21*cos(twist*.72);
        vec3 local=mod(p-uAnchor+.5*span,span)-.5*span;
        vec4 mv=viewMatrix*vec4(uAnchor+local,1.);
        float depth=-mv.z;
        float fade=1.-smoothstep(.76,1.,max(max(abs(local.x),abs(local.z))/15.,abs(local.y)/9.));
        vBlur=1.-smoothstep(.85,3.8,depth);
        vOpacity=fade*smoothstep(.55,2.4,depth)*(.74+.26*crystal.x)*(1.-.47*vBlur);
        float radius=(.007+.015*size+.00142*max(0.,depth))*(1.+.45*vBlur);
        vec2 axis=vec2(cos(twist),sin(twist));
        vPlate=position.xy;
        mv.xy+=mat2(axis,vec2(-axis.y,axis.x))*(vPlate*vec2(.71+.21*sin(phase),1.))*radius;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec2 vPlate;
      varying float vOpacity,vBlur;
      void main() {
        vec2 q=abs(vPlate);
        float r=max(q.y,dot(q,vec2(.866,.5)));
        float a=1.-smoothstep(.5-.4*vBlur,1.,r);
        gl_FragColor=vec4(vec3(.84,.94,1.)*1.52,vOpacity*a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.name = 'Lumisade'
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = 3
  return { mesh, update(camera: T.PerspectiveCamera, t: number) {
    camera.getWorldPosition(anchor).addScaledVector(camera.getWorldDirection(lead), 6)
    time.value = t
    // Integral of the same wind envelope used by the race foliage.
    drift.value = .62*t - .144/.84*Math.cos(.84*t) - .096/.29*Math.cos(.29*t+2)
  } }
}
