// Run node tools/route3-editor.mjs first, then node --import tsx tools/route3-replay.ts
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import R from '@dimforge/rapier3d-compat'
import { decode, encode, layout } from '../src/maps/Blueprint'
import { track } from '../src/world/TrackPlan'
import { center } from '../src/world/CheckpointSystem'
import { PhysicsSimulation } from '../src/core/PhysicsSimulation'
import { bot } from '../src/modes/Bot'
import type { Controls } from '../src/core/Types'
await R.init()
const code = (await readFile('qa/route3-replay.txt','utf8')).trim()
const plan = decode(code)
assert.equal(encode(plan),code)
const course = track(plan.seed,plan)
assert.equal(course.boxes.filter(b=>b.mountain).length,1)
const prop=course.boxes.find(b=>b.prop==='bale')!
assert(Math.abs(prop.x-center(course,-prop.z)-plan.dots![0].x)<.01)
const tape:Controls[]=[], path:number[][]=[]
for(const run of ['digital','replay','cpu']){
 const race=track(plan.seed,decode(code))
 const sim=new PhysicsSimulation({mode:'solo',spawnX:run==='cpu'?1.08:-.92,rhythm:run!=='cpu',nonce:17,eliminate:true,course:race})
 const p=sim.pose
 let max=0,peak=0,hand='',last=-1,steps=0
 const passed=new Set<number>()
 const {items}=layout(plan)
 for(let t=0;t<course.finish*30&&!p.finished&&!p.out;t++){
  const d=-p.z
  if(t%6===0){
   const diff=center(course,d+2)-p.x
   hand=diff<-.56?'A':diff>.56?'D':''
  }
  const beat=p.beat
  const key=beat&&!beat.feedback&&beat.phase>.45?beat.key:undefined
  const controls:Controls=run==='replay'?tape[t]:run==='cpu'?bot(p,race):{
   x:hand==='A'?-1:hand==='D'?1:0,z:-1,jump:key==='Space',tap:key,
   boost:false,rise:false,balance:Math.abs(p.balance)>.3?-Math.sign(p.balance):0,crawl:false,climb:false,
  }
  if(run==='digital')tape.push({...controls})
  sim.tick(controls)
  assert(!p.down)
  const values=[p.x,p.y,p.z,p.yaw,p.balance,p.time]
  if(run==='digital')path.push(values)
  if(run==='replay')assert.deepEqual(values,path[t])
  if(p.climbing?.mountain)steps=Math.max(steps,p.climbing.step)
  peak=Math.max(peak,p.y);max=Math.max(max,Math.abs(p.x-center(race,-p.z)))
  assert(-p.z>last-.005);last=-p.z
  for(const a of items)if(-p.z>=a.start&&-p.z<=a.end&&Math.abs(p.x-a.offset*.25)<1.5)passed.add(a.id)
 }
 console.log(run,{finished:p.finished,time:p.time,max,peak,steps,passed:passed.size})
 assert(p.finished&&max<3.7&&peak>=3&&passed.size===items.length)
 if(run!=='cpu')assert.equal(steps,8)
 sim.dispose()
}
