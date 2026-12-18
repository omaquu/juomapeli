import R from '@dimforge/rapier3d-compat'
import {Contacts} from './Contacts'
import {writeFrame,points} from './Frames'
import {Drive} from './Drive'
import {Bot} from './Bot'
import {DT,HIT_TIME,COUNT,READY,DURATION,WALLS,bowl,height,size,start,wall,type Layout} from './Layout'

export class Driver {
 strikes=0;kos=0;reset=0;ready=0
 clock=HIT_TIME/DT;hp=100;dealt=0;out=0;hits=0;dentX=0;dentZ=0;strength=0;brake=false
 constructor(readonly drive:Drive,readonly bot:Bot){}
}
export class Derby {
 readonly world=new R.World({x:0,y:-9.81,z:0})
 readonly cars:Driver[]=[]
 private readonly contacts=new Contacts(this.world,this.cars)
 private ticks=-READY/DT
 get seconds(){return this.ticks*DT}
 done=false
 constructor(readonly map:Layout,readonly people:number){
  const {radius:r}=map,{vertices,indices}=bowl(r)
  this.world.timestep=DT/2
  this.world.numSolverIterations=8
  this.world.maxCcdSubsteps=1 // luetaan impulssit kummankin 120 Hz askeleen jälkeen
  this.world.createCollider(R.ColliderDesc.trimesh(vertices,indices,R.TriMeshFlags.FIX_INTERNAL_EDGES).setCollisionGroups(0x0001ffff))
  const fixed=(shape:R.ColliderDesc,x:number,y:number,z:number,bounce:number)=>this.world.createCollider(
   shape.setTranslation(x,y,z).setCollisionGroups(0x0002ffff).setRestitution(bounce).setFriction(.22))
  for(let i=0;i<WALLS;i++){
   const {angle,x,z,width}=wall(i,r)
   fixed(R.ColliderDesc.cuboid(width/2,1.3,.28).setRotation({x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)}),x,.45,z,.36)
  }
  for(const {kind,x,z} of map.dots){
   const [w,h,d]=size[kind],soft=kind==='tires'||kind==='bale'
   const shape=kind==='tires'||kind==='barrel'?R.ColliderDesc.cylinder(h/2,w/2):
    kind==='rock'?R.ColliderDesc.ball(d/2):kind==='log'?R.ColliderDesc.cylinder(h/2,w/2)
     .setRotation({x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2}):R.ColliderDesc.cuboid(w/2,h/2,d/2)
   fixed(shape,x,height(r,x,z)+(kind==='rock'?h-d/2:h/2),z,soft?.51:.13)
  }
  for(let i=0;i<COUNT;i++){
   const {spec,x,z,yaw}=start(map,i)
   this.cars.push(new Driver(new Drive(this.world,map,spec,x,z,yaw),new Bot(i)))
  }
  this.world.step() // broad phase ennen ensimmäistä jousitussädettä
 }
 private recover(i:number){
  const car=this.cars[i],r=this.map.radius,d=car.drive,spec=d.spec
  // Vapaa paikka uloimmalla kehällä. Kuljettaja ei saa korjauksia eikä uutta osuma-aikaa.
  for(let n=0;n<36;n++){
   const yaw=(i/COUNT+n/36)*Math.PI*2,dist=r-spec.length/2-.65
   const x=dist*Math.sin(yaw),z=dist*Math.cos(yaw),radius=Math.hypot(spec.length,spec.width)/2+.14
   if(this.cars.some(a=>a!==car&&Math.hypot(x-a.drive.pos.x,z-a.drive.pos.z)<radius+3.45))continue
   if(this.map.dots.some(p=>Math.hypot(x-p.x,z-p.z)<radius+Math.hypot(size[p.kind][0],size[p.kind][2])/2))continue
   d.place(x,z,yaw);car.ready=this.ticks+6/DT;car.reset=0
   return
  }
 }
 tick(inputs:number[]){
  if(this.done)return
  this.ticks++
  const controls=this.cars.map((car,i)=>{
   if(inputs[i]===-1&&car.hp){car.hp=0;car.out=-1}
   const key=this.ticks<0||!car.hp?0:i<this.people?inputs[i]??0:car.bot.input(this.cars,this.map,this.ticks)
   const v=car.drive.body.linvel()
   if((key&32)&&this.ticks>=car.ready&&Math.hypot(v.x,v.z)<1.6){
    if(++car.reset>=60)this.recover(i)
   }else car.reset=0
   return key
  })
  for(let sub=0;sub<2;sub++){
   this.cars.forEach((car,i)=>{
    const key=car.hp?controls[i]:0
    const throttle=(key&1)-((key>>1)&1),turn=((key>>2)&1)-((key>>3)&1)
    car.brake=!!(key&16)||throttle*car.drive.speed<-.6
    car.drive.before(DT/2,throttle,turn,!!(key&16)||!car.hp,car.hp)
   })
   this.world.step()
   for(const a of this.cars)a.drive.after()
   if(this.ticks>0)this.contacts.resolve(this.ticks)
   this.cars.forEach(({drive:{pos:p}},i)=>{
    if(Math.hypot(p.x,p.z)>this.map.radius||Math.abs(p.y-height(this.map.radius,p.x,p.z))>1.3)this.recover(i)
   })
  }
  if(this.ticks>0)for(const car of this.cars){
   if(car.hp&&--car.clock<=0&&car.clock%60===0){
    car.hp=Math.max(0,car.hp-5)
    if(!car.hp)car.out=this.ticks
   }
  }
  this.done=this.seconds>=DURATION||this.cars.filter(c=>c.hp).length<=1||!this.cars.slice(0,this.people).some(c=>c.hp)
 }
 frame(){
  const state=[this.ticks]
  for(const a of this.cars)writeFrame(state,a)
  return state
 }
 results(){
  const scores=this.cars.map(c=>c.out<0?0:points(c.dealt,c.kos))
  return this.cars.slice(0,this.people).map((c,i)=>{
   const rank=1+scores.filter(p=>p>scores[i]).length
   return {points:scores[i],detail:c.out<0?'Poistui':
    `${scores[i]} p · Sija ${rank}/${COUNT} · Osumat ${c.strikes} · Vahinko ${c.dealt} · Romutukset ${c.kos} (+${25*c.kos} p) · ${c.hp?`Kunto ${c.hp}/100`:'Romuna'}`}
  })
 }
}
