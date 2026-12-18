import R from '@dimforge/rapier3d-compat'
import { PhysicsSimulation } from '../src/core/PhysicsSimulation'
import { track } from '../src/world/TrackPlan'
import { center } from '../src/world/CheckpointSystem'
import { bot } from '../src/modes/Bot'
import { recipe, decode, encode, type Plan } from '../src/maps/Blueprint'
import { idle } from '../src/modes/BaseMode'
import { PhysicsTrack } from '../src/core/PhysicsTrack'
import { props } from '../src/maps/Fields'
import assert from 'node:assert/strict'
await R.init()
const errors=[]
let count=0,pins=0,falls=0,maxDev=0,mountains=0
for(let i=0;i<Number(process.env.N??50);i++){
 const seed=i===0?42:i*23
 if(process.env.SEED&&seed!==Number(process.env.SEED))continue
 const mode=(['solo','beer','bags','paper','coop'] as const)[i%5]
 const weather=(['clear','rain','storm','snow','wind'] as const)[Math.floor(i/5)%5]
 const extreme=!!process.env.EXTREME
 const p:Plan=extreme?{seed,name:'Testi', parts:Array.from({length:12},(_,k)=>({id:k+1,kind:[0,1,2,3,4,5,7,5,5,6,7,5][k],gap:5,offset:k%2?-32:32})),dots:props.map((kind,k)=>({kind,z:-11-k*34,x:[-1,0,1][k%3]}))}:recipe(seed)
 const course=track(seed,decode(encode(p)))
 const floor=new PhysicsTrack(course)
 for(const b of course.boxes.filter(b=>b.mountain)){
  assert.equal(b.kind,'climb');const z=b.z+b.d/2
  for(const d of [0.1,2.9,3.2,8,14.9,15.2])assert(Math.abs(floor.floor(b.x,z-d)-Math.min(3,Math.max(0,(15-d)*.25)))<.005)
 }
 floor.world.free()
 const sim=new PhysicsSimulation({mode,weather,spawnX:i%2?1.08:-.92,course,eliminate:true}),q=sim.pose
 const stride=Number(process.env.STRIDE??(1+i%6))
 let c=idle,peak=0,dev=0,last=0,climbs=0,down=0
 const log=[]
 for(let tick=0;tick<course.finish*30&&!q.finished&&!q.out;tick++){
   if(tick%stride===0)c=bot(q,course)
   const before=q.down,y=q.y
   sim.tick(c)
   if(q.down&&!before)down++
   if(y<2.99&&q.y>=2.99)climbs++
   const err=Math.abs(q.x-center(course,-q.z))
   if(err>=3.6999)pins++
   if(err>dev&&process.env.SEED&&err>=2.2)console.log('DEVIATION',tick,[q.x,-q.z,err,c.x,c.z].map(x=>+x.toFixed(2)),course.boxes.filter(b=>b.prop&&Math.abs(q.z-b.z)<6).map(b=>[b.prop,b.x,b.z]))
   dev=Math.max(dev,err)
   if(tick%6===0||c.jump)log.push([tick,q.x,-q.z,q.y,q.speed,err,c.x,c.z].map(x=>+x.toFixed(2)).join(' ')+(c.jump?' jump':'')+(q.down?' down':''))
   c={...c,jump:false,boost:false,rise:false}
   if(-q.z>peak+.4){peak=-q.z;last=tick}
   if(tick-last>180)break
 }
 if(!q.finished||q.out||!climbs||dev>=3.6999){
  if(!errors.length||process.env.SEED)console.log(log.slice(-20).join('\n'),course.boxes.filter(b=>b.kind&&Math.abs(q.z-b.z)<9))
  errors.push({seed,weather,mode,stride,at:q.z,dev,down,climbs,out:q.out})
 }
 count++;falls+=down;maxDev=Math.max(dev,maxDev);mountains+=climbs;sim.dispose()
}
console.log({count,falls,pins,maxDev,mountains,errors:errors.length},errors.slice(0,5))
assert.equal(errors.length,0)
