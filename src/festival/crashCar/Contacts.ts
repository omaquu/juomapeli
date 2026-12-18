import type R from '@dimforge/rapier3d-compat'
import type {Driver} from './Derby'
import {DT,HIT_TIME} from './Layout'

type Hit={victim:number;attacker:number;x:number;z:number;strength:number}

// Kerätään kaikki kontaktit ennen vaurioita: sama auto voi töytäistä kahta
// vastustajaa, ja myös keskenään romuttuneet saavat pisteensä.
export class Contacts {
 private next=new Map<number,number>()
 constructor(private world:R.World,private cars:Driver[]){}
 resolve(tick:number){
  const hits:Hit[]=[]
  const alive=this.cars.map(a=>a.hp>0)
  this.cars.forEach(({drive:d},i)=>{
   if(!alive[i])return
   for(const own of [d.cage,d.chassis])this.world.contactPairsWith(own,other=>{
    const j=this.cars.findIndex(a=>a.drive.cage.handle===other.handle)
    // Kiinteät esteet ja seinäpalat jakavat yhden viiveen saumakohdissa.
    const pair=i*10+j+1
    if(tick<(this.next.get(pair)??0))return
    let peak=0,x=0,z=0
    this.world.contactPair(own,other,m=>{
     const n=m.numSolverContacts(),normal=m.normal()
     if(!n||Math.abs(normal.y)>.68)return
     let dv=0
     for(let k=0;k<m.numContacts();k++)dv+=m.contactImpulse(k)
     dv/=d.body.mass()
     if(dv<=peak)return
     peak=dv;x=0;z=0
     for(let k=0;k<n;k++){
      const p=m.solverContactPoint(k)!
      x+=p.x/n;z+=p.z/n
     }
    })
    if(peak<3.65)return
    this.next.set(pair,tick+16)
    let attacker=-1
    if(j>=0&&alive[j]){
     const a=this.cars[j].drive,rx=x-a.pos.x,rz=z-a.pos.z
     // Ei pisteitä paikallaan olosta, seinistä, romuista tai pelkästä jarrutuksesta.
     if((a.freeX*rx+a.freeZ*rz)>Math.hypot(rx,rz))attacker=j
    }
    const s=Math.sin(d.yaw),c=Math.cos(d.yaw),dx=x-d.pos.x,dz=z-d.pos.z
    const strength=Math.min(1,(peak-3)/21)
    hits.push({victim:i,attacker,x:c*dx-s*dz,z:s*dx+c*dz,strength:j<0?strength*.6:strength})
   })
  })
  // Suurin osuma ratkaisee romutusbonuksen, viimeinen näkyvän lommon.
  hits.sort((a,b)=>b.strength-a.strength)
  for(const {victim,attacker,x,z,strength} of hits){
   const car=this.cars[victim]
   if(!car.hp)continue
   const side=Math.abs(x)>.57*Math.abs(z)
   const cost=Math.min(car.hp,Math.ceil(strength*46*(side?1.26:z<0?.69:.96)))
   car.dentX=x;car.dentZ=z;car.strength=strength;car.hits++
   car.hp-=cost
   if(!car.hp)car.out=tick
   if(strength>=.68||(side&&strength>.41)||(car.hp<42&&strength>.34))car.drive.detach(x,z)
   if(attacker>=0){
    const a=this.cars[attacker]
    a.dealt+=cost;a.strikes++;a.clock=HIT_TIME/DT
    if(!car.hp)a.kos++
   }
  }
 }
}
