import R from '@dimforge/rapier3d-compat'
import { PhysicsSimulation } from '../src/core/PhysicsSimulation'
import {track} from '../src/world/TrackPlan'
import {recipe,decode,encode,layout} from '../src/maps/Blueprint'
import {bot} from '../src/modes/Bot'
import assert from 'node:assert/strict'
await R.init()
let n=0
for(const seed of [42,134,784])for(const mode of ['bags','paper','solo','beer','coop'] as const)for(const weather of ['clear','wind','rain','storm','snow'] as const){
 const plan=recipe(seed,seed===784?40:16)
 const course=track(seed,decode(encode(plan))), sim=new PhysicsSimulation({mode,course,weather,eliminate:false,spawnX:0})
 let peak=0
 for(let t=0;t<course.finish*32&&!sim.pose.finished;t++){
  const c=bot(sim.pose,course);sim.tick(c);peak=Math.max(peak,sim.pose.damp??0)
 }
 assert(sim.pose.finished,JSON.stringify({seed,weather,mode,pose:sim.pose}));if(mode==='paper')assert(peak>0);sim.dispose();n++
}
console.log('weather and obstacle race finishes:',n)