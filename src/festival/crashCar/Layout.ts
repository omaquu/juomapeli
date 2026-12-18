import type {Field,Prop} from '../../maps/Fields'
import type {Weather} from '../Contracts'
import {streetCars} from './Catalogue'

export const COUNT=6, WALLS=72, DT=1/60, DURATION=90, READY=2
export type Layout=ReturnType<typeof course>
export const height=(r:number,x:number,z:number)=>.072*((x*x+z*z)/r-r)
// Sama poikkileikkaus Rapierille, renkaille ja piirrolle. Säteittäinen reunus on tasan R.
export function bowl(r:number){
 const v=[0,height(r,0,0),0],indices:number[]=[]
 for(let ring=1;ring<=24;ring++)for(let j=0;j<WALLS;j++){
  const a=j*2*Math.PI/WALLS,x=r*ring/24*Math.sin(a),z=r*ring/24*Math.cos(a)
  const i=v.length/3,k=i+1-(j===WALLS-1?WALLS:0)
  v.push(x,height(r,x,z),z)
  if(ring===1)indices.push(0,i,k)
  else indices.push(i-WALLS,i,k,k,k-WALLS,i-WALLS)
 }
 return {vertices:new Float32Array(v),indices:new Uint32Array(indices)}
}
export function wall(i:number,r:number){
 const angle=(i+.5)*2*Math.PI/WALLS,dist=r*Math.cos(Math.PI/WALLS)+.28
 return {angle,x:dist*Math.sin(angle),z:dist*Math.cos(angle),width:r*2*Math.sin(Math.PI/WALLS)+.05}
}
// Täysi leveys, korkeus ja syvyys metreinä, sama mitta kuvalle ja osumalle.
export const size:Record<Prop,[number,number,number]>={
 rock:[2.4,1.65,2.1],tires:[1.65,1.23,1.65],log:[3.8,1,1],
 bale:[2.2,1.45,1.6],barrel:[1.06,1.48,1.06],fence:[3.6,1.25,.25]
}
export function course(field:Field|undefined,weather:Weather,seed:number){
 const custom=field?.use==='derby', radius=custom?Math.min(55,Math.max(22,field.radius??32)):32
 const dots=custom?(field.dots??[]).slice(0,128).filter(p=>Math.hypot(p.x,p.z)<=radius*.6+.06):
  Array.from({length:6},(_,i)=>({x:Math.sin((i+.5)*Math.PI/3)*radius*.48,z:Math.cos((i+.5)*Math.PI/3)*radius*.48,
   kind: (['tires','bale','barrel'] as Prop[])[i%3]}))
 const season=field?.season??(weather==='snow'?'winter':'summer')
 const grip=weather==='snow'?.62:weather==='storm'?.71:weather==='rain'?.83:1
 return {radius,dots,season,grip,weather,view:field?.view??'forest',seed:seed>>>0}
}
export function start(map:Layout,i:number){
 const yaw=i*Math.PI*2/COUNT,s=Math.sin(yaw),c=Math.cos(yaw)
 const order=[2,9,10,1,6,11,5,0,7,8,3,4]
 const spec=streetCars[order[(map.seed+i)%order.length]]
 // Tiukin kenttä ja pitkä auto: siirrä vain lähtöpaikkaa ulospäin, älä kartan estettä.
 let distance=map.radius*.78
 for(const p of map.dots){
  const [w,,d]=size[p.kind]
  if(Math.abs(p.x*c-p.z*s)>(spec.width+w*Math.abs(c)+d*Math.abs(s))/2)continue
  const nose=p.x*s+p.z*c+(w*Math.abs(s)+d*Math.abs(c))/2
  distance=Math.max(distance,nose+spec.length/2+.12)
 }
 return {x:distance*s,z:distance*c,yaw,spec}
}

export const STRIDE=15, HIT_TIME=20
export const offset=(i:number)=>1+i*STRIDE
export const valid=(data?:number[]):data is number[]=>!!data&&data.length===offset(COUNT)&&data.every(Number.isFinite)
