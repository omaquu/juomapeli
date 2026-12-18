// node --import tsx tools/crux3.ts
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { PhysicsSimulation } from '../src/core/PhysicsSimulation'
import { idle } from '../src/modes/BaseMode'
import { bot } from '../src/modes/Bot'
import { BeerRunMode } from '../src/modes/BeerRunMode'
import { track } from '../src/world/TrackPlan'
import type { Course, Mode, Controls } from '../src/core/Types'
await R.init()
const modes:Mode[]=['solo','coop','beer','bags','paper']
function crag(mountain=true):Course {
  const h=mountain?3:1.4
  return {path:[],checks:[0],finish:11,water:[-99,-99],boxes:[
    {x:0,y:-.25,z:-2,w:8.6,h:.5,d:12},
    {x:0,y:h/2,z:-11,w:8.6,h,d:6,kind:'climb',mountain}
  ]}
}
const make=(mode:Mode,course:Course,rhythm=true)=>new PhysicsSimulation({mode,course,rhythm,spawnX:0,eliminate:false,nonce:17})
const forward={...idle,z:-1}
{
  const s=make('beer',crag()),p=s.pose
  for(let i=0;i<180&&!p.climbing;i++)s.tick(forward)
  assert(p.climbing)
  const world=new R.World({x:0,y:-9.81,z:0}),crate=new BeerRunMode(world)
  const test=(elevation:number,forward:number)=>{
    const data=new Float32Array(168);crate.write(p,data)
    for(let i=0;i<24;i++){
      assert(Math.abs(data[i*7+1]-p.y-elevation-.026)<.001,'tray height')
      const z=forward+(Math.floor(i/6)-1.5)*.096
      assert(Math.abs(data[i*7+2]-p.z+z)<.001,'tray depth')
    }
  }
  test(1.21,-.39);crate.spill(p,0,0,true);test(1.21,-.39)
  crate.dispose();world.free();s.dispose()
}
for(const mode of modes){
  const course=crag(), s=make(mode,course,false),p=s.pose
  let c:Controls=idle,auto=false
  for(let i=0;i<420&&!p.finished;i++){
    if(i%6===0)c=bot(p,course)
    s.tick(c);auto ||= c.climb && p.y>1.8;c={...c,jump:false,boost:false,rise:false}
  }
  assert(auto&&p.finished&&Math.abs(p.y-3)<.03,mode+JSON.stringify(p));s.dispose()
}
console.log('PASS 10 Hz bot, all loads, 3 m')
{
  const s=make('solo',crag(),false),p=s.pose
  let pressed=false,peak=0
  for(let i=0;i<350&&!p.finished;i++){
    const climb:boolean=!pressed&&p.z<-7.52; pressed ||=climb
    s.tick({...forward,climb});peak=Math.max(peak,p.y)
  }
  assert(p.finished&&peak>=3,'single automatic mantle stopped at '+peak);s.dispose()
}
for(const mode of modes)for(const mountain of [false,true]){
  const s=make(mode,crag(mountain)),p=s.pose
  const keys:string[]=[],heights:number[]=[]
  let peak=0,launch=false
  for(let i=0;i<820&&!p.finished;i++){
    const b=p.beat,k=p.climbing
    const tap=i%4===0&&b&&!b.feedback&&b.phase>=.46&&b.phase<=.5+b.window?b.key:undefined
    if(tap){assert(k);assert.equal(k.step,keys.length);assert.equal(k.hand,tap);keys.push(tap);heights.push(p.y)}
    s.tick({...forward,tap:tap==='Space'?undefined:tap,jump:tap==='Space',x:tap==='A'?-1:tap==='D'?1:0})
    if(p.climbing){
      assert(p.climbing.progress>=0&&p.climbing.progress<=1)
      assert(Math.abs(p.climbing.progress-Math.min(1,p.y/(mountain?3:1.4)))<.005)
      launch ||= p.climbing.step===p.climbing.total&&p.air
    }
    peak=Math.max(peak,p.y)
  }
  assert(p.finished&&!p.climbing&&!p.beat&&launch,JSON.stringify(p))
  assert.equal(keys.join(''),mountain?'ADADADASpace':'ADASpace')
  heights.forEach((y,i)=>{if(i)assert(y>heights[i-1]+.15,JSON.stringify(heights))})
  assert(peak>(mountain?3:1.4)+.07);assert.equal(p.broken,0)
  const saved={...p};s.tick(forward);assert.deepEqual(p,saved)
  console.log(mode,keys.join(' '),heights.map(y=>y.toFixed(2)),peak.toFixed(2),p.time.toFixed(2));s.dispose()
}
const plan=(kinds:number[])=>track(42,{name:'Testi',seed:42,parts:kinds.map((kind,i)=>({kind,id:i+1,gap:5,offset:0}))})
{
  const s=make('bags',plan([7])),p=s.pose
  for(let i=0;i<200&&!p.climbing;i++)s.tick({...forward,jump:i===85})
  assert(p.climbing,'latch after jumping into the face')
  s.tick({...idle,tap:'A'})
  assert.equal(p.beat?.feedback,'Liian aikaisin')
  for(let i=0;i<40;i++)s.tick({...forward,jump:true,climb:true})
  assert.equal(p.climbing?.step,0)
  for(let i=0;i<170&&!p.climbing?.step;i++){
    const b=p.beat
    s.tick({...idle,tap:b&&!b.feedback&&b.phase>.4?'A':undefined})
  }
  assert.equal(p.climbing?.step,1)
  for(let i=0;i<50;i++)s.tick({...idle,z:1})
  assert(!p.climbing&&!p.beat&&p.y<.03)
  for(let i=0;i<220&&!s.pose.climbing;i++)s.tick(forward)
  assert.equal(s.frame().pose.climbing?.step,0)
  s.dispose();console.log('PASS jump approach, early/mash rejection, S release and fresh retry')
}
function play(mode:Mode,kind:number,react=true){
  const s=make(mode,plan([kind])),p=s.pose
  const keys:string[]=[]
  for(let i=0;i<1100&&!p.finished;i++){
    const b=p.beat
    const tap=react&&i%4===0&&b&&!b.feedback&&b.phase>=.46&&b.phase<=.5+b.window?b.key:undefined
    if(tap)keys.push(tap)
    s.tick({...forward,z:b?.key==='W'&&tap!=='W'?0:-1,crawl:kind===4&&p.z<-6&&p.z>-13.5,jump:tap==='Space',tap:tap==='Space'?undefined:tap,x:tap==='D'?1:tap==='A'?-1:0})
    assert(!p.down,JSON.stringify(p))
  }
  assert(p.finished&&!p.beat,JSON.stringify(p));const result={keys:keys.join(''),time:p.time};s.dispose();return result
}
for(const mode of modes){
  for(const kind of [2,4,0,1]){
    const hit=play(mode,kind)
    assert.match(hit.keys,[/^WW+$/,/^[AD]+$/,/^AD/ ,/./,/^Space/][kind])
    if(kind===2||kind===4){const miss=play(mode,kind,false);assert(hit.time+.16<miss.time,JSON.stringify({mode,kind,hit,miss}))}
  }
}
console.log('PASS new footwork and slides improve time, mud W, ice A/D')
for(const mode of modes){
  const c=plan([0,1,2,3,4,7,5]), s=make(mode,c),p=s.pose
  let jumps=0,grips=0,held=idle
  for(let i=0;i<6500&&!p.finished&&!p.out;i++){
    let tap:string|undefined
    if(i%4===0){
      const b=p.beat
      held=bot(p,c)
      if(b){
        if(!b.feedback&&b.phase>=.46&&b.phase<.5+b.window)tap=b.key
        if(b.key==='W')held.z=tap?-1:0
        held.x=tap==='A'?-1:tap==='D'?1:0
        if(tap&&p.climbing)grips++
      }
    }
    if(held.jump)jumps++
    s.tick({...held,tap,jump:held.jump||tap==='Space'})
    held={...held,jump:false,boost:false,rise:false}
  }
  assert(p.finished&&grips===12&&jumps>=3,JSON.stringify({mode,p,grips,jumps}))
  console.log('PASS 15 Hz mixed course',mode,p.time,p.broken);s.dispose()
}
for(const seed of [1,42,2026]){
  const course=track(seed),s=make('solo',course,false),p=s.pose
  let held=idle,peak=0
  for(let i=0;i<course.finish*30&&!p.finished&&!p.out;i++){
    if(i%4===0)held=bot(p,course)
    s.tick(held);held={...held,jump:false,boost:false,rise:false};peak=Math.max(peak,p.y)
  }
  assert(peak>3&&p.finished,JSON.stringify({seed,p}));s.dispose()
  console.log('PASS 15 Hz default bot',seed,p.time,course.finish)
}
