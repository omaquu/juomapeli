/// <reference types="node" />
import assert from 'node:assert/strict'
import {MapShelf,validMaps,forSport} from '../src/festival/MapSet'
import {round,schedule,type Meet} from '../src/festival/Schedule'
import {home,valid} from '../src/network/Protocol'
import {encode,decode,recipe} from '../src/maps/Blueprint'
let selected=encode(recipe(173));const shelf=new MapShelf(()=>selected);shelf.update()
for(const use of ['crate','derby','hunt'] as const){
 selected=encode({...recipe(712),use,season:'winter',weather:'snow',view:'fell',radius:use==='crate'?14:30,controls:use==='hunt'?[{x:2,z:5},{x:8,z:-10}]:undefined,dots:[{x:1,z:-3,kind:'tires'}]});shelf.update()
 assert.equal(decode(selected).use,use)
}
const maps=shelf.mapsForCup();assert(validMaps(maps));assert(!validMaps({...maps,crate:maps.derby}))
assert.equal(Object.keys(maps).length,4)
let r={...home(),ids:['p1','p2'],maps} as ReturnType<typeof home>
for(const event of schedule){
 const m:Meet={event,cup:true,entrants:['p1','p2'],totals:[0,0],start:0,done:[],weather:r.meet?.weather??'rain',drink:false}
 r=round(r,m);assert.equal(r.map,maps[forSport(event)]);assert(valid({t:'race',race:r}));assert.equal(r.meet!.weather,forSport(event)==='track'?'rain':'snow')
}
console.log('PASS 4 map slots in one cup, correct map + weather for',schedule.length,'disciplines')
