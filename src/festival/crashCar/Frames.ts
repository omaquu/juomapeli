import * as T from 'three'
import {COUNT,DT,offset,valid} from './Layout'
import type {Driver} from './Derby'

// Yhteensopiva 91 luvun ArenaLink-kehys. Liukuluku säilyttää 24 kokonaislukubittiä.
// 0..5 ajo, 6 osuma ja aika, 7 pyörät ja liput, 8 kunto, 9 vaurio, 10 lommo,
// 11..14 kahden irtopyörän asennot. Pisteet lasketaan samoin kuin tulosruudussa.
const quant=(value:number,min:number,max:number,steps:number)=>
 Math.round(T.MathUtils.clamp((value-min)/(max-min),0,1)*steps)
export const points=(damage:number,kos:number)=>damage+25*kos
export function writeFrame(s:number[],a:Driver){
 const d=a.drive
 const hit=(a.hits&127)|(Math.round(a.strength*127)<<7)|(Math.max(0,Math.ceil(a.clock*DT))<<14)|(Math.round(d.slip*31)<<19)
 const flags=+a.brake|(d.lost<<1)|(a.kos<<5)|((d.epoch&255)<<8)|((a.strikes&127)<<16)| (+(a.out<0)<<23)
 const dent=quant(a.dentX,-2,2,4095)|(quant(a.dentZ,-3,3,4095)<<12)
 s.push(d.pos.x,d.pos.y,d.pos.z,d.yaw,d.speed,d.steer,hit,flags,a.hp,a.dealt,dent)
 for(let k=0;k<2;k++){
  const w=d.loose[k]
  if(!w){s.push(0,0);continue}
  const p=w.body.translation(),r=w.body.rotation(),axis=new T.Vector3(1,0,0).applyQuaternion(r)
  // Renkaan akselin kaksi kulmaa riittävät: pinnat pyörivät paikallisesti.
  const xz=quant(p.x,-60,60,4095)|(quant(p.z,-60,60,4095)<<12)
  const pose=quant(p.y,-5,5,255)|(quant(Math.atan2(axis.z,axis.x),-Math.PI,Math.PI,127)<<8)
    |(quant(Math.asin(T.MathUtils.clamp(axis.y,-1,1)),-Math.PI/2,Math.PI/2,127)<<15)|(w.slot<<22)
  s.push(xz,pose)
 }
}
function readWheel(xz:number,pose:number){
 const yaw=((pose>>8&127)/127-.5)*Math.PI*2,tilt=((pose>>15&127)/127-.5)*Math.PI
 const q=new T.Quaternion().setFromEuler(new T.Euler(0,-yaw,tilt,'YXZ'))
 const p=new T.Vector3((xz&4095)*120/4095-60,(pose&255)*10/255-5,(xz>>12)*120/4095-60)
 return {slot:pose>>>22,p,q}
}
export function readFrame(data:number[]){
 const cars=Array.from({length:COUNT},(_,i)=>{
  const j=offset(i),hit=data[j+6],flags=data[j+7],dent=data[j+10],lost=flags>>1&15
  const wheels=[]
  for(const k of [11,13])if(data[j+k])wheels.push(readWheel(data[j+k],data[j+k+1]))
  const dealt=data[j+9],kos=flags>>5&7
  return {x:data[j],y:data[j+1],z:data[j+2],yaw:data[j+3],speed:data[j+4],steer:data[j+5],
   hits:hit&127,strength:(hit>>7&127)/127,clock:hit>>14&31,slip:(hit>>19&31)/31,
   brake:!!(flags&1),lost,kos,epoch:flags>>8&255,strikes:flags>>16&127,
   hp:data[j+8],dealt,score:flags&1<<23?0:points(dealt,kos),
   dx:(dent&4095)*4/4095-2,dz:(dent>>12)*6/4095-3,wheels}
 })
 return {tick:data[0],cars}
}
export type Frame=ReturnType<typeof readFrame>
export const angle=(d:number)=>Math.atan2(Math.sin(d),Math.cos(d))

// Sama esityskello kaikille autoille. Ei ennustusta kontaktin läpi eikä
// liukua palautuspaikalle. Vanhat ja toistuvat paketit eivät kelaa aikaa.
export class Playback {
 private frames:Frame[]=[]
 private tick=0
 push(data:number[]|undefined){
  if(!valid(data))return
  const prev=this.frames.at(-1),tick=data[0]
  if(prev&&tick<=prev.tick)return
  if(!prev||tick-prev.tick>12){this.frames=[];this.tick=tick}
  this.frames.push(readFrame(data))
  this.tick=Math.max(this.tick,tick-9)
 }
 sample(dt:number):Frame|undefined{
  const last=this.frames.at(-1)
  if(!last)return
  this.tick=Math.min(last.tick,this.tick+dt/DT)
  while(this.frames.length>1&&this.frames[1].tick<=this.tick)this.frames.shift()
  const [a,b]=this.frames
  if(!b)return a
  const t=(this.tick-a.tick)/(b.tick-a.tick)
  const cars=a.cars.map((from,i)=>{
   const to=b.cars[i]
   if(from.epoch!==to.epoch)return from
   const pose={...from}
   for(const k of ['x','y','z','steer','speed','slip'] as const)pose[k]+=t*(to[k]-from[k])
   pose.yaw+=angle(to.yaw-from.yaw)*t
   pose.wheels=from.wheels.map((w,k)=>{
    const next=to.wheels[k]
    if(!next||next.slot!==w.slot)return w
    return {slot:w.slot,p:w.p.clone().lerp(next.p,t),q:w.q.clone().slerp(next.q,t)}
   })
   return pose
  })
  return {tick:this.tick,cars}
 }
}
