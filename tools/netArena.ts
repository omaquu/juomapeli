/// <reference types="node" />
import assert from 'node:assert/strict'
import {allowed,compressed,DerbyChannel,legalSignal} from '../src/network/DerbyChannel'
import {valid} from '../src/network/Protocol'
import {initial} from '../src/core/Types'
const ids=['a','b','c'],people=new Map(ids.map(id=>[id,{id,name:id,look:initial}]))
const race={mode:'arena',round:2,ids,meet:{event:'derby'}} as any
const results:any[]=[]
const link=ids.map((id,i)=>new DerbyChannel({me:people.get(id),race,people,signal:(v:any)=>{
 assert(allowed(race,id,v));assert(valid({id,t:'derby',v,round:2}));link.forEach((c,j)=>{if(j!==i)c.accept(id,v)})
}} as any,v=>results.push(v)))
link[1].input(13);assert.equal(link[0].read(1),13)
const values=Array.from({length:4096},(_,i)=>Math.sin(i))
link[0].publish(values);assert.deepEqual(link[2].latest(),values.map(Math.fround))
assert(!allowed(race,'c',{state:compressed(values)}));assert(!legalSignal({keys:65536}))
assert(!legalSignal({scores:[{points:NaN,detail:'?'}]}));assert.throws(()=>compressed([...values,1]))
people.delete('c');assert.equal(link[0].read(2),-1)
const scores=ids.map((id,i)=>({points:i,detail:id}));link[0].results(scores);link[0].results(scores)
assert.deepEqual(results,[scores,scores,scores]);console.log('PASS 3 participants, 4096 floats, authoritative results, disconnect, input validation')
