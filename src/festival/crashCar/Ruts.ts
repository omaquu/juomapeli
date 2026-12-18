import * as T from 'three'
import {COUNT,DT,start,type Layout} from './Layout'
import type {Frame} from './Frames'
import {streetFront} from './Catalogue'

// Punainen kanava on uran syvyys. Sama maailmakoordinaatisto kuin kuopan UV:t.
export function ruts(material:T.MeshLambertMaterial,map:Layout){
 const size=map.radius>38?1536:1024,scale=size/(2*map.radius)
 const data=new Uint8Array(size*size)
 const depth=new T.DataTexture(data,size,size,T.RedFormat)
 depth.magFilter=T.LinearFilter;depth.minFilter=T.LinearMipmapLinearFilter;depth.generateMipmaps=true
 depth.needsUpdate=true
 material.addEventListener('dispose',()=>depth.dispose())
 material.customProgramCacheKey=()=> 'derby-ruts-v1'
 material.onBeforeCompile=s=>{
  s.uniforms.rutDepth={value:depth}
  s.uniforms.rutScale={value:new T.Vector2(1/(map.radius*2),1/size)}
  s.vertexShader='varying vec3 rutPosition;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    rutPosition=(modelMatrix*vec4(transformed,1.)).xyz;`)
  s.fragmentShader=`uniform sampler2D rutDepth;
   uniform vec2 rutScale;
   varying vec3 rutPosition;
   ${s.fragmentShader}`.replace('#include <map_fragment>',`
    vec3 eye=cameraPosition-rutPosition;
    vec2 uv=vMapUv;
    // Katselusäde kulhon tangenttitasossa. Syvä rengasura peittää kauemman reunan.
    float slope=eye.y-.288*rutScale.x*dot(rutPosition.xz,eye.xz);
    vec2 stepUV=vec2(-eye.x,eye.z)*(.085*rutScale.x/5.)/max(slope,.23*length(eye));
    vec2 du=dFdx(uv),dv=dFdy(uv);
    float h=textureGrad(rutDepth,uv,du,dv).r;
    float layer=0.;
    for(int k=0;k<5;k++){
      if(h<=layer)break;
      float before=h-layer;
      vec2 next=uv+stepUV;
      float after=textureGrad(rutDepth,next,du,dv).r;
      float blend=clamp(before/max(.0001,before+layer+.2-after),0.,1.);
      uv=mix(uv,next,blend);h=mix(h,after,blend);layer+=.2;
    }
    vec2 edge=rutScale.y*vec2(.85,-.70);
    float side=textureGrad(rutDepth,uv+edge,du,dv).r-textureGrad(rutDepth,uv-edge,du,dv).r;
    vec4 gravel=textureGrad(map,uv,du,dv);
    gravel.rgb*=mix(vec3(1.),vec3(.29,.215,.18),h)*(1.+side*.78);
    diffuseColor*=gravel;
   `)
 }
 const axles=Array.from({length:COUNT},(_,i)=>{
  const spec=start(map,i).spec
  return Array.from({length:4},(_,j)=>({
   x:0,z:0,epoch:-1,run:0,dx:(j&1?1:-1)*spec.track/2,dz:streetFront(spec.kind)-spec.length/2+(j&2?spec.wheelbase:0)
  }))
 })
 let last=-Infinity
 return ({cars,tick}:Frame)=>{
  if(tick<0||tick-last<.075/DT)return
  last=tick
  let dirty=false
  cars.forEach((car,i)=>{
   const s=Math.sin(car.yaw),c=Math.cos(car.yaw)
   axles[i].forEach((a,k)=>{
    if(car.lost&(1<<k))return
    const x=size*.5+(car.x+a.dx*c+a.dz*s)*scale,z=size*.5-(car.z+a.dz*c-a.dx*s)*scale
    const dx=x-a.x,dz=z-a.z,n=Math.hypot(dx,dz)
    if(a.epoch===car.epoch&&n<.075*scale)return
    if(a.epoch===car.epoch&&n<scale*5){
     dirty=true
     const r=scale*(.165+.055*car.slip),force=.63+.26*car.slip+(car.brake?.09:0)
     // Leveä painauma, vuorottelevat kulutuspalan jäljet sekä loivat reunat.
     for(let j=0;j<=Math.ceil(n);j++){
      const p=a.x+dx*j/n,q=a.z+dz*j/n
      for(let v=Math.max(0,Math.floor(q-r));v<=Math.min(size-1,q+r);v++){
       for(let u=Math.max(0,Math.floor(p-r));u<=Math.min(size-1,p+r);u++){
        const dist=((u-p)**2+(v-q)**2)/(r*r)
        if(dist>=1)continue
        const tread=(a.run+(dx*(u-a.x)+dz*(v-a.z))/n+Math.abs((u-p)*dz-(v-q)*dx)/n*.55)/scale
        const value=255*force*Math.min(1,(1-dist)*1.6)*(Math.sin(tread*26)>.3?1:.78)
        const id=u+v*size
        data[id]=Math.max(data[id],value)
       }
      }
     }
     a.run+=n
    }
    a.x=x;a.z=z;a.epoch=car.epoch
   })
  })
  if(dirty)depth.needsUpdate=true
 }
}
