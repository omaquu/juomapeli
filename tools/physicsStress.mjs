// Run AI at uneven render cadences on generated tracks (no teleports).
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import R from '@dimforge/rapier3d-compat'
import {neutral} from './physicsFixture.mjs'
const v=await createServer({server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
await R.init()
try{
  const [{track},{PhysicsSimulation},{bot}]=await Promise.all(['world/TrackPlan','core/PhysicsSimulation','modes/Bot'].map(s=>v.ssrLoadModule('/src/'+s+'.ts')))
  const failures=[],times=[],slips=[],falls=[]
  const extreme = seed => {
    const kinds=[[5],[4],[3],[0,1,2,3,4,5,6,5,5],[5,4,5,0,5,1,5,2,5,3],[6]]
    const sequence=kinds[seed%kinds.length]
    const parts=Array.from({length:seed<6?48:12},(_,i)=>({id:i+1,kind:sequence[i%sequence.length],gap:5,offset:i%2?6:-6}))
    return track(seed,{seed:seed+1,name:'Reunat',parts})
  }
  for(let seed=0;seed<Number(process.env.N??100);seed++){
    const course=process.env.CUSTOM?extreme(seed):track(seed*94109),stride=process.env.CUSTOM?6:1+seed%6,mode=process.env.RACE_MODE??(seed%10===9?'beer':seed%3===0?'coop':'solo')
    const sim=new PhysicsSimulation({mode,course,spawnX:seed%2?-1.5:1.5,eliminate:true})
    const p=sim.pose
    let c=neutral,log=[],down=false
    for(let i=0;i<course.finish*30+900&&!p.finished&&!p.out;i++){
      if(i%stride===0) c=bot(p,course)
      sim.tick(c)
      if(p.down&&!down)falls.push([seed,-p.z]);down=p.down
      if(i%10===0||c.jump)log.push([i,c.jump?'jump':p.air?'air':'ground',p.x,-p.z,p.y,p.speed].map(n=>typeof n==='number'?+n.toFixed(2):n))
      c={...c,jump:false,boost:false,rise:false}
      if(mode==='beer'&&i%5===0){
        const b=sim.frame().bottles
        for(let j=0;j<168;j+=7) if(b[j+1]!==-100 && !p.down){
          assert(Math.abs(b[j+1]-p.y-(p.crawl?.33:1.04))<.2,JSON.stringify({seed,i,b:b[j+1],p}))
        }
      }
    }
    if(p.finished)times.push(p.time)
    else{if(!failures.length)console.log(log.slice(-20));failures.push([seed,mode,stride,p.z,p.y,p.down])}
    sim.dispose()
  }
  for(const mode of ['solo','coop','beer']){
    const sim=new PhysicsSimulation({mode,course:track(0),spawnX:0,eliminate:true})
    for(let i=0;i<600&&!sim.pose.down;i++)sim.tick({...neutral,z:-1})
    slips.push([mode,sim.pose.down,sim.pose.z,sim.pose.balance]);sim.dispose()
  }
  console.log({success:times.length,min:Math.min(...times),max:Math.max(...times),failures:failures.slice(0,10),slips,falls:falls.slice(0,10)})
  assert.equal(failures.length,0)
}finally{await v.close()}
