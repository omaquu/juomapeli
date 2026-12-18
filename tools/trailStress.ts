import R from '@dimforge/rapier3d-compat'
import {track} from '../src/world/TrackPlan'
import {recipe,layout} from '../src/maps/Blueprint'
import {props} from '../src/maps/Fields'
import {PhysicsSimulation} from '../src/core/PhysicsSimulation'
import {bot} from '../src/modes/Bot'
import {idle} from '../src/modes/BaseMode'
import {seeded} from '../src/core/MathUtils'
import assert from 'node:assert/strict'
await R.init()
let failed=0
for(let seed=1;seed<=24;seed++){
 const plan=recipe(seed,6),{finish}=layout(plan),rng=seeded(seed*2453)
 plan.dots=Array.from({length:18},(_,i)=>({kind:props[i%6],x:Math.round((rng()-.5)*68)/10,z:-Math.round((rng()*(finish-10)+5)*10)/10}))
 const course=track(seed,plan)
 if(process.env.TRACE&&seed!==Number(process.env.TRACE))continue
 const s=new PhysicsSimulation({course,spawnX:1.04,eliminate:true,mode:'solo'}),p=s.pose
 let c=idle
 for(let n=0;n<finish*27&&!p.out&&!p.finished;n++){
  if(n%4===0)c=bot(p,course)
  if(process.env.TRACE&&n%4===0&&n>=230&&n<450)console.log(n,[p.x,p.y,p.z,p.speed,c.x].map(i=>i.toFixed(2)).join(' '),p.air,p.down,c.jump)
  s.tick(c);c={...c,rise:false,boost:false,jump:false}
 }
 if(!p.finished){failed++;console.log('FAIL',seed,'out',p.out,'at',p.x,p.z,'props',course.boxes.filter(b=>b.kind==='prop'&&Math.abs(p.z-b.z)<5).map(b=>[b.prop,b.x,b.z]),c)}
 s.dispose()
}
console.log('24 satunnaisrataa, epäonnistumiset',failed);assert.equal(failed,0)
