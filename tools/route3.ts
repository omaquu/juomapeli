import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { catalog, decode, encode, layout, limits, recipe } from '../src/maps/Blueprint'
import { props } from '../src/maps/Fields'
import { track } from '../src/world/TrackPlan'
import { house } from '../src/maps/Library'
import { valid } from '../src/network/Protocol'

const legacy = ['K2.AAAqClJhbnRhcmFsbGkAAQgCAAIqBAADSQIABGkDAAWMCgAGrAYAB2wHAAgHCgAJrAYACioEAAuLAwAMSQIADQoJAA6rBQAPawgAEIwG.11252fl',
 'K3.AAAqClJhbnRhcmFsbGkQAAEIAgACKgQAA0kCAARpAwAFjAoABqwGAAdsBwAIBwoACawGAAoqBAALiwMADEkCAA0KCQAOqwUAD2sIABCMBgAAAAUAAP___w.ix3pkj']
for(const code of legacy){
 const plan=decode(code), course=track(42,plan)
 assert.equal(encode(plan),code); assert.equal(course.finish,312); assert.equal(course.path[12],-1)
}
assert.equal(catalog[7]?.name,'Kallio')
assert.equal(catalog[7].size,15)
const custom: ReturnType<typeof recipe>={name:'Ääret',seed:42,parts:[7,5,6,3,7].map((kind,i)=>({kind,id:i+1,gap:5,offset:i%2?32:-32}))}
for(const plan of [custom,{...custom,use:'track' as const}]){
 const code=encode(plan)
 assert.deepEqual(decode(code),plan);assert(valid({t:'pin',id:'aa',code}))
 const course=track(plan.seed,plan)
 assert.equal(course.boxes.filter(b=>b.mountain&&b.kind==='climb'&&b.d===3&&b.y+b.h/2===3).length,2)
 assert.throws(()=>encode({...plan,parts:[{...plan.parts[0],offset:limits.shift+1}]}))
}
const signatures=new Set<string>()
for(const plan of [...house.map(decode),custom,...Array.from({length:256},(_,i)=>recipe(i+1,16))]){
 const course=track(plan.seed,plan),{items}=layout(plan)
 if(plan.parts.length>=16){
  assert.deepEqual(plan.parts.slice(0,7).map(p=>p.kind),[0,1,2,3,4,5,7]);assert.deepEqual(new Set(course.boxes.flatMap(b=>b.prop?[b.prop]:[])),new Set(props))
  assert.deepEqual(course.field?.dots,plan.dots)
  assert(Math.max(...course.path)-Math.min(...course.path)>=9)
 }
 for(const a of items)for(let d=a.start;d<=a.end;d++) assert.equal(course.path[d],a.offset*.25)
 assert(course.path.every((x,i,a)=>!i||Math.abs(x-a[i-1])<=1))
 assert.deepEqual(track(plan.seed,decode(encode(plan))),course)
 if(plan.parts.length===16)signatures.add(JSON.stringify(course.path))
}
assert.equal(signatures.size,256)
console.log('PASS K2/K3, 256 seeds, all props, gap/offset, mountain, replay',createHash('sha256').update([...signatures].join()).digest('hex'))
console.log(house.map(decode).map(p=>[p.name,p.parts.length,p.dots?.length,layout(p).finish]))
