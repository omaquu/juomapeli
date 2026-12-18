import * as T from 'three'
import type { Arena } from '../Contracts'
import { AnimeCharacter } from '../../entities/AnimeCharacter'
import { standing } from '../../entities/Team'
import { clamp } from '../../core/MathUtils'
import type { Pin } from './Rules'

const V=T.Vector3, Q=T.Quaternion
// Aim each measured parent-child link in world space. This preserves bind rolls
// and works on the two different length scales of the FBX and GLB athletes.
function turn(bone:T.Object3D,child:T.Object3D,to:T.Vector3){
  const origin=bone.getWorldPosition(new V()), axis=child.getWorldPosition(new V()).sub(origin).normalize()
  const delta=new Q().setFromUnitVectors(axis,to.clone().sub(origin).normalize())
  const world=delta.multiply(bone.getWorldQuaternion(new Q()))
  bone.quaternion.copy(bone.parent!.getWorldQuaternion(new Q()).invert().multiply(world))
}
function plant([hip,knee,ankle]:T.Object3D[],to:T.Vector3,side:number){
  const from=hip.getWorldPosition(new V()), middle=knee.getWorldPosition(new V())
  const a=from.distanceTo(middle), b=middle.distanceTo(ankle.getWorldPosition(new V()))
  const ray=to.clone().sub(from),d=clamp(ray.length(),Math.abs(a-b)+.002,a+b-.002)
  ray.normalize()
  const h=(d*d+a*a-b*b)/(2*d),pole=new V(side,0,-.4)
  const bend=pole.addScaledVector(ray,-ray.dot(pole)).normalize().multiplyScalar(Math.sqrt(Math.max(0,a*a-h*h)))
  const shoe=ankle.getWorldQuaternion(new Q())
  turn(hip,knee,from.addScaledVector(ray,h).add(bend));turn(knee,ankle,to)
  ankle.quaternion.copy(ankle.parent!.getWorldQuaternion(new Q()).invert().multiply(shoe))
}
export function climber(a:Arena){
  const actor=new AnimeCharacter({...a.look,kitMask:3}), root=actor.root, pose=standing(Math.PI)
  root.rotation.y=Math.PI; a.scene.add(root)
  const legs=['l','r'].map(side=>['thigh','calf','foot'].map((name,i)=>
    root.getObjectByName(a.look.body==='female'?['thigh','shin','foot'][i]+side.toUpperCase():name+'_'+side)!))
  return {
    move(dt:number,x:number,y:number,z:number,hands:Pin[],feet:Pin[],air=0,hurt=false,top=0){
      root.position.set(x,y,z)
      pose.time+=dt;pose.air=air>.2;pose.emotion=hurt?'panic':air?'grit':'auto'
      if(top)pose.air=top<.78
      actor.update(dt,pose,'runner')
      if(top>.48)return
      for(let i=0;i<2;i++){
        const hand=hands[i],foot=feet[i],side=i?1:-1
        const wrist=new V(hand.x,hand.y,.167).lerp(new V(x+side*.36,y+1.81,z-.16),air)
        actor.grip(i,root.worldToLocal(wrist))
        const ankle=new V(foot.x,foot.y+.115,.285).lerp(new V(x+side*.24,y+.38,z+.15),air)
        plant(legs[i],ankle,side)
      }
    },
    dispose(){actor.dispose()}
  }
}
