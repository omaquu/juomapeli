import * as T from 'three'
import { Trim } from '../../customization/Trim'
import type { Pattern } from './Pattern'
import type { Look } from '../../core/Types'

// A single clasp batch per layer. Transfer the actual local anchor's weights,
// including the athlete's own hip or shin. Never parent straps to the foot.
export function pulseTrim(layer:T.SkinnedMesh, pattern:Pattern, look:Look) {
  const part=layer.userData.kitPart
  const {position,skinWeight,skinIndex,tailoring:t}=layer.geometry.attributes
  const metres=pattern.local.clone().invert(), v=new T.Vector3(), p=new T.Vector3()
  const g=new T.Group(), a=new Trim(g), anchors:number[]=[]
  const silver='#c9c7d4', dark='#24202b', pink=look.accentBottom??'#fa5496'
  function place(x:number,y:number,axis:'front'|'outer',fn:(x:number,y:number,z:number)=>void){
    const sign=Math.sign(x)||1
    let best=Infinity, id=-1
    for(let i=0;i<t.count;i++){
      if(t.getW(i)>.055||Math.abs(t.getY(i)-y)>.045)continue
      v.fromBufferAttribute(position,i).applyMatrix4(metres)
      const dy=Math.abs(t.getY(i)-y)
      const cost=axis==='front'? Math.abs(t.getX(i)-x)+dy-.12*v.z
        :dy-.21*v.x*sign+.12*Math.abs(v.z+(y<.56?.04:0))
      if(cost>=best || (axis==='outer' && v.x*sign<=0))continue
      id=i;best=cost;p.copy(v)
    }
    if(id<0)return
    const start=anchors.length
    fn(x===0?0:p.x*1000,p.y*1000,p.z*1000)
    // Each Trim addition is indexed but uses its own vertices.
    a.done()
    const m=g.children.at(-1) as T.Mesh
    for(let j=start;j<m.geometry.attributes.position.count;j++)anchors.push(id)
    if(g.children.length>1){const prev=g.children[0] as T.Mesh;prev.geometry.dispose();prev.removeFromParent()}
  }
  function frame(x:number,y:number,z:number,w:number,h:number){
    for(const s of [-1,1]){
      a.add(silver,new T.BoxGeometry(w+3,3.8,5).translate(x,y+s*h*.5,z+5))
      a.add(silver,new T.BoxGeometry(3.8,h,5).translate(x+s*w*.5,y,z+5))
    }
    a.add(silver,new T.BoxGeometry(w*.63,3.3,4).translate(x-w*.2,y,z+7))
  }
  function tag(side:number,y:number,length:number){
    place(side*.1,y,'outer',(x,yy,z)=>{
      const strip=new T.PlaneGeometry(15,length,1,7)
      const pos=strip.attributes.position
      for(let i=0;i<pos.count;i++){
        const u=(length/2-pos.getY(i))/length
        pos.setXYZ(i,x+side*(4+Math.sin(u*2.7)*11+u*5),yy-u*length,z+pos.getX(i)-u*17)
      }
      strip.computeVertexNormals();a.add(pink,strip)
      a.add(dark,new T.BoxGeometry(11,14,24).translate(x+side*3,yy,z))
      a.bead(silver,x+side*9,yy,z,3.5)
    })
  }
  if(part==='lower'){
    place(0,1.001,'front',(x,y,z)=>frame(x,y,z,39,26))
    for(const s of [-1,1]){
      place(s*(pattern.female?.094:.119),.759,'front',(x,y,z)=>{
        a.add(silver,new T.TorusGeometry(11,2.4,6,20).translate(x,y,z+4))
      })
      tag(s,.749,81)
    }
  }else if(part==='socks')for(const s of [-1,1])tag(s,.402,124)
  else place(0,pattern.female?1.235:1.274,'front',(x,y,z)=>frame(x,y,z,42,29))
  const mesh=g.children[0] as T.Mesh
  if(!mesh)return
  const geo=mesh.geometry, joints:number[]=[],weights:number[]=[]
  for(const id of anchors)for(let k=0;k<4;k++){
    joints.push(skinIndex.getComponent(id,k));weights.push(skinWeight.getComponent(id,k))
  }
  // Use the tape anchor for the entire rigid detail in the knee correction.
  const chart=new T.BufferAttribute(new Float32Array(anchors.length*4),4)
  anchors.forEach((id,i)=>chart.setXYZW(i,t.getX(id),t.getY(id),t.getZ(id),t.getW(id)))
  geo.setAttribute('tailoring',chart)
  geo.applyMatrix4(pattern.local)
  geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(joints,4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  const trim=new T.SkinnedMesh(geo,mesh.material)
  trim.bind(layer.skeleton,layer.bindMatrix);trim.frustumCulled=false
  trim.name='Pulssi · soljet ja nauhat · '+part
  trim.castShadow=trim.receiveShadow=true;layer.add(trim)
}
