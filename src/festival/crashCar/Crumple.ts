// Helsinki Wheelman 3.3 · damage/Vehicle_Damage — paikallinen romurallisovitus.
import * as T from 'three'

// Chassis-space batches have unique geometry, also referenced by their ink shells.
// Keep those references stable. Rest positions make repeated impacts converge.
const names=['Chassis','Glazing','Brightwork','Enamel','RollCage','Running lamps','Tail','RallyBands','Pulse FX']
const rest=new WeakMap<T.BufferGeometry,T.BufferAttribute | T.InterleavedBufferAttribute>()
const clamp=T.MathUtils.clamp
export function crumple(car:T.Group,worldPoint:T.Vector3,strength:number):void {
 if(!(strength>0))return
 const point=car.worldToLocal(worldPoint.clone())
 if(!Number.isFinite(point.x+point.y+point.z))return
 const {halfWidth:w=1,halfLength:l=2.34,belt:h=1}=car.userData
 const side=Math.abs(point.x)/w>Math.abs(point.z)/l
 // Contact reports may be a bumper socket or a ground-level wall sample.
 const nx=side?Math.sign(point.x):0,nz=side?0:Math.sign(point.z)||-1
 point.set(side?nx*w:clamp(point.x,-w,w),clamp(point.y,.53*h,1.12*h),side?clamp(point.z,-l,l):nz*l)
 const radius=side?1.18:1.39, amount=Math.min(1,strength)*.88
 for(const name of names){
  const mesh=car.getObjectByName(name)
  if(!(mesh instanceof T.Mesh))continue
  const g:T.BufferGeometry=mesh.geometry, dst=g.attributes.position
  let src=rest.get(g)
  if(!src){src=dst.clone();rest.set(g,src)}
  let changed=false
  for(let i=0;i<dst.count;i++){
   const x=src.getX(i), y=src.getY(i), z=src.getZ(i)
   if(x*nx+z*nz<=0)continue
   const d2=(x-point.x)**2+((y-point.y)*.87)**2+(z-point.z)**2
   if(d2>=radius*radius)continue
   const ripple=Math.sin(14*(side?z:x)+3*Math.cos(y*7)+4*(side?x:z))
   const cap=(side?.54:.64)*(1-d2/(radius*radius))**1.55*(.91+.09*ripple)
   const previous=(x-dst.getX(i))*nx+(z-dst.getZ(i))*nz
   const push=amount*(cap-previous)
   if(push<.0005)continue
   dst.setXYZ(i,dst.getX(i)-nx*push,dst.getY(i)+push*(.082+.18*ripple),dst.getZ(i)-nz*push)
   changed=true
  }
  if(changed){dst.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()}
 }
}