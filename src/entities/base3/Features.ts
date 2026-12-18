import * as T from 'three'
import {complexion,cornea,random} from './Paint'

export function surface(mesh:T.Mesh, side=0){
  const geo=mesh.geometry, pos=geo.getAttribute('position'),uv=[],color=[]
  geo.computeVertexNormals()
  const normal=geo.getAttribute('normal')
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)*1000,y=pos.getY(i)*1000,z=pos.getZ(i)*1000
    if(side){uv.push(.5+(x-35*side)/52,.5+y/52);continue}
    // Park rear, ear and throat coordinates away from the makeup.
    const edge=T.MathUtils.smoothstep(-z,0,30)*T.MathUtils.smoothstep(Math.abs(x),38,65)
    uv.push(.5+(x+(Math.sign(x)||1)*40*edge)/256,.5+(z< -32 && Math.abs(x)<60 ? -123 : y)/256)
    let shade=1-.46*T.MathUtils.smoothstep(-y,95,142)*T.MathUtils.smoothstep(-z,0,38)
    shade*=1-.3*T.MathUtils.smoothstep(Math.abs(x),57,90)
    const inside=z<30-Math.abs(x)*.32&&Math.abs(x)<25&&Math.abs(y+72)<6&&z>0
    if(inside)shade*=.10
    if(z>0)shade*=1-.21*Math.max(0,-normal.getY(i))
    color.push(shade,shade**1.25,shade**1.2)
  }
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  if(!side)geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
  mesh.material=side?new T.MeshStandardMaterial({map:cornea(side),roughness:.37}):
    new T.MeshStandardMaterial({map:complexion(),vertexColors:true,roughness:.67})
}

// Swept lid margins and a tapered fan of curved lashes, batched into one draw.
export function lashes(){
  const pos:number[]=[],ix:number[]=[],r=random(237)
  const V=T.Vector3
  function sweep(path:T.CatmullRomCurve3,steps:number,radius:(t:number)=>number){
    for(let i=0;i<=steps;i++){
      const t=i/steps,p=path.getPoint(t),d=path.getTangent(t),a=new V(0,0,1).cross(d).normalize(),b=d.clone().cross(a)
      for(let j=0;j<6;j++){
        const rad=radius(t),u=j*Math.PI/3,q=p.clone().addScaledVector(a,rad*Math.cos(u)).addScaledVector(b,rad*Math.sin(u))
        const k=pos.length/3,h=j===5?k-5:k+1
        pos.push(q.x*.001,q.y*.001,q.z*.001)
        if(i)ix.push(k-6,h-6,k,k,h-6,h)
      }
    }
  }
  for(const s of [-1,1]){
    const rim=new T.CatmullRomCurve3([[21.5,-6,19.5],[26,.2,21.3],[32,5,23],[40,7.8,22.4],[46,7,20.2],[51,5,16.3],[55,2,11],[62,5.5,6]].map(([x,y,z])=>new V(x*s,y,z)))
    sweep(rim,64,t=>.065+1.28*Math.sin(Math.PI*t)*(.32+t))
    for(let i=0;i<48;i++){
      const t=.14+i/64, p=rim.getPoint(t), l=(.5+r()*.48)*Math.sin(t*2.35), dx=(t*12-3+r()*2)*s*l
      const tip=p.clone().add(new V(dx,8*l,9*l)),mid=p.clone().add(new V(dx*.42,l,6*l))
      sweep(new T.CatmullRomCurve3([p,mid,tip]),6,u=>(1-u)*(.16+.8*l))
    }
    const bottom=new T.CatmullRomCurve3([[32,-8,22],[41,-8.7,21],[48,-7.4,17.4],[53,-4.6,13],[55,-1,10]].map(([x,y,z])=>new V(x*s,y,z)))
    for(let i=0;i<15;i++){
      const t=(i+r()*.9)/16,p=bottom.getPoint(t),delta=new V((r()*2+t*2)*s,-1.7-r()*2,2.6).multiplyScalar(.36+.43*t)
      sweep(new T.CatmullRomCurve3([p,p.clone().addScaledVector(delta,.48),p.clone().add(delta)]),4,u=>(1-u)*.18)
    }
  }
  // Mouth lining behind the original lip rims prevents light bleeding through from the neck.
  for(let i=0;i<=40;i++){
    const x=(i-20)*1.38, z=30.8-.014*x*x, y=-72.5+.003*x*x,k=pos.length/3
    pos.push(x*.001,(y-2.6)*.001,z*.001,x*.001,(y+2.6)*.001,z*.001)
    if(i)ix.push(k-2,k,k+1,k-2,k+1,k-1)
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(ix)
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x261423}));mesh.name='Ripset';return mesh
}