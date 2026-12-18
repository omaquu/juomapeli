// node tools/physics.mjs — real WASM worlds, stepped without wall-clock delay.
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import R from '@dimforge/rapier3d-compat'

import {fixture, neutral, raisedCourse} from './physicsFixture.mjs'
import {speedTests} from './physicsSpeed.mjs'
const v=await createServer({server:{middlewareMode:true,hmr:false},optimizeDeps:{noDiscovery:true}})
await R.init()
try {
  const {PhysicsSimulation}=await v.ssrLoadModule('/src/core/PhysicsSimulation.ts')
  const make=(mode='solo',course=fixture,eliminate=false,spawnX=0)=>new PhysicsSimulation({mode,course,spawnX,eliminate})
  const run=(s,n,c=neutral)=>{ for(let i=0;i<n;i++) s.tick({...neutral,...c}) }
  speedTests(make)
  const s=make('hub',{...fixture,boxes:[{x:0,z:0,y:-.5,w:12,h:1,d:18}]})
  run(s,10); assert(Math.abs(s.pose.y)<.05)
  s.tick({...neutral,jump:true}); run(s,18); assert(s.pose.air && s.pose.y>.9 && s.pose.y<1.3)
  run(s,30); assert(!s.pose.air)
  s.push(3,0); run(s,10); assert(s.pose.x>.05)
  run(s,120,{x:1}); assert(Math.abs(s.pose.x-5)<.05)
  s.dispose();console.log('PASS hub ground, jump, push, bounds')
  const {bot}=await v.ssrLoadModule('/src/modes/Bot.ts')
  function race(course,mode='solo',stride=1,spawnX=-1){
    const s=make(mode,course,true,spawnX),p=s.pose
    let c=neutral, mud=false, crawl=false, jump=0, trace=[]
    const t=performance.now()
    for(let i=0;i<course.finish*30+900&&!p.finished&&!p.out;i++){
      if(i%stride===0)c=bot(p,course)
      s.tick(c); c={...c,jump:false,rise:false,boost:false}
      if(i%30===0)trace.push([p.time,p.x,-p.z,p.y,p.speed,p.balance].map(n=>n.toFixed(2)).join(' ')+(p.down?' down':'')+(p.crawl?' crawl':'')+(p.air?' air':''))
      if(p.mud)mud=true; if(p.crawl)crawl=true; if(p.air)jump++
      assert(Number.isFinite(p.y)&&Math.abs(p.balance)<=1)
    }
    if(!p.finished || process.env.TRACE)console.log(trace.slice(-16).join('\n'))
    assert(p.finished && !p.out,JSON.stringify(p)); assert(mud&&crawl&&jump>20)
    const finish=p.time; run(s,60,{z:-1}); assert.equal(p.time,finish)
    console.log('PASS',mode,'input Hz',60/stride,'finish',finish.toFixed(2),'broken',p.broken,'ms/tick',((performance.now()-t)/(finish*60+60)).toFixed(3));s.dispose()
  }
  race(fixture)
  const {track}=await v.ssrLoadModule('/src/world/TrackPlan.ts')
  const {layout}=await v.ssrLoadModule('/src/maps/Blueprint.ts')
  const plan={name:'Tuplakierros',seed:123,parts:[0,1,2,3,4,5,5,3,4,6].map((kind,i)=>({id:i+1,kind,gap:5,offset:0}))}
  const double=track(plan.seed,plan),{items}=layout(plan)
  for(const mode of ['solo','coop','beer']){
    const human=make(mode,double,false),p=human.pose
    let c=neutral,previous=-1,retry=false
    const [second]=double.waters[1]
    for(let i=0;i<double.finish*36&&!p.finished;i++){
      const d=-p.z
      if(previous-d>1){
        assert(!retry && Math.abs(d-second+2)<.5,'second crossing checkpoint')
        retry=true
      }
      if(i%4===0){
        const near=kind=>items.some(o=>o.kind===kind && d>o.start-1.6 && d<o.end+.45)
        const jump=double.waters.some(([a])=>(a!==second||retry)&&[a,a+4.7,a+9.7].some(edge=>d>=edge-.85&&d<edge+.25))
        c={...neutral,z:-1,crawl:near(4),climb:near(3),jump:jump&&!p.air,balance:Math.abs(p.balance)>.56?-Math.sign(p.balance):0}
      }

      previous=d
      human.tick(c);c={...c,jump:false}
      assert(!p.down && !p.broken,JSON.stringify(p))
    }
    assert(retry && p.finished,JSON.stringify(p));human.dispose()
  }
  console.log('PASS digital control at 15 Hz, repeated obstacle groups and second pool respawn')
  for(const seed of [0,1,7,44,2026,999999]) race(track(seed),'solo',3)
  race(track(35),'coop',4)
  const course=raisedCourse
  const cpu=make('solo',course,true,1.08)
  for(let i=0;i<60;i++) cpu.tick(bot(cpu.pose,course))
  assert(cpu.pose.x>.25,'AI should keep its own start lane');cpu.dispose()
  for(const mode of ['solo','coop','beer']){
    const human=make(mode,raisedCourse,true),p=human.pose
    let previous=-1,under=false
    for(let i=0;i<1600&&!p.finished&&!p.out;i++){
      const d=-p.z
      human.tick({...neutral,z:-1,crawl:d>43&&d<48,climb:d>=32&&d<36.4,
        jump:[52,57,62].some(t=>previous<t&&d>=t),balance:Math.abs(p.balance)>.56?-Math.sign(p.balance):0})
      if(d>48&&d<49){assert(p.crawl);under=true}
      previous=d
    }
    assert(under && p.finished && !p.broken,JSON.stringify(p));human.dispose()
  }
  console.log('PASS digital controls in all race modes, ceiling clearance')
  const raised=make('solo',{...course,checks:[0,34]})
  for(let i=0;i<1200&&-raised.pose.z<52;i++) raised.tick(bot(raised.pose,course))
  for(let i=0;i<120&&-raised.pose.z>=52;i++) raised.tick({...neutral,z:-1})
  assert.equal(raised.pose.z,-34);assert(Math.abs(raised.pose.y-1.1)<.01)
  raised.dispose();console.log('PASS raised checkpoint')
  for(const eliminate of [false,true]){
    const w=make('solo',course,eliminate),p=w.pose
    for(let i=0;i<1800&&-p.z<52;i++) w.tick(bot(p,course))
    assert(-p.z>=52)
    for(let i=0;i<80&&!p.out&&-p.z>=52;i++) w.tick({...neutral,z:-1})
    assert.equal(p.out,eliminate)
    if(!eliminate){assert.equal(p.z,-51);assert(Math.abs(p.y)<.05)}
    console.log('PASS water',eliminate?'eliminate':'checkpoint');w.dispose()
  }
  const hit=make('solo',course)
  for(let i=0;i<1100&&!hit.pose.down;i++) hit.tick({...bot(hit.pose,course),climb:false})
  assert(hit.pose.down && -hit.pose.z>35 && -hit.pose.z<36,JSON.stringify(hit.pose))
  run(hit,60); const rig=hit.frame().rig
  assert.equal(rig.length,77);assert(rig.every(Number.isFinite)); assert(rig[1]>1.05 && rig[1]<2.1,rig[1])
  for(let i=0;i<11;i++) assert(Math.abs(Math.hypot(...rig.slice(i*7+3,i*7+7))-1)<.01)
  for(let i=0;i<6&&hit.pose.down;i++){hit.tick({...neutral,rise:true});run(hit,5)}
  assert(!hit.pose.down && !hit.pose.getup && hit.frame().rig.length===0)
  for(let i=0;i<1200&&!hit.pose.finished;i++)hit.tick(bot(hit.pose,course))
  assert(hit.pose.finished,JSON.stringify(hit.pose));hit.dispose();console.log('PASS wall impact, ragdoll, recovery, finish')
  const slip=make('solo',course)
  for(let i=0;i<500&&!slip.pose.down;i++)slip.tick({...neutral,z:-1,balance:-1})
  assert(slip.pose.down);slip.dispose();console.log('PASS loss of balance')
  const beer=make('beer',course)
  const initial=beer.frame().bottles
  assert.equal(initial.length,168)
  for(let i=0;i<24;i++){
    const [x,y,z,qx,qy,qz,qw]=initial.slice(i*7,i*7+7)
    assert(Math.abs(x)<.32 && Math.abs(z+.47)<.22 && Math.abs(y-1.04)<.1)
    assert(Math.abs(Math.hypot(qx,qy,qz,qw)-1)<.01)
  }
  run(beer,30,{z:-1});assert(!beer.pose.broken)
  const moving=beer.frame().bottles
  assert(moving.some((n,i)=>i%7===2&&Math.abs(n-initial[i]-beer.pose.z)>.002))
  for(let i=0;i<120&&!beer.pose.down;i++)beer.tick({...neutral,z:-1,balance:1})
  assert(beer.pose.down && !beer.pose.broken)
  run(beer,85)
  const broken=beer.frame().bottles.filter((n,i)=>i%7===1&&n===-100).length
  assert(broken>0 && broken===beer.pose.broken)
  assert(beer.frame().bottles.every((n,i)=>i%7!==1||n<.55))
  console.log('PASS beer dynamics, impact, broken',broken);beer.dispose()
  race(track(211),'beer',3)
} finally {await v.close()}
