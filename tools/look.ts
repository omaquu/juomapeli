/// <reference types="node" />
import assert from 'node:assert/strict'
import {initial} from '../src/core/Types'
import {valid} from '../src/network/Protocol'
import {validLook,sanitize,options,type Catalog} from '../src/customization/LookData'
const cuts=Object.fromEntries(options.map(k=>[k,['a','b','c','d','e']])) as unknown as Catalog
assert.equal(sanitize({outfit:3},cuts).bottom,3)
assert.equal(sanitize({outfit:3,bottom:0},cuts).bottom,0)
assert.equal(sanitize({outfit:55},cuts).bottom,0)
const hello = (look:any)=>valid({t:'hello',p:{id:'local',name:'Pihla',look}})
assert(hello(initial));assert(hello({...initial,hair:199,bottom:9,cheeks:-1,legColor:'#12bbaA',motion:0,belly:1,makeup:3}))
for(const bad of [{hair:200},{kitMask:-1},{belly:Infinity},{cheeks:1.02},{headSize:NaN},{eyeDepth:-1},{motion:'1'},{outfit:1.5},{patternBottom:80},{accent:'#bbb'},{lipColor:['#112233']},{legColor:undefined},{body:'other'},{hat:null},{__extra:1}]){
  assert(!validLook({...initial,...bad} as any));assert(!hello({...initial,...bad}))
}
console.log('PASS legacy and extended Looks, invalid fields rejected')