import * as T from 'three'
import { AnimeCharacter } from '../../entities/AnimeCharacter'
import { initial } from '../../core/Types'
import { standing } from '../../entities/Team'
import type { Arena } from '../Contracts'
import { Head, Slot, row, Hz, water, Out } from './Rules'

// The broad Rapier footprint is shared by the runner and their load. The
// miniature tray's frame maps each bottle into the hands until it flies free.
const bodyScale=1.64, trayScale=.47
const front = new T.Vector3(), correction = new T.Quaternion(), pos = new T.Vector3()

const tint=['#ef482d','#2577cf','#329853','#854cbb','#df8819','#298b91']
export class Carrier {
  actor:AnimeCharacter
  private pose=standing(0)
  private yaw=0
  private lastTick=-Infinity
  private x=0;private z=0;private speed=0
  private lean=0
  private renderedYaw=0
  private sim=new T.Vector3()
  private facing=new T.Quaternion()
  private matrix=new T.Matrix4()
  private center=new T.Vector3()
  private inv=new T.Quaternion()
  private shadow:T.Mesh
  private release=new Float32Array(24)
  private left=new Uint8Array(24)
  constructor(a:Arena,private i:number){
    const look=a.link?.players[i]?.look??(i===0?a.look:{...initial,body:i%2?'female' as const:'male' as const,hair:[0,151,9,2,18,4][i],color:tint[i],bottom:0})
    this.actor=new AnimeCharacter(look)
    this.pose.weather=a.weather
    const root=this.actor.root
    root.name='Korinkantaja '+i;root.scale.setScalar(bodyScale)
    this.shadow=new T.Mesh(new T.RingGeometry(.95,1.08,40),new T.MeshBasicMaterial({color:tint[i],transparent:true,opacity:.83,depthWrite:false}))
    this.shadow.rotation.x=-Math.PI/2
    a.scene.add(root,this.shadow)
  }
  draw(root:T.Group,state:Float32Array,dt:number){
    const tick=state[Head.Tick],offset=row(this.i),k=offset+Slot.Pose
    const p=this.pose,runner=this.actor.root
    if(tick!==this.lastTick){
      const x=state[k],z=state[k+2]
      if(!Number.isFinite(this.lastTick))this.renderedYaw=this.yaw=Math.atan2(-x,-z)
      else{
        const dx=x-this.x,dz=z-this.z
        const speed=Math.hypot(dx,dz)*Hz/Math.max(1,tick-this.lastTick)
        if(speed>1.3){const delta=Math.atan2(dx,dz)-this.yaw
          this.yaw+=T.MathUtils.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.24*(tick-this.lastTick),.24*(tick-this.lastTick))}
        this.lean=Math.max(this.lean,Math.min(1,(this.speed-speed)/6))
        this.speed=speed
      }
      this.x=x;this.z=z;this.lastTick=tick
    }
    this.sim.copy(root.position);this.inv.copy(root.quaternion).invert()
    const fall=T.MathUtils.smoothstep(-this.sim.y,0,-water)
    const empty=state[offset+Slot.Out]===Out.Empty
    runner.visible=root.visible||empty
    this.shadow.visible=root.visible&&fall===0
    if(!root.visible){
      if(empty){runner.rotation.x=1.46;runner.position.y=.23}
      return
    }
    p.time=tick/Hz;p.speed=T.MathUtils.damp(p.speed,Math.min(7.7,this.speed/bodyScale),15,dt)
    this.renderedYaw=T.MathUtils.damp(this.renderedYaw,this.yaw,23,dt)
    p.boost=state[offset+Slot.Boost]/15;p.yaw=this.renderedYaw;p.broken=24-state[offset+Slot.Held]
    p.emotion=fall||this.lean>.4?'panic':p.boost?'grit':'auto'
    this.lean*=Math.exp(-5*dt)
    front.set(Math.sin(p.yaw),0,Math.cos(p.yaw))
    const r=fall*1.52+this.lean*.18
    runner.rotation.set(r,p.yaw,0,'YXZ')
    runner.position.copy(this.sim).addScaledVector(front,-.37);runner.position.y-=.107
    this.shadow.position.set(this.sim.x,.028,this.sim.z)
    this.actor.update(dt,p,'beer')
    this.facing.copy(runner.quaternion)
    root.quaternion.copy(this.facing);root.scale.setScalar(trayScale)
    root.position.copy(this.center.set(0,1.04*bodyScale,.45*bodyScale).applyQuaternion(this.facing).add(runner.position))
    this.matrix.compose(this.center,this.facing,pos.setScalar(trayScale))
    this.facing.multiply(this.inv)
  }
  bottle(o:T.Object3D,j:number,dt:number){
    pos.copy(o.position).sub(this.sim).applyQuaternion(this.inv)
    if(Math.abs(pos.x)>1.19||Math.abs(pos.z)>.83||pos.y<-.2)this.left[j]=1
    if(this.left[j])this.release[j]=Math.min(1,this.release[j]+dt*3.1)
    const u=T.MathUtils.smoothstep(this.release[j],0,1)
    // The local launch starts at the lip, then converges to the world-space
    // ballistic sample. Do not parent loose bottles to the moving runner.
    o.position.lerp(pos.applyMatrix4(this.matrix),1-u)
    o.quaternion.slerp(correction.copy(this.facing).multiply(o.quaternion),1-u)
    o.scale.setScalar(trayScale)
  }
  dispose(){this.actor.dispose()}
}
