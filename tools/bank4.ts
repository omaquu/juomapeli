/// <reference types="node" />
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { PhysicsTrack } from '../src/core/PhysicsTrack'
import { PhysicsSimulation } from '../src/core/PhysicsSimulation'
import { track } from '../src/world/TrackPlan'
import { decode, encode, layout } from '../src/maps/Blueprint'
import { house } from '../src/maps/Library'
import { bot } from '../src/modes/Bot'
import { idle } from '../src/modes/BaseMode'
import { trailFaces } from '../src/world/TrailSkin'
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
await R.init()
for(const kind of [8,9,10]){
 const plan={name:'Pengertesti',seed:42,parts:[{kind,id:1,gap:5,offset:0}]}
 for(const offset of [-32,0,32]){
  const p={...plan,parts:[{...plan.parts[0],offset}]};assert.deepEqual(decode(encode(p)),p)
 }
 const course=track(42,plan), start=layout(plan).items[0].start, ground=new PhysicsTrack(course)
 if(kind===10){
  for(const path of ['direct','jump','bot']){
   const run=new PhysicsSimulation({mode:'solo',spawnX:0,course,eliminate:false}),p=run.pose
   let slow=10,low=1,takeoff=false,top=0,atPit=0
   for(let i=0;i<500&&-p.z<start+5;i++){
    const jump=path==='jump'&&!takeoff&&-p.z>start+1.25
    if(jump)takeoff=true
    run.tick(path==='bot'?bot(p,course):{...idle,z:-1,jump})
    if(-p.z<start)continue
    if(Math.abs(-p.z-start-3)<.1)atPit=p.x
    slow=Math.min(slow,p.speed);low=Math.min(low,p.y);top=Math.max(top,p.y)
   }
   console.log(path,{slow,low,top,atPit})
   assert(-p.z>=start+5&&!p.down)
   if(path==='direct')assert(slow<4&&low<-.25)
   else assert(low>-.05&&(path==='jump'?top>.75:atPit>1.3))
   run.dispose()
  }
 }
 const slope=ground.floor(3,-start-7)-ground.floor(-3,-start-7)
 if(kind!==10)assert(slope*(kind===8?1:-1)>1)
 else assert(ground.floor(0,-start-3)<-.23)
 const mesh=new Mesh(trailFaces(course.boxes[1]),new MeshBasicMaterial())
 let maxError=0
 for(let i=0;i<80;i++){
  const x=-3.6+7.2*((i*17)%80)/80,z=-start-.06-i*(course.boxes[1].d-.1)/80
  const hit=new Raycaster(new Vector3(x,4,z),new Vector3(0,-1,0)).intersectObject(mesh).at(-1)!
  maxError=Math.max(maxError,Math.abs(hit.point.y-ground.floor(x,z)))
 }
 mesh.geometry.dispose();mesh.material.dispose()
 console.log('mesh vs Rapier',kind,maxError);assert(maxError<.001)
 for(const x of [-3.6,0,3.6])for(const offset of [0,course.boxes[1].d])for(const h of [-.02,.02])assert(Math.abs(ground.floor(x,-start-offset+h))<.015)
 for(const correct of [false,true]){
  const sim=new PhysicsSimulation({mode:'solo',spawnX:0,course,eliminate:false,rhythm:true,nonce:11})
  const p=sim.pose
  let peak=0,min=0,air=0,gap=0,x=0,balance=0
  for(let n=0;n<800&&!p.down&&!p.finished;n++){
   if(!(n%4))balance=correct&&Math.abs(p.balance)>.2?-Math.sign(p.balance):0
   sim.tick({...idle,z:-1,balance})
   if(p.down)break
   if(p.air)air++
   else gap=Math.max(gap,Math.abs(p.y-ground.floor(p.x,p.z)))
   peak=Math.max(peak,Math.abs(p.balance));min=Math.min(p.y,min);x=p.x
  }
  console.log({kind,correct,peak,min,x,gap,air,finished:p.finished,down:p.down})
  if(correct)assert(p.finished&&peak<.6)
  if(kind===10)assert(min<-.18&&peak>.06)
  else if(!correct){
   assert(x*(kind===8?-1:1)>.25&&peak>.68&&p.down)
   for(let n=0;n<600&&!p.finished;n++)sim.tick({...idle,z:-1,rise:n%4===0,balance:Math.abs(p.balance)>.2?-Math.sign(p.balance):0})
   assert(p.finished,'recovery on a bank')
  }
  assert(gap<.02&&air===0)
  sim.dispose()
 }
 ground.world.free()
}
for(const code of house){
 const plan=decode(code),course=track(plan.seed,plan)
 const parts=course.boxes.filter(b=>b.terrain)
 assert(parts.some(b=>b.terrain==='holes')&&parts.some(b=>b.terrain!=='holes'))
 for(const [i,mode] of (['solo','coop','beer','bags','paper'] as const).entries()){
  const sim=new PhysicsSimulation({mode,spawnX:1.08,course,eliminate:true,weather:(['clear','rain','storm','snow','wind'] as const)[i]})
  const p=sim.pose;let c=idle,falls=0,lean=0
  for(let n=0;n<course.finish*30&&!p.out&&!p.finished;n++){
   if(n%(i+2)===0)c=bot(p,course)
   const down=p.down
   sim.tick(c);c={...c,jump:false,rise:false,boost:false}
   if(!down&&p.down)falls++
   if(parts.some(b=>Math.abs(p.z-b.z)<b.d/2))lean=Math.max(lean,Math.abs(p.balance))
  }
  console.log(plan.name,mode,course.finish,parts.length,falls,lean,p.time,p.finished)
  assert(p.finished&&!falls&&lean<.8,JSON.stringify(p));sim.dispose()
 }
}
