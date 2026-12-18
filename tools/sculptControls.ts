/// <reference types="node" />
import assert from 'node:assert/strict'
import {initial} from '../src/core/Types'
import {validLook,sanitize,options,type Catalog} from '../src/customization/LookData'
const c=Object.fromEntries(options.map(k=>[k,Array(200).fill('ok')])) as unknown as Catalog
for(const key of ['biceps','wrist','faceLength','chinSharpness','chestLeft','chestRight']){
 const look={...initial,[key]:.83};assert(validLook(look),key);assert.equal(Reflect.get(sanitize(look,c),key),.83);assert.equal(Reflect.get(sanitize(initial,c),key),0);const max=key==='chestLeft'||key==='chestRight'?2:1
 assert(validLook({...initial,[key]:max}));assert(!validLook({...initial,[key]:max+.01}));assert(!validLook({...initial,[key]:-1.01}))
 assert.equal(Reflect.get(sanitize({...initial,[key]:3},c),key),max)
}
for(const key of ['upperTightness','lowerTightness','sockTightness'] as const){
 assert.equal(sanitize(initial,c)[key],.5)
 for(const val of [0,.28,.5,1]){
  const look={...initial,[key]:val};assert(validLook(look));assert.equal(sanitize(look,c)[key],val)
 }
 for(const val of [-1,1.001,NaN,Infinity,'0.5'])assert(!validLook({...initial,[key]:val}))
}
console.log('PASS signed shape, garment pressure limits and old-profile defaults')