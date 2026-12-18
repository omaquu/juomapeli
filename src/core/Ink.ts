import * as T from 'three'
import { animeAmount } from './AnimeShader'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'

// Only interactive geometry contributes contours. Reject edges occluded in the beauty pass.
export function ink(o: T.Object3D) {
  o.traverse((child) => {
    if (child instanceof T.Mesh && !child.material?.transparent) {
      child.layers.enable(1)
      // A sunlit head on a shaded torso breaks the neck seam under the cabin roof.
      if (child.castShadow && child.name === 'Kasvot') child.receiveShadow = true
    }
  })
}
const filter = {
  uniforms: {
    tDiffuse: { value: null },
    norms: { value: null },
    depth: { value: null },
    visibleDepth: { value: null },
    px: { value: new T.Vector2() },
    amount: { value: 1 },
  },
  vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D tDiffuse, norms, depth, visibleDepth; uniform vec2 px;uniform float amount;varying vec2 v;
 float edge(vec2 off,float z,vec3 n){
   vec2 p=v+off*px; float next=texture2D(depth,p).x;
   float dz=(next-z)/max(1.-z,.0001);
   float dn=length(n-texture2D(norms,p).rgb);
   return max(smoothstep(.021,.063,dz),.53*smoothstep(.32,.68,dn));
 }
 void main(){vec4 c=texture2D(tDiffuse,v);float z=texture2D(depth,v).x;
 if(z<.998 && z<=texture2D(visibleDepth,v).x+.00003){
 vec3 n=texture2D(norms,v).xyz;float e=max(max(edge(vec2(1,0),z,n),edge(vec2(-1,0),z,n)),max(edge(vec2(0,1),z,n),edge(vec2(0,-1),z,n)));
 c.rgb=mix(c.rgb,vec3(.006,.005,.012),e*amount*(1.-smoothstep(.989,.998,z)));}
 gl_FragColor=c;}`,
}
export class Ink {
  private composer: EffectComposer
  private normals = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1) })
  private mat = new T.MeshNormalMaterial()
  private pass = new ShaderPass(filter)
  // Explicit base mip avoids ANGLE implicit derivative warnings inside the variable search.
  private aa = new ShaderPass({
    ...FXAAShader,
    fragmentShader: FXAAShader.fragmentShader.replace('texture( tex2D, uv )', 'textureLod( tex2D, uv, 0.0 )'),
  })
  constructor(
    private renderer: T.WebGLRenderer,
    private scene: T.Scene,
    private camera: T.PerspectiveCamera,
  ) {
    const target = new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthTexture: new T.DepthTexture(1, 1) })
    const c = (this.composer = new EffectComposer(renderer, target))
    c.addPass(new RenderPass(scene, camera))
    c.addPass(this.pass)
    c.addPass(new OutputPass())
    c.addPass(this.aa)
    this.pass.uniforms.norms.value = this.normals.texture
    this.pass.uniforms.depth.value = this.normals.depthTexture
  }
  resize(w: number, h: number) {
    const d = this.renderer.getPixelRatio()
    this.composer.setPixelRatio(d)
    this.composer.setSize(w, h)
    this.normals.setSize(Math.floor(w * d), Math.floor(h * d))
    this.pass.uniforms.px.value.set(1 / w, 1 / h)
    this.aa.uniforms.resolution.value.set(1 / (w * d), 1 / (h * d))
  }
  draw(dt: number, outlines = true) {
    this.pass.enabled = outlines
    if (outlines) {
      const { scene, camera, renderer: r } = this
      const { background, overrideMaterial } = scene,
        mask = camera.layers.mask
      const shadows = r.shadowMap.autoUpdate,
        target = r.getRenderTarget()
      try {
        r.shadowMap.autoUpdate = false
        scene.background = null
        camera.layers.set(1)
        scene.overrideMaterial = this.mat
        r.setRenderTarget(this.normals)
        r.render(scene, camera)
      } finally {
        r.setRenderTarget(target)
        scene.background = background
        camera.layers.mask = mask
        scene.overrideMaterial = overrideMaterial
        r.shadowMap.autoUpdate = shadows
      }
      this.pass.uniforms.amount.value = 0.65 + 0.33 * animeAmount.value
      this.pass.uniforms.visibleDepth.value = this.composer.readBuffer.depthTexture
    }
    this.composer.render(dt)
  }
}
