import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import {Derby} from '../src/festival/crashCar/Derby'
import {course,height,start} from '../src/festival/crashCar/Layout'
import {Playback,readFrame} from '../src/festival/crashCar/Frames'
await R.init()
function setup(seed=0,radius=55){
 const d=new Derby(course({use:'derby',radius},'clear',seed),6)
 for(let t=0;t<120;t++)d.tick([])
 return d
}
let worst=0
for(const v of [45,40,31,26])for(let seed=0;seed<12;seed++){
 const d=setup(seed),a=d.cars[0],b=d.cars[3]
 for(const [car,sign] of [[a,1],[b,-1]] as const){
  assert(car.drive.body.isCcdEnabled())
  car.drive.body.setLinvel({x:0,y:0,z:-sign*v},true)
 }
 const limit=(start(d.map,0).spec.length+start(d.map,3).spec.length)/2
 let min=100
 for(let t=0;t<130;t++){
  d.tick([]);min=Math.min(min,a.drive.pos.z-b.drive.pos.z)
  assert(min>0,`Läpiajo ${seed} ${v} m/s`)
  if(a.hits&&t>110)break
 }
 worst=Math.max(worst,limit-min)
 assert(min>limit-.16,`Liian syvä kontakti ${seed} ${v}: ${limit-min}`)
 assert(a.dealt>0&&b.dealt>0,`Ei pisteitä ${seed} ${v}`)
 assert.equal(a.dealt,100-b.hp);assert.equal(b.dealt,100-a.hp)
 assert.equal(a.hits,1);assert.equal(b.hits,1)
 d.world.free()
}
console.log('48 keulakolaria, suurin päällekkäisyys (m)',worst)
// Kylki, eri korkeudet, ylin nopeus ja verkossa pudonneet väliruudut.
let smallest=Infinity
for(let seed=0;seed<12;seed++){
 const d=setup(seed),a=d.cars[0],b=d.cars[1],play=new Playback()
 a.drive.place(0,12,0);b.drive.place(0,0,Math.PI/2)
 const p=a.drive.body.translation();a.drive.body.setTranslation({...p,y:p.y+.8},true)
 a.drive.body.setLinvel({x:0,y:0,z:-45},true)
 let active=false
 // Seurataan ensimmäisen törmäyksen kimmoke, ennen kuin takaa tuleva voi osua uudestaan.
 for(let t=0;t<27;t++){
  d.tick([])
  const frame=d.frame()
  if(t%5===0&&t!==15)play.push(Array.from(Float32Array.from(frame)))
  const [v,z]=play.sample(1/60)!.cars
  smallest=Math.min(smallest,v.z-z.z)
  assert(v.z-z.z>2.23);assert(a.drive.pos.z-b.drive.pos.z>2.23)
  if(a.hits){active=true;assert.equal(a.dealt,100-b.hp);assert.equal(b.dealt,0)}
 }
 assert(active);assert.equal(b.hits,1);assert(b.drive.loose.length===1)
 d.world.free()
}
console.log('12 kylkikolaria, vieraan pienin keskipisteväli (m)',smallest)
// Vaurio vaikuttaa kiihtyvyyteen ja ohjaukseen ilman HP-eroa.
const intact=setup(),broken=setup()
broken.cars[0].drive.detach(-.8,-1.45)
for(let i=0;i<80;i++){intact.tick([1]);broken.tick([1])}
const bad=broken.cars[0].drive,good=intact.cars[0].drive
assert(bad.speed<good.speed*.8);assert(Math.abs(bad.yaw)>.02)
assert.equal(bad.lost,1)
console.log('Ehjä vs. 3 pyörää m/s',good.speed,bad.speed,'puolto rad',bad.yaw)
const net=readFrame(Array.from(Float32Array.from(broken.frame()))).cars[0]
assert.equal(net.lost,1);assert.equal(net.wheels[0].slot,0)
assert(net.wheels[0].p.distanceTo(bad.loose[0].body.translation())<.04)
intact.world.free();broken.world.free()
// R: ei korjausta, ei liukua autojen läpi, ei lähtöä varattuun ruutuun.
const reset=setup(),me=reset.cars[0],rival=reset.cars[1],play=new Playback()
me.drive.place(0,0,0);me.hp=70;me.drive.detach(.65,1.4)
rival.drive.place(0,reset.map.radius-me.drive.spec.length/2-.65,0)
const before=me.drive.epoch
for(let i=0;i<59;i++)reset.tick([32]);assert.equal(me.drive.epoch,before)
play.push(reset.frame());play.sample(0)
reset.tick([32]);reset.tick([32]);play.push(reset.frame())
assert.equal(play.sample(1/60)!.cars[0].epoch,before)
assert.equal(play.sample(1/60)!.cars[0].epoch,before+1)
assert(me.drive.pos.distanceTo(rival.drive.pos)>6);assert.equal(me.hp,70);assert.equal(me.drive.loose.length,1)
me.drive.body.setTranslation({x:70,y:0,z:0},true);reset.tick([])
assert.equal(me.drive.epoch,before+2);assert(me.drive.pos.length()<55)
console.log('Palautus ja ulosajo',me.drive.pos,me.hp)
reset.world.free()
// Molemminpuolinen romutus sekä rajattu vahinko ja pisteet vain kerran.
const ko=setup(),a=ko.cars[0],b=ko.cars[3]
a.hp=11;b.hp=13
a.drive.place(0,7,0);b.drive.place(0,-7,Math.PI)
for(let t=0;t<100;t++)ko.tick([1,0,0,1])
for(const [i,dmg] of [[0,13],[3,11]]){
 const result=ko.results()[i],shown=readFrame(ko.frame()).cars[i]
 assert.equal(result.points,dmg+25);assert.equal(shown.score,result.points)
 assert.equal(shown.kos,1);assert.equal(shown.strikes,1);assert.equal(shown.hp,0)
 assert(result.detail.includes(`Vahinko ${dmg}`));assert(result.detail.includes('Romutukset 1'))
}
console.log('Yhteisromutus',ko.results()[0],ko.results()[3]);ko.world.free()
