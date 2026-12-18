import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import {track} from '../src/world/TrackPlan'
import {recipe,layout,encode,decode,type Plan} from '../src/maps/Blueprint'
import {props} from '../src/maps/Fields'
import {PhysicsSimulation} from '../src/core/PhysicsSimulation'
import {PhysicsTrack} from '../src/core/PhysicsTrack'
import {bot} from '../src/modes/Bot'
import {center} from '../src/world/CheckpointSystem'
import {idle} from '../src/modes/BaseMode'
import type {Course,Mode} from '../src/core/Types'
await R.init()
const map:Plan={...recipe(17),use:'track',view:'lake',season:'autumn',checks:[5.6,20,110],
 parts:[6,0,1,2,3,4,5,6].map((kind,i)=>({kind,id:i+1,gap:i?7:13,offset:i%2?6:-6})),
 dots:props.map((kind,i)=>({kind,x:i%3===0?0:i%3===1?1.5:-1.5,z:-[9.5,15,21,30,55,110][i]}))}
const c=track(17,map), {items}=layout(map)
assert.equal(c.field?.season,'autumn');assert(c.checks.includes(5.6));assert(c.checks.includes(20))
assert.deepEqual(track(17,structuredClone(map)),c)
assert.deepEqual(track(17,decode(encode(map))),c)
const boxes=c.boxes.filter(b=>b.kind==='prop');assert.equal(boxes.length,6)
assert(Math.abs(boxes[0].x-center(c,9.5))<1e-6)
const wrong=track(17,{...map,use:'hunt'});assert(!wrong.boxes.some(b=>b.kind==='prop'));assert.equal(wrong.field?.view,'lake')
function validate(co:Course){
 const phys=new PhysicsTrack(co)
 for(const d of co.checks){
  const x=center(co,d);assert.equal(phys.floor(x,-d).toFixed(2).replace('-',''),'0.00');assert(!co.waters?.some(([a,b])=>d>=a&&d<=b))
 }
 for(const b of co.boxes.filter(b=>b.kind==='prop'))assert(Math.abs(phys.floor(b.x,b.z)-(b.y+b.h/2))<.001)
 phys.world.free()
}
validate(c)
const pitProps=track(17,{...map,dots:[{kind:'rock',x:1.8,z:-35.5}]})
validate(pitProps)
const rock=pitProps.boxes.find(b=>b.kind==='prop')!
assert.equal(rock.z,-35.5);assert(Math.abs(rock.y-rock.h/2+.18)<.001)
for(const kind of props){
 const course=track(42,{...map,checks:[],parts:[{kind:6,id:1,gap:12,offset:0}],dots:[{kind,x:0,z:-8}]})
 const sim=new PhysicsSimulation({mode:'solo',course,spawnX:0,eliminate:false})
 for(let tick=0;tick<200&&!sim.pose.down;tick++)sim.tick({...idle,z:-1})
 const box=course.boxes.find(b=>b.kind==='prop')!
 // The runner sweep and the first articulated pelvis solve happen in one tick.
 // Check the capsule's final contact at the saved pre-ragdoll root, not the hip.
 const contact=Reflect.get(sim,'safe') as {z:number}
 assert(sim.pose.down&&Math.abs(contact.z-box.z-box.d/2-.272)<.01,`törmäys: ${kind}`)
 assert(sim.frame().rig.length===77 && sim.pose.z>=box.z+box.d/2,`lantio esteen sisällä: ${kind}`)
 console.log(kind,'contact',contact.z,'hip',sim.pose.z)
 sim.dispose()
}
console.log('Kaikki kuusi estettä pysäyttävät juoksijan')
const bad=track(17,{...map,checks:items.map(i=>i.start+1),dots:Array.from({length:128},(_,i)=>({kind:props[i%props.length],x:0,z:-items[6].start-2}))})
validate(bad);console.log('Turvaetäisyydet / päällekkäiset pisteet',bad.field?.dots?.length)
const area=new PhysicsTrack(c), mud=items[1]
let last=0, min=0
for(let d=mud.start-.1;d<mud.end+.1;d+=.05){const h=area.floor(center(c,d),-d);assert(Math.abs(h-last)<.02);min=Math.min(h,min);last=h}
area.world.free();assert(min<-.14);console.log('Mutakuopan syvyys',min)
function run(course:Course,mode:Mode,miss=false){
 const sim=new PhysicsSimulation({mode,course,spawnX:-1,eliminate:!miss}),p=sim.pose
 let input={...idle},low=0,back=0,falls=0
 for(let n=0;n<course.finish*38+1200&&!p.finished&&!p.out;n++){
  if(n%4===0)input=bot(p,course)
  const z=p.z,down=p.down
  sim.tick({...input,jump:input.jump&&(!miss||back>0)})
  input={...input,jump:false,rise:false,boost:false}
  if(p.mud)low=Math.min(low,p.y);if(p.down&&!down)falls++
  if(p.z-z>1){back++;assert(course.checks.some(d=>Math.abs(p.z+d)<.1))}
 }
 console.log(mode,course.finish,'m',p.time.toFixed(2),'s',falls,'kaatumista',back,'paluuta',p.z.toFixed(1))
 sim.dispose();assert(p.finished&&!p.out&&low<-.1);if(miss)assert.equal(back,1)
}
for(const mode of ['solo','coop','beer','bags','paper'] as const){run(track(42),mode);run(c,mode)}
run(c,'solo',true)
