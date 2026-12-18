// Helsinki Wheelman 3.3 · garage/{Models,StreetCars} — paikallinen romurallisovitus.
import * as T from 'three'
import {Batch} from './Surfaces'
import {sections,type StreetCar} from './Catalogue'
import {stamp} from './StreetCars'
import {comic} from './Ink'
const pi=Math.PI,sides=[-1,1]
const letters:Record<string,string>={A:'25755',C:'34443',D:'65556',E:'74647',H:'55755',I:'72227',K:'55655',L:'44447',O:'75557',P:'65644',R:'65655',S:'74217',T:'72222','-':'00700',0:'75557',1:'26227',2:'71247',3:'71317',4:'55711',5:'74617',6:'64757',7:'71222',8:'75757',9:'75713'}
// Hard-edged enamel lettering. One batched face per lit pixel, free of fonts/canvas.
function type(b:Batch,text:string,x:number,y:number,z:number,size:number,color:number,side=0){
  for(let i=0;i<text.length;i++)for(let row=0;row<5;row++)for(let col=0;col<3;col++){
    if(!(Number(letters[text[i]]?.[row]) & (4>>col)))continue
    const off=(4*i+col-2*text.length+1)*size
    b.add(face,color,x+(side?0:off),y+(2-row)*size,z-side*off,0,side*pi/2,0,size*1.03,size*1.03)
  }
}
const face=new T.PlaneGeometry()
// Fixed-size catalogue of rest shapes. Damage writes positions and normals in
// place; never share those buffers with parked neighbours. Wheels don't dent.
const stamps=new Map<number,ReturnType<typeof stamp>>()
export function streetVehicle(c:StreetCar,colour:number){
  const car=new T.Group(),[belt,,,,,,,,,,overhang]=sections[c.kind]
  car.name=c.name
  Object.assign(car.userData,{halfLength:c.length/2,halfWidth:c.width/2,belt,kind:c.kind,kit:-1})
  let shape=stamps.get(c.kind)
  if(!shape){shape=stamp(c,type);stamps.set(c.kind,shape)}
  const mount=(name:string,geometry:T.BufferGeometry,params:T.MeshStandardMaterialParameters)=>{
    const m=new T.Mesh(geometry.clone(),new T.MeshStandardMaterial({vertexColors:true,...params}))
    m.name=name;m.castShadow=m.receiveShadow=true;car.add(m);return m
  }
  mount('Chassis',shape.body,{color:colour,roughness:.36,metalness:.19})
  mount('Brightwork',shape.trim,{roughness:.55,metalness:.14})
  mount('Glazing',shape.glass,{roughness:.18,metalness:.1,emissive:0x101f2d,side:c.kind===15?T.DoubleSide:T.FrontSide})
  const head=mount('Running lamps',shape.head,{emissive:0xffeac3,emissiveIntensity:.46})
  const tail=mount('Tail',shape.tail,{emissive:0xef0804,emissiveIntensity:.58})
  const wheels:T.Mesh[]=[],tyre=new T.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.11})

  for(const s of sides)for(const axle of [0,1]){
    const hub=new T.Mesh(shape.wheel,tyre)
    hub.name='Wheel_'+(axle?'R':'F')+(s<0?'L':'R')
    hub.rotation.order='YXZ';hub.scale.x=s;hub.castShadow=true
    hub.position.set(s*c.track/2,c.radius,overhang-c.length/2+axle*c.wheelbase)
    car.add(hub);wheels.push(hub)
  }
  comic(car)
  return {car,head,tail,wheels}
}
