import * as T from 'three'
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js'
import type { Course, Box } from '../../core/Types'
import { mud } from '../../core/ShaderLibrary'

const noise = new ImprovedNoise()
const smooth = T.MathUtils.smoothstep
// Project onto the rotated top face, not the box centre. The two toes of the
// ramps share their samples with the basin, including at the mesh boundaries.
function grade(z:number,b:Box){
  const a=b.rx??0
  return b.y+b.h*.5/Math.cos(a)-(z-b.z)*Math.tan(a)
}
export function clayHeight(x:number,z:number,b:Box){
  const u=x-b.x,y=grade(z,b)
  const channel=noise.noise(x*.94,z*.61,8.53)
  const bank=smooth(Math.abs(u)+.27*channel,3.55,4.12)
  const lane=Math.abs(Math.abs(u+.49*channel)-.87)
  const wave=noise.noise(x*2.8+channel,z*1.45,2.31)
  const lump=noise.noise(x*6.13,z*5.19+wave,5.74)
  const ridge=.025+.075*channel+.064*wave+.046*lump-.058*(1-smooth(lane,.11,.44))
  // Free water only in the lowest hollows. The feet sink by at most 8 cm.
  return (1-bank)*smooth(-y,0,.065+.05*channel)*Math.max(-.164,y+smooth(-y,0,.108)*Math.min(.08,Math.max(-.018,ridge)))
}

export function furrows(course:Course,root:T.Object3D,sand:T.MeshStandardMaterial,prints:import('./Footprints').Footprints){
  const clay=mud(sand,prints)
  for(const b of course.boxes){
    if(b.kind!=='mud')continue
    const a=b.rx??0,span=b.d*Math.cos(a)
    const geo=new T.PlaneGeometry(b.w,span,88,Math.ceil(span*11)).rotateX(-Math.PI/2)
      .translate(b.x,0,b.z+b.h*.5*Math.sin(a))
    const p=geo.attributes.position,uv=geo.attributes.uv
    const edge=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i)
      p.setY(i,clayHeight(x,z,b))
      uv.setXY(i,x*.36,-z*.36)
      edge.push(-grade(z,b),Math.abs(x-b.x))
    }
    geo.setAttribute('bank',new T.Float32BufferAttribute(edge,2))
    geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,clay)
    mesh.name='Saviharjanteet'
    mesh.receiveShadow=true
    root.add(mesh)
  }
}