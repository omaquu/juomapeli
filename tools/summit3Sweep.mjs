// node --import tsx tools/summit3Sweep.mjs
import R from '@dimforge/rapier3d-compat'
import assert from 'node:assert/strict'
import {Rigging} from '../src/festival/summit/Rigging.ts'
import {Ascent} from '../src/festival/summit/Ascent.ts'
import {hoistResult,route,hook,crane} from '../src/festival/summit/Rules.ts'
await R.init()
let caught=0,distinct=new Set()
for(let seed=0;seed<200;seed++){
  const game=new Ascent(seed)
  assert.deepEqual(game.path,route(seed));distinct.add(JSON.stringify(game.path))
  for(let n=0;n<1000&&!game.done;n++){
    const active=game.motion==='rest'||game.ready
    if(game.ready)caught++
    const key=game.motion==='rest'&&game.next.jump?'Space':game.step%2?'KeyD':'KeyA'
    game.advance(1/15,new Set(active?[key]:[]))
  }
  assert(game.success&&!game.slips)
}
assert.equal(caught,800);assert.equal(distinct.size,200)
const timeout=new Ascent(1)
for(let i=0;i<700;i++)timeout.advance(.1,new Set())
assert(timeout.done&&!timeout.success&&!timeout.result().points)
console.log({routes:distinct.size,caught,timeout:timeout.result()})
function run(seed,weather,hz,steer){
  const rig=new Rigging({seed,weather})
  let old=0,peak=0,stretch=0
  for(let n=0;n<66*hz&&!rig.state.done;n++){
    const start=rig.state, vx=(start.x-old)*hz
    old=start.x
    const drift=start.x*4+vx*1.7+start.wind*.235
    const s=rig.advance({dt:1/hz,pull:steer==='idle'?0:1,brake:false,steer:steer==='auto'?Math.abs(drift)>1.65?-Math.sign(drift):0:steer==='idle'?0:steer})
    peak=Math.max(peak,Math.abs(s.x));stretch=Math.max(stretch,Math.hypot(s.x-hook*Math.sin(s.angle),crane-s.y-hook*Math.cos(s.angle))-s.rope)
    assert(Number.isFinite(s.y)&&Math.abs(s.x)<1.86)
  }
  const s=rig.state
  assert(s.done);const mark=hoistResult(s)
  assert(mark.points>=0&&Number.isFinite(mark.points))
  rig.dispose();return {...s,peak,stretch,mark}
}
const base=run(7,'clear',30,0),idle=run(7,'clear',30,'idle'),bad=run(7,'clear',30,1)
// Peaks are sampled once per render frame, not once per solver step.
const state=({peak,stretch,...s})=>s
const fast=run(7,'clear',144,0)
assert.deepEqual(state(base),state(fast));assert(Math.abs(base.peak-fast.peak)<.002)
assert(!idle.success&&idle.time===60&&idle.mark.points===0)
assert(bad.broken>0&&bad.wallHits&&bad.climberHits)
console.log({base,bad,idle})
const rows=[]
for(const w of ['clear','wind','storm','rain','snow'])for(let i=0;i<8;i++)rows.push(run(i*783,w,10,'auto'))
console.log({skilled:rows.filter(r=>r.success).length,total:rows.length,maxBroken:Math.max(...rows.map(r=>r.broken)),peak:Math.max(...rows.map(r=>r.peak)),stretch:Math.max(...rows.map(r=>r.stretch))})
assert(rows.every(r=>r.success))
