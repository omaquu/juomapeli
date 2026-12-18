import * as T from 'three'
import {cel,sandFinish} from '../core/ShaderLibrary'
import type {Box} from '../core/Types'
import type {Footprints} from './landscape/Footprints'
import {elevation,trailMesh} from './TrailRelief'

// Keep the same grit, live shoe prints and wet-weather response as flat sand.
// Give hollows dark exposed soil and a light raised lip, not a flat decal.
export function trailSkin(sand:T.MeshStandardMaterial,prints:Footprints){
  return sandFinish(cel(sand.color,{vertexColors:true,map:sand.map,normalMap:sand.normalMap,
    normalScale:sand.normalScale,roughness:sand.roughness}),prints)
}
export function trailFaces(b:Box){
  const {vertices,indices}=trailMesh(b)
  const pos=Array.from(vertices), idx=Array.from(indices),rgb:number[]=[],uv:number[]=[]
  const tone=new T.Color(),soil=new T.Color(.085,.04,.026),lip=new T.Color(1.48,1.14,.77)
  for(let i=0;i<pos.length;i+=3){
    const x=pos[i],y=pos[i+1],z=pos[i+2]
    const depth=T.MathUtils.smoothstep(-y,-.006,.17),rim=T.MathUtils.smoothstep(y,.003,.052)
    tone.set(0xffffff)
    if(b.terrain==='holes')tone.lerp(soil,depth).lerp(lip,rim)
    rgb.push(tone.r,tone.g,tone.b);uv.push(x*.36,(y-z)*.36)
  }
  const point=(x:number,s:number,h:number,tone:number[])=>{
    const y=h<0?h:elevation(b,x,s)+h
    pos.push(x+b.x,y,b.z+b.d/2-s);rgb.push(...tone);uv.push(x*.36,(y+s)*.36)
  }
  const edge=(x:number,s:number,h:number,color:number[],w:number)=>{
    const i=pos.length/3
    point(x,s,h,color);point(x+w,s,h,color)
    if(s>0)idx.push(i-2,i-1,i,i-1,i+1,i)
  }
  for(const side of [-1,1]){
    const x=side*b.w/2
    for(let i=0;i<=b.d*6;i++){
      const s=i/6,n=pos.length/3
      point(x,s,0,[.48,.31,.19]);point(x,s,-.54,[.18,.09,.04])
      if(i&&side>0)idx.push(n-2,n-1,n,n-1,n+1,n)
      if(i&&side<0)idx.push(n,n-1,n-2,n,n+1,n-1)
    }
    for(let i=0;i<=b.d*6;i++)edge(side*3.94-.055,i/6,.014,[1.72,2,2.4],.11)
  }
  // Pairs of painted uphill chevrons on the constant-grade section.
  if(b.terrain!=='holes'){
    const up=b.terrain==='left'?1:-1
    for(const s of [5.5,8,10.5])for(const x of [-2.7,2.7])for(const shift of [0,.38]){
      const n=pos.length/3
      for(const ds of [-.44,0,.44])for(const dx of [-.09,.09])
        point(x+up*(shift-Math.abs(ds)) + dx,s+ds,.014,[1.95,1.8,.35])
      idx.push(n,n+1,n+2,n+1,n+3,n+2,n+2,n+3,n+4,n+3,n+5,n+4)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  return g
}
