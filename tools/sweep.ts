import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {track} from '../src/world/TrackPlan'
const variants=new Set<string>()
for(let i=0;i<256;i++){
 const t=track(i);assert.deepEqual(track(i),t);variants.add(JSON.stringify(t));
 for(let d=0;d<=t.finish;d+=.125){
  const x=t.path[Math.round(d)]
  const surfaces=t.boxes.filter(b=>b.kind!=='crawl'&&Math.abs(x-b.x)<b.w/2-.35&&Math.abs(-d-b.z-b.h*Math.sin(b.rx||0)/2)<=b.d*Math.cos(b.rx||0)/2+.001)
  if(!t.waters!.some(([a,b])=>d>=a&&d<=b))assert(surfaces.length,`${i} at ${d}`)
 }
 const rafts=t.boxes.filter(b=>b.kind==='raft');assert.equal(rafts.length,2*t.waters!.length);assert(Math.abs(rafts[1].x-rafts[0].x)<4.5)
}
assert.equal(variants.size,256);console.log('256 track seeds:',createHash('sha256').update([...variants].join()).digest('hex'))