import {MathUtils,Quaternion,Vector3} from 'three'
import type {AthleteRig,Role} from './AthleteRig'
import type {Pose} from '../core/Types'

const {damp,lerp,clamp,smoothstep}=MathUtils
const twist=new Quaternion(), inverse=new Quaternion(),frame=new Quaternion()
const axis=new Vector3(1,0,0),aim=new Vector3(),pole=new Vector3()

// Physics owns the climb height. Every stroke shifts the supporting arm down
// as the next one reaches. Use the same step integer on spectator rigs.
export class CliffGrip {
  private blend=0
  private step=-1
  private lift=[0,0]
  private weight=0
  private from=[new Quaternion(),new Quaternion()]
  apply(r:AthleteRig,pose:Pose,role:Role,dt:number){
    const grip=pose.climbing
    if(pose.down||pose.crawl||pose.remount!=null||role==='rider'){
      this.blend=0;this.step=-1;return
    }
    const dur=clamp(dt,0,.065)
    this.blend=clamp(this.blend+(grip?4.8:-6.3)*dur,0,1)
    if(!this.blend){this.step=-1;return}
    const t=smoothstep(this.blend,0,1)
    const n=grip?.step??0, leap=!!grip&&n>=grip.total
    const two=grip?.hand==='Space'
    if(this.step!==n){this.step=n;this.weight=0}
    this.weight=Math.min(1,this.weight+dur*5.2)
    const pull=Math.sin(Math.PI*this.weight)
    const lead= n%2 ? 1 : -1
    const root=r.model.parent!
    root.getWorldQuaternion(frame)
    const pitch=(i:number,amount:number)=>{
      const bone=r.joints[i]
      bone.parent!.getWorldQuaternion(inverse).invert()
      twist.setFromAxisAngle(axis,amount).multiply(r.vertical[i]).premultiply(frame).premultiply(inverse)
      bone.quaternion.slerp(twist,t)
    }
    r.model.position.z-=t*.073
    r.model.position.y-=t*(leap?.025:two?.175:.084+.03*pull)
    r.model.position.x+=t*(leap?0:lead*.034)
    pitch(1,leap?.34:.145);pitch(2,leap?.06:-.19)
    for(let i=0;i<2;i++){
      const s=i?-1:1,high=n>0&&lead===s
      this.lift[i]=damp(this.lift[i],high?1:0,17,dur)
      const v=this.lift[i]
      pitch(7+2*i,leap?-.92:lerp(-.34,-.99,v));pitch(8+2*i,leap?.92:lerp(.4,.8,v));pitch(11+i,.27)
      const j=3+2*i
      this.from[0].copy(r.joints[j].quaternion);this.from[1].copy(r.joints[j+1].quaternion)
      const y=leap?1.18:two?1.57+.095*v:lerp(1.31,1.77,v)+.055*pull
      aim.set(s*(.261+.029*pull),y,leap?.42:.302-.05*pull)
      r.reach(i,aim,pole.set(s,-.58,-.54))
      for(let k=0;k<2;k++)r.joints[j+k].quaternion.slerp(this.from[k],1-t)
    }
  }
}
