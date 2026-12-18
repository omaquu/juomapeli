import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import {Derby} from '../src/festival/crashCar/Derby'
import {course,height,start} from '../src/festival/crashCar/Layout'
import {props} from '../src/maps/Fields'
await R.init()
for(const kind of props){
 const map=course({use:'derby',radius:32,dots:[{x:0,z:10,kind}]},'clear',0)
 assert(height(map.radius,0,0)<height(map.radius,0,24)-1)
 const d=new Derby(map,6)
 for(let t=0;t<270;t++)d.tick([1,0,0,0,0,0])
 const a=d.cars[0]
 console.log(kind,a.drive.pos,a.hp)
 assert(a.drive.pos.z>10 && a.drive.pos.z<15 && a.hp<100)
 assert.equal(d.cars[1].hp,100)
 d.world.free()
}
for(const radius of [22,32,55]){
 const map=course({use:'derby',radius},'clear',0)
 const d=new Derby(map,1)
 for(let t=0;t<6000&&!d.done;t++){
  d.tick([1]);const frame=d.frame();assert(frame.every(Number.isFinite)&&frame.length<=4096)
  for(const a of d.cars)assert(Math.hypot(a.drive.pos.x,a.drive.pos.z)<radius && a.drive.pos.y>-8)
 }
 assert(d.done);assert(d.cars.some(a=>a.dealt>0));assert(d.cars[0].hp<100)
 console.log(radius,d.seconds,d.results(),d.cars.map(c=>[c.hp,c.dealt]))
 d.world.free()
}
const idle=new Derby(course(undefined,'clear',7),6)
for(let i=0;i<60*28;i++)idle.tick([0,0,0,0,0,0])
assert(idle.cars.every(a=>a.hp<100),'Osuma-aikarajan ylitys vaurioittaa autoa')
idle.world.free()

// Peilikuvana annettu ohjaus, peruutus ja aika-ajoitus.
function straight(keys:number){
 const d=new Derby(course({use:'derby',radius:55},'clear',0),6)
 for(let t=0;t<205;t++)d.tick([keys,0,0,0,0,0])
 const car=d.cars[0],x=car.drive.pos.x,z=car.drive.pos.z
 d.world.free();return {x,z}
}
const left=straight(5),right=straight(9),reverse=straight(2)
assert(left.x<-1&&right.x>1&&reverse.z>44)
for(const i of [1,2,3,4,5]){
 const d=new Derby(course({use:'derby',radius:22},'snow',i),6)
 const inputs=Array(6).fill(0);inputs[i]=-1
 d.tick(inputs);assert.equal(d.results()[i].points,0)
 assert.equal(d.results()[i].detail,'Poistui');d.world.free()
}
const duel=new Derby(course({use:'derby',radius:32},'clear',0),6)
for(let i=0;i<320;i++)duel.tick([1,0,0,1,0,0])
console.log('keulakolari',duel.cars.map(c=>[c.hp,c.dealt]))
assert(duel.cars[0].dealt===100-duel.cars[3].hp&&duel.cars[0].dealt>0)
assert(duel.cars[3].dealt===100-duel.cars[0].hp&&duel.cars[3].dealt>0)
duel.world.free()
// Äärirajalle piirretty aita ei työnnä pitkää avolavaa lähdössä.
const edge=course({use:'derby',radius:22,dots:[{x:11.4,z:6.6,kind:'fence'}]},'clear',1)
const ready=new Derby(edge,6),spawn=start(edge,1)
for(let i=0;i<118;i++)ready.tick([0,0,0,0,0,0])
const pos=ready.cars[1].drive.pos
assert(Math.hypot(pos.x-spawn.x,pos.z-spawn.z)<.01)
ready.world.free()
