import type {Driver} from './Derby'
import {size,type Layout} from './Layout'

// Ennakoi lähestyvää kylkeä, vaihda kohdetta harkiten. Sama ohjaus ja pito kuin ihmisillä.
export class Bot {
 private target=-1
 private rethink=0
 private stuck=0
 private reverse=0
 private escape=0
 private keys=0
 constructor(private id:number){}
 input(cars:Driver[],map:Layout,tick:number){
  if((tick+this.id)%6!==0||tick<14+this.id*3)return this.keys
  const me=cars[this.id].drive,{x,z}=me.pos,s=Math.sin(me.yaw),c=Math.cos(me.yaw)
  const local=(dx:number,dz:number)=>({ahead:-dx*s-dz*c,left:-dx*c+dz*s})
  // Vastapäinen auto haastaa kuljettajan suoraan, jos keskikaista on vapaa.
  if(this.id===3&&tick<166&&cars[0].hp&&Math.abs(cars[0].drive.pos.x)<3&&
    !map.dots.some(p=>Math.abs(p.x)<size[p.kind][0]/2+1.25&&p.z<4))return this.keys=1
  const wall=local(x,z).ahead>0&&Math.hypot(x,z)>map.radius-4
  if(this.reverse>0){this.reverse--;return this.keys=2|this.escape}
  if(Math.abs(me.speed)<1.9)this.stuck++;else this.stuck=0
  if(tick>this.rethink||!cars[this.target]?.hp){
   let best=Infinity
   this.target=-1
   cars.forEach(({hp,drive:{pos}},i)=>{
    if(!hp||i===this.id)return
    const dx=pos.x-x,dz=pos.z-z,d=Math.hypot(dx,dz),{ahead}=local(dx,dz)
    const cost=d+13*(1-ahead/Math.max(.1,d))+hp*.05+5*Math.sin(map.seed+i*27+this.id*3+tick/60)
    if(cost<best){best=cost;this.target=i}
   })
   this.rethink=tick+85+this.id*6
  }
  if(this.target<0)return this.keys=0
  const {pos,body}=cars[this.target].drive,v=body.linvel(),distance=Math.hypot(pos.x-x,pos.z-z)
  const lead=Math.min(.68,distance/25)
  const {ahead,left}=local(pos.x-x+v.x*lead,pos.z-z+v.z*lead)
  let angle=Math.atan2(left,ahead)
  if(this.stuck>8||wall||(distance<7&&ahead<0&&Math.abs(me.speed)<4)){
   this.stuck=0;this.reverse=11+this.id%4;this.escape=angle>0?8:4;this.rethink=0
   return this.keys=2|this.escape
  }
  let avoid=10
  for(const p of map.dots){
   const b=local(p.x-x,p.z-z)
   if(b.ahead>.15&&b.ahead<avoid&&b.ahead<distance&&Math.abs(b.left)<1.35+size[p.kind][0]/2){
    avoid=b.ahead;angle=b.left>0?-.95:.95
   }
  }
  const turn=Math.abs(angle)>.10?(angle>0?4:8):0
  const pedal=me.speed>8&&Math.abs(angle)>.95?16:me.speed>13&&Math.abs(angle)>.65?0:1
  return this.keys=turn|pedal
 }
}
