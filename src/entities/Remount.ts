import * as T from 'three'
import type { AthleteRig,Role } from './AthleteRig'
import type { Pose } from '../core/Types'
const {smoothstep:step,lerp}=T.MathUtils
const axis=new T.Vector3(1,0,0)
const tmp=new T.Quaternion(), frame=new T.Quaternion(),q=new T.Quaternion(),point=new T.Vector3()
// Keep the last fallen pose in rig-local coordinates, never the worker's transferred buffer.
export class Remount {
 private fallen?:{position:T.Vector3;rotation:T.Quaternion;joints:T.Quaternion[]}
 apply(r:AthleteRig,p:Pose,role:Role){
  if(role!=='rider'&&role!=='carrier')return
  const rider=role==='rider', model=r.model
  if(p.down){
    const fall=this.fallen??={position:new T.Vector3(),rotation:new T.Quaternion(),joints:r.joints.map(()=>new T.Quaternion())}
    fall.position.copy(model.position);fall.rotation.copy(model.quaternion)
    r.joints.forEach((b,i)=>fall.joints[i].copy(b.quaternion));return
  }
  if(p.remount==null||p.crawl){this.fallen=undefined;return}
  const t=p.remount,get=step(t,0,.37),leap=step(t,.34,.78),settle=step(t,.75,1)
  const crouch=1-settle,preload=Math.sin(Math.PI*step(t,.18,.52))
  // Kneel, then lift. Joint directions are in athlete space; use each source's bind frame.
  const bend=(index:number,pitch:number,weight:number)=>{
    const joint=r.joints[index]
    joint.parent!.getWorldQuaternion(tmp).invert()
    model.parent!.getWorldQuaternion(frame)
    q.setFromAxisAngle(axis,pitch).multiply(r.vertical[index]).premultiply(frame).premultiply(tmp)
    joint.quaternion.slerp(q,weight)
  }
  if(rider){
    bend(1,.33+.17*preload,1-leap)
    for(const i of [11,12])bend(i,.12,1-leap)
    for(const i of [7,9]){
      const knee=.42+.45*preload+(i===7?.24:0)
      bend(i,-knee,1-leap);bend(i+1,knee*.96,1-leap)
    }
    // Rider's normal rig origin is the hip. Place the lower boot on the ground
    // before lift-off, then transfer weight to the carrier's back.
    let lowest=Infinity
    for(const i of [11,12]){
      r.joints[i].getWorldPosition(point);model.parent!.parent!.worldToLocal(point)
      lowest=Math.min(lowest,point.y)
    }
    const floor=(r.female?.126:.093)-lowest
    model.position.y += floor>0?floor:floor*(1-leap)
    if(t<.85)for(const i of [0,1]){
      const target=point.set(i?-.16:.16,1.22+.22*settle,.065)
      model.parent!.parent!.localToWorld(target);model.parent!.worldToLocal(target)
      r.reach(i,target.clone().lerp(new T.Vector3(i?-.136:.136,.37,.354),step(t,.64,.85)),new T.Vector3(i?-1:1,.28,-.04))
    }
  }else{
    bend(1,.36+.14*preload,crouch);bend(2,.12,crouch)
    for(const i of [7,9]){bend(i,-.64-.15*preload,crouch);bend(i+1,.65+.16*preload,crouch)}
    for(const i of [11,12])bend(i,0,crouch)
    r.joints[11].getWorldPosition(point);model.parent!.worldToLocal(point)
    model.position.y += ((r.female?.126:.093)-point.y)*crouch
    for(const i of [0,1])r.reach(i,new T.Vector3(i?-.29:.29,lerp(.7,.94,settle),lerp(-.18,-.063,settle)),new T.Vector3(i?-.7:.7,0,-1))
  }
  if(this.fallen&&get<1 && t>=0){
    model.position.lerp(this.fallen.position,1-get);model.quaternion.slerp(this.fallen.rotation,1-get)
    r.joints.forEach((b,i)=>b.quaternion.slerp(this.fallen!.joints[i],1-get))
    // Rotating the tilted skeleton can sweep a boot below the support plane even
    // when both endpoints were grounded. Lift within the transition, not at either end.
    const floor=rider?model.parent!.parent!:model.parent!
    let min=Infinity
    for(const i of [11,12]){r.joints[i].getWorldPosition(point);floor.worldToLocal(point);min=Math.min(min,point.y)}
    if(min<.09){const lift=(.09-min)*step(get,0,.2);model.position.add(point.set(0,lift,0).applyQuaternion(rider?tmp.copy(model.parent!.quaternion).invert():tmp.identity()))}
  }
 }
}
export function board(r:T.Group,t:number){
 const rise=step(t,0,.36),leap=step(t,.33,.79),stand=step(t,.75,1)
 const arc=Math.sin(Math.PI*leap)
 r.position.set(.13*Math.sin(Math.PI*rise),.26*(1-rise)+.83*leap+.19*stand+.34*arc,-.52-.09*rise+.35*leap)
 r.rotation.set(-1.4*(1-rise)+.12*leap+.23*arc,0,.085*arc)
}