import {BaseMode,dt} from './BaseMode'
import type {Controls,Pose} from '../core/Types'
import {clamp} from '../core/MathUtils'
export class GroceryMode extends BaseMode{
 private wet=0
 private lastX=0
 private lastZ=0
 private lastDrop=-1
 constructor(private paper:boolean,private rain:boolean){super();this.load=paper?1.12:1.26;this.pace=paper?5.05:5.18;this.continuousSprint=true}
 override advance(p:Pose,c:Controls,ice:boolean){
  if(this.paper)this.wet=Math.min(.91,this.wet+dt*(p.mud?.32:this.rain?.023:-.009));this.wet=Math.max(this.wet,0)
  const pace=super.advance(p,c,ice);p.damp=this.wet
  return pace
 }
 step(p:Pose,vx:number,vz:number,landing:number){
  const jerk=Math.hypot(vx-this.lastX,vz-this.lastZ)/dt;this.lastX=vx;this.lastZ=vz
  const strain=Math.max(0,p.speed-5.7)*.29+Math.max(0,jerk-10)*.045+Math.abs(p.balance)*.29
  p.risk=clamp((p.risk||0)+dt*(strain*(1+this.wet)-.17)+Math.max(0,landing-5.2)*.066,0,1)
  if((p.risk>=1||p.down)&&p.time-this.lastDrop>1){p.broken=Math.min(12,p.broken+(p.down?2:1));p.risk=0;this.lastDrop=p.time;this.wet*=.55}
 }
}
