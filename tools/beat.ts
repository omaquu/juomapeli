// node --import tsx tools/beat.ts — Rapier, no dev server or game clock needed.
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { PhysicsSimulation } from '../src/core/PhysicsSimulation'
import { idle } from '../src/modes/BaseMode'
import { track } from '../src/world/TrackPlan'
import type { Setup, Controls } from '../src/core/Types'
await R.init()
function make(kinds: number[], settings: Partial<Setup> = {}) {
  const parts = kinds.map((kind, i) => ({ kind, id: i+1, gap: 5, offset: 0 }))
  const course = track(42, {seed:42,name:'Tahti',parts})
  return new PhysicsSimulation({mode:'solo',course,spawnX:0,eliminate:false,rhythm:true,nonce:42,...settings})
}
function run(s:PhysicsSimulation,n:number, c:Partial<Controls>={}) {
  for(let i=0;i<n;i++) s.tick({...idle,...c})
}
for(const mode of ['solo','coop'] as const){
  const s=make([6],{mode}), p=s.pose
  run(s,1,{mouse:0.6});assert(p.balance>.15, 'Mouse right changes lean')
  run(s,1,{mouse:-0.6});assert(Math.abs(p.balance)<.02)
  run(s,100,{z:-1,balance:1}); assert(p.down && !p.beat)
  run(s,5,{rise:true});run(s,35);assert(!p.down && p.remount!==undefined)
  const first=p.remount; run(s,18,{z:-1});assert(Math.abs(p.remount-first-.3)<.001 && p.speed>0)
  run(s,42);assert.equal(p.remount,undefined)
  s.dispose()
}
const old=make([6],{rhythm:false}), baseline=make([6],{rhythm:false})
run(old,12,{mouse:1});run(baseline,12);assert.deepEqual(old.pose,baseline.pose);old.dispose();baseline.dispose()
console.log('PASS mouse, recovery and remount')

// Read published cues at 15 Hz. Let W go between strokes and tap the signalled key only once.
function react(s:PhysicsSimulation) {
  const p=s.pose, hits:string[]=[], periods:number[]=[]
  let stamp=0, lastPhase=1, pressed=false, z=-1
  for(let i=0;i<2000&&!p.finished&&!p.down;i++){
    const b=p.beat
    let tap:string|undefined
    if(i%4===0){
      z=b?.key==='W'?0:-1
      if(b){
        if(b.phase<lastPhase){periods.push(i-stamp);stamp=i;pressed=false}
        lastPhase=b.phase
        if(!pressed && b.phase>=.46 && b.phase<=.5+b.window){
          pressed=true;tap=b.key;hits.push(tap);z=-1
        }
      } else lastPhase=1
    }
    s.tick({...idle,z,tap,x:tap==='A'?-1:tap==='D'?1:0})
  }
  assert(p.finished&&!p.down,JSON.stringify(p));assert(!p.beat)
  const time=p.time; s.dispose();return {hits,periods,time}
}
const mud=make([0]);run(mud,240,{z:-1})
assert.equal(mud.pose.beat?.key,'W','held W must not clear mud');assert.equal(mud.pose.beat?.combo,0)
assert(-mud.pose.z<13)
const crossed=react(mud);assert(crossed.hits.length>=2)
console.log('PASS mud, held versus timed W',crossed)
for(const mode of ['solo','coop'] as const){
  const wall=make([3],{mode});run(wall,220,{z:-1,climb:true})
  assert(wall.pose.beat && !wall.pose.down && -wall.pose.z<9,'wall requires a rhythm pair')
  const pair=react(wall);assert.deepEqual(pair.hits,['A','D','A','Space'])
  const ice=(nonce:number)=>react(make([1,1],{mode,nonce}))
  const one=ice(42),two=ice(43)
  assert(one.hits.length>=4 && one.hits.every(k=>k==='A'||k==='D'))
  const sequences = new Set([one,two,...Array.from({length:6},(_,i)=>ice(i))].map(x=>x.hits.join('')))
  assert(sequences.size>=3);assert.notDeepEqual(one.periods,two.periods);assert.deepEqual(one,ice(42))
  const slipped=make([1,1],{mode});run(slipped,Math.ceil(one.time*60),{z:-1})
  assert(!slipped.pose.finished,'unanswered ice beats should cost time');slipped.dispose()
  console.log('PASS',mode,'climb, variable ice',pair.hits,[...sequences])
}

const wrong=make([3]);while(!wrong.pose.beat && wrong.pose.time<4)run(wrong,1,{z:-1})
const cue=wrong.pose.beat!
assert(cue)
run(wrong,1,{tap:cue.key==='A'?'D':'A'})
assert.equal(wrong.pose.beat?.feedback,'Väärä näppäin')
run(wrong,28,{tap:cue.key})
assert.equal(wrong.pose.beat?.combo,0,'a missed beat cannot be scored by mashing')
wrong.dispose()
for(const mode of ['solo','coop'] as const){
  for(const weather of ['clear','rain','storm','snow','wind'] as const){
    const water=make([5],{mode,weather})
    for(let i=0;i<300&&!water.pose.soaked;i++)run(water,1,{z:-1})
    assert.equal(water.pose.remount,0);assert(!water.pose.beat)
    for(let i=1;i<=60;i++){
      run(water,1)
      assert(Math.abs(water.pose.remount!-i/60)<.0001)
    }
    run(water,1);assert.equal(water.pose.remount,undefined);water.dispose()
    react(make([0,1,3],{mode,weather}))
  }
}
console.log('PASS missed beat, water remount, quick mixed course across weather')
