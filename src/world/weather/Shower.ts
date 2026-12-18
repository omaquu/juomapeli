import * as T from 'three'
import type { Box, Course } from '../../core/Types'
import { seeded } from '../../core/MathUtils'
import { clayHeight } from '../landscape/Churn'

const capacity = 3600
const wrap = (v:number,center:number,width:number) => v - width * Math.round((v-center)/width)

// A single time relative to contact drives the streak, the expanding ring and the crown.
// Quads expand in camera space for drops and in XZ for rings. No screen overlay or mirror pass.
function batch(events: T.InstancedBufferAttribute, slant: T.Vector2, impact: boolean) {
  const geo = new T.InstancedBufferGeometry()
  const vertices:number[] = [], indices:number[] = []
  for(let i=0;i<(impact?4:1);i++) {
    vertices.push(-1,-1,i,1,-1,i,1,1,i,-1,1,i)
    const k=4*i
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(indices)
  geo.setAttribute('eventData', events)
  geo.instanceCount = 0
  const mat = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide, forceSinglePass:true,
    uniforms: { wind: { value: slant } },
    defines: impact ? { IMPACT: 1 } : {},
    vertexShader:`
      attribute vec4 eventData;
      uniform vec2 wind;
      varying vec2 coord;
      varying float alpha,ring;
      void main(){
        coord=position.xy;
        vec3 p=eventData.xyz;
        float age=eventData.w;
        float key=fract(float(gl_InstanceID)*.61803);
        float range=length(p-cameraPosition);
        ring=0.;
        vec2 billboard=vec2(0.);
        #ifdef IMPACT
          if(age<0. || range>20. || age>.34){gl_Position=vec4(2.,2.,2.,1.);return;}
          float life=age/.34;
          if(position.z<.5){
            ring=1.;
            p.xz+=coord*(.036+life*(.13+.105*key));
            alpha=.42*(1.-life)*(1.-smoothstep(10.,20.,range));
          } else {
            float k=min(1.,age*(6.4+key*1.9));
            float a=position.z*2.0944+key*6.28;
            p.xz+=vec2(cos(a),sin(a))*(.02+.11*k);
            p.y+=k*(1.-k)*(.29+.18*key);
            billboard=coord*vec2(.011,.026)*(1.-k*k);
            alpha=.76*(1.-k);
          }
        #else
          if(age>=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
          float h=-age*(wind.y+3.*key);
          h+=max(0.,coord.y*.5+.5)*(.19+.23*key);
          p+=vec3(-wind.x*h,h,.08*h);
          float dist=length(p-cameraPosition);
          billboard.x=coord.x*(.0045+.0011*dist);
          alpha=(.26+.32*key)*smoothstep(.85,2.4,dist)*(1.-smoothstep(11.,23.,dist));
        #endif
        vec4 view=viewMatrix*vec4(p,1.);
        view.xy+=billboard;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying float alpha,ring;
      void main(){
        #ifdef IMPACT
          float r=length(coord);
          float aa=clamp(fwidth(r),.035,.52);
          float rim=1.-smoothstep(.026,.05+aa,abs(r-.78));
          float a=mix(1.-smoothstep(.53,1.,r),rim,ring);
        #else
          float a=(1.-coord.x*coord.x)*(.55-.45*coord.y);
        #endif
        gl_FragColor=vec4(.76,.91,1.,a*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(geo,mat)
  mesh.name = impact?'Pisaroiden osumat':'Sadeviirut'
  mesh.frustumCulled = false
  mesh.renderOrder = impact?2:3
  return mesh
}

export class Shower {
  private data = new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  private wind = new T.Vector2()
  streaks = batch(this.data,this.wind,false)
  splashes = batch(this.data,this.wind,true)
  private lead = new T.Vector3()
  private cells: Box[][] = []
  private water: boolean[] = []
  private course?: Course
  private rain = (()=>{
    const r=seeded(674381)
    return Array.from({length:capacity},()=>({phase:r(),x:32*r(),z:32*r(),dx:r()*24+3,dz:r()*24+3}))
  })()
  private index(course: Course) {
    this.course=course
    this.cells=Array.from({length:course.finish+21},()=>[])
    this.water=[]
    for (const b of course.boxes) {
      const half=b.d/2+1
      for(let i=Math.floor(10-b.z-half);i<=Math.ceil(10-b.z+half);i++)this.cells[i]?.push(b)
    }
    for (const [a,b] of course.waters??[course.water]) for(let i=a;i<b;i++)this.water[i+10]=true
  }
  private floor(x:number,z:number,t:number) {
    const cell=Math.floor(10-z), boxes=this.cells[cell]
    let y=this.water[cell]?-.29:-.08
    if (!boxes) return y
    for(const b of boxes) {
      if(Math.abs(x-b.x)>b.w*.5)continue
      const wave=b.kind==='raft'?Math.sin(t*2+(b.phase??0)):0
      const angle=(b.rx??0)+.045*wave
      const dz=z-b.z-b.h*.5*Math.sin(angle)
      if(Math.abs(dz)>b.d*.5*Math.cos(angle))continue
      if(b.kind==='crawl' && Math.abs(dz-Math.round(dz*6/b.d)*b.d/6)>.085)continue
      const h=b.kind==='mud'?clayHeight(x,z,b):b.y+.1*wave+b.h*.5/Math.cos(angle)-(z-b.z)*Math.tan(angle)
      y=Math.max(y,h)
    }
    return y
  }
  update(course: Course, camera:T.PerspectiveCamera,t:number,storm:boolean,density:number) {
    if(this.course!==course)this.index(course)
    const v=camera.getWorldDirection(this.lead).multiplyScalar(5).add(camera.position)
    this.wind.set(storm?.46:.155,storm?21:15)
    const count=Math.floor(capacity*density)
    const rate=storm?1.03:.84
    for(let i=0;i<count;i++) {
      const r=this.rain[i], c=t*rate+r.phase, epoch=Math.floor(c), age=(c-epoch-.66)/rate
      const x=wrap(r.x+r.dx*epoch,v.x,32), z=wrap(r.z+r.dz*epoch,v.z,32)
      this.data.setXYZW(i,x,this.floor(x,z,t)+.012,z,age)
    }
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0,count*4)
    this.data.needsUpdate=true
    this.streaks.geometry.instanceCount=this.splashes.geometry.instanceCount=count
  }
}
