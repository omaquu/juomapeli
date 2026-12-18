// Technique adaptation of Jehad123-lab/Liquid-Refraction (MIT, references/LICENSE.md)
import * as T from 'three'
export function liquid() {
  const geometry=new T.SphereGeometry(1,64,48)
  const material=new T.MeshPhysicalMaterial({color:0xe4faff,roughness:.065,transmission:.98,ior:1.333,thickness:1.4,dispersion:.08,clearcoat:1})
  const mesh=new T.Mesh(geometry,material)
  const clock={value:0}, influence={value:0}, cursor={value:new T.Vector3()}
  material.customProgramCacheKey=()=> 'liquid-refraction-sphere-1'
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{liqTime:clock,liqHover:influence,liqHit:cursor})
    s.vertexShader=`uniform float liqTime,liqHover;
uniform vec3 liqHit;
vec3 surfaceAt(vec3 p){
 p=normalize(p);
 float a=sin(dot(p,vec3(3.2,1.9,-2.1))+liqTime*1.35);
 float b=cos(dot(p,vec3(-1.6,4.7,3.8))-liqTime+.54*a);
 float lift=liqHover*(1.-smoothstep(.0,.68,distance(liqHit,p)));
 return p*(1.+.042*a+.023*b+.14*lift);
}
`+s.vertexShader.replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
 vec3 axis=abs(normal.y)>.94?vec3(1.,0.,0.):vec3(0.,1.,0.);
 vec3 t=normalize(cross(axis,normal)),b=cross(normal,t),p=surfaceAt(position);
 objectNormal=normalize(cross(surfaceAt(position+t*.004)-p,surfaceAt(position+b*.004)-p));`)
      .replace('#include <begin_vertex>','vec3 transformed=p;')
  }
  return {mesh,update(seconds:number,dt:number,hit?:T.Vector3){
    clock.value=seconds
    if(hit)mesh.worldToLocal(cursor.value.copy(hit)).normalize()
    influence.value=T.MathUtils.damp(influence.value,hit?1:0,10,Math.min(.08,dt))
  },dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}}
}
