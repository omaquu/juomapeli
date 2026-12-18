import {tone,shatter} from '../../core/Sound'
import * as T from 'three'
import type {Arena} from '../Contracts'
import {streetVehicle} from './Vehicles'
import {crumple} from './Crumple'
import {sections} from './Catalogue'
import {COUNT,DT,DURATION,height,start,type Layout} from './Layout'
import {venue,paint} from './Venue'
import {angle,type Frame} from './Frames'

const liveries=[0xf65c25,0x1d94dc,0xffcb16,0x31c9a1,0xc84880,0x8866e9]
const pi=Math.PI,up=new T.Vector3(0,1,0),normal=new T.Vector3(),v=new T.Vector3(),q=new T.Quaternion()
function rig(a:Arena,map:Layout,i:number,me:number){
 const {x,z,yaw,spec}=start(map,i),{scene}=a,color=liveries[i]
 const {car,wheels,tail}=streetVehicle(spec,color)
 const shell=car.getObjectByName('Chassis') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
 car.position.set(x,height(map.radius,x,z),z);car.rotation.y=yaw
 const shade=new T.Mesh(new T.PlaneGeometry(spec.width*1.35,spec.length*1.19),new T.MeshBasicMaterial({
  transparent:true,depthWrite:false,map:paint(128,128,g=>{
   const rad=g.createRadialGradient(64,64,23,64,64,64);rad.addColorStop(0,'#1c1022cf');rad.addColorStop(1,'#23112a00')
   g.fillStyle=rad;g.fillRect(0,0,128,128)
  })}))
 shade.rotation.x=-pi/2;shade.position.y=.045;car.add(shade)
 if(spec.kind!==15&&spec.kind!==11){
  const [, , , ,front,end]=sections[spec.kind]
  const roundel=new T.Mesh(new T.PlaneGeometry(.96,.96,8,8),new T.MeshBasicMaterial({map:paint(128,128,g=>{
   g.fillStyle='#fffcdf';g.beginPath();g.arc(64,64,58,0,pi*2);g.fill();g.lineWidth=7;g.strokeStyle='#182038';g.stroke()
   g.font='italic 1000 94px sans-serif';g.textAlign='center';g.fillStyle='#182038';g.fillText(String(i+1),61,97)
  }),alphaTest:.5}))
  const p=roundel.geometry.attributes.position
  for(let k=0;k<p.count;k++)p.setZ(k,-.035*(p.getX(k)/.72)**2-(spec.kind===12?.078:[9,17,18].includes(spec.kind)?.017:.045)*(2*p.getY(k)/(end-front))**2)
  roundel.position.set(0,spec.roof+.016,(front+end)/2);roundel.rotation.x=-pi/2;car.add(roundel)
 }
 scene.add(car)
 const label=new T.Group()
 const name=a.link?.players[i]?.name??spec.name
 const tag=paint(320,92,()=>{})
 const updateTag=(hp:number,score:number)=>{
  const g=tag.image.getContext('2d')!
  g.clearRect(0,0,320,92);g.fillStyle='#11233bf5';g.beginPath();g.roundRect(0,0,320,92,14);g.fill()
  g.fillStyle='#'+color.toString(16).padStart(6,'0');g.fillRect(10,9,55,61);g.fillStyle='#fff';g.textAlign='center'
  g.font='bold 43px sans-serif';g.fillText(String(i+1),37,55)
  g.font='bold 34px sans-serif';g.fillText(name,192,34,220)
  g.font='bold 30px sans-serif';g.fillStyle='#ffe48d';g.fillText(`${hp}/100   ·   ${score} p`,191,68,227)
  tag.needsUpdate=true
 }
 const bar=new T.Mesh(new T.PlaneGeometry(2.84,.069),new T.MeshBasicMaterial({color:0x9dfa6d}))
 bar.position.set(0,-.339,.012);bar.renderOrder=2
 if(i!==me){
  label.add(new T.Mesh(new T.PlaneGeometry(3,.86),new T.MeshBasicMaterial({map:tag,transparent:true,depthWrite:false})),bar)
  scene.add(label)
 }
 return {car,tail,shell,shade,label,bar,wheels,spec,yaw,hits:0,flash:0,hit:new T.Vector3(),hp:100,epoch:0,score:-1,updateTag,
  anchor:new T.Vector3(),w:0,h:0}
}
// Nosta kauempien autojen kilpiä vain ruututilassa. Törmäysrypäs ei peitä kuntolukuja.
function labels(rigs:ReturnType<typeof rig>[],camera:T.PerspectiveCamera){
 camera.updateMatrixWorld()
 const placed:typeof rigs=[]
 const ordered=rigs.filter(r=>r.hp&&r.label.parent).sort((a,b)=>
  a.car.position.distanceToSquared(camera.position)-b.car.position.distanceToSquared(camera.position))
 for(const r of rigs)r.label.visible=false
 for(const r of ordered){
  const {label,hp,bar,car,anchor}=r
  label.position.copy(car.position);label.position.y+=r.spec.roof+.77
  const z=-anchor.copy(label.position).applyMatrix4(camera.matrixWorldInverse).z
  if(z<1)continue
  const size=T.MathUtils.clamp(z*.054,.75,2.75)
  label.scale.setScalar(size);label.quaternion.copy(camera.quaternion)
  bar.scale.x=hp*.01;bar.position.x=1.42*(bar.scale.x-1)
  bar.material.color.setHex(hp>50?0xb7f888:hp>22?0xffdb66:0xff473a)
  r.w=1.56*size*camera.projectionMatrix.elements[0]/z
  r.h=.48*size*camera.projectionMatrix.elements[5]/z
  anchor.applyMatrix4(camera.projectionMatrix)
  if(Math.abs(anchor.x)>1+r.w||Math.abs(anchor.y)>1+r.h)continue
  for(let n=0;n<placed.length;n++){
   const other=placed.find(b=>Math.abs(b.anchor.x-anchor.x)<r.w+b.w&&Math.abs(b.anchor.y-anchor.y)<r.h+b.h)
   if(!other)break
   anchor.y=other.anchor.y+other.h+r.h+.004
  }
  label.position.copy(v.copy(anchor).unproject(camera));label.visible=true;placed.push(r)
 }
}
export function drawDerby(a:Arena,map:Layout,me:number){
 const {scene,camera}=a,weather=venue(scene,map),rigs=Array.from({length:COUNT},(_,i)=>rig(a,map,i,me))
 const debris=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshBasicMaterial(),COUNT*14)
 debris.frustumCulled=false;debris.count=0;scene.add(debris)
 const matrix=new T.Matrix4(),color=new T.Color(),player=rigs[me],follow=new T.Vector3().copy(player.car.position)
 let facing=player.yaw,fresh=true,focus=me,prev='',count=3
 camera.fov=55;camera.updateProjectionMatrix();camera.position.copy(follow).add(new T.Vector3(0,5,8));camera.lookAt(follow)
 let note='',until=0
 return (state:Frame,dt:number)=>{
  const t=state.tick*DT,time=Math.max(0,t),my=state.cars[me]
  if(player.epoch&&my.epoch!==player.epoch){note='Auto palautettu';until=time+1.6}
  if(player.score>=0&&my.score>player.score){
   note=`+${my.score-player.score} p · Osumat ${my.strikes}`;until=time+1.6
  }
  const stage=Math.ceil(-t)
  if(count>stage&&count>0){tone(stage>0?370:740,stage>0?.11:.32);count=stage}
  let alive=0,n=0
  function mote(x:number,y:number,z:number,r:number,c:number){
   debris.setMatrixAt(n,matrix.makeScale(r,r,r).setPosition(x,y,z));debris.setColorAt(n++,color.setHex(c))
  }
  for(let i=0;i<COUNT;i++){
   const rig=rigs[i],{car,spec}=rig,pose=state.cars[i],p=car.position
   const {speed,steer,hp,score}=pose
   if(i!==me&&(rig.hp!==hp||rig.score!==score))rig.updateTag(hp,score)
   if(rig.epoch!==pose.epoch&&focus===i)fresh=true
   rig.hp=hp;rig.score=score;rig.epoch=pose.epoch
   if(hp>0)alive++
   p.set(pose.x,pose.y,pose.z);rig.yaw=pose.yaw
   normal.set(-.144*p.x/map.radius,1,-.144*p.z/map.radius).normalize()
   car.quaternion.setFromUnitVectors(up,normal).multiply(q.setFromAxisAngle(up,rig.yaw))
   rig.shade.position.y=height(map.radius,p.x,p.z)-p.y+.043
   for(const {slot,q:rotation,p:location} of pose.wheels){
    const wheel=rig.wheels[[0,2,1,3][slot]]
    if(!wheel)continue
    if(wheel.parent===car){
     const hub=new T.Mesh(new T.CylinderGeometry(.13,.13,.16,10),new T.MeshStandardMaterial({color:0x585669,metalness:.3}))
     hub.position.copy(wheel.position);hub.rotation.z=pi/2;car.add(hub)
     scene.add(wheel);wheel.userData.spin=wheel.rotation.x
     if(i===me){note=(note.startsWith('+')&&time<until?note.split(' · ')[0]+' · ':'')+'Pyörä irtosi! Pito heikkeni';until=time+2}
    }else wheel.userData.spin-=wheel.position.distanceTo(location)/spec.radius
    wheel.position.copy(location);wheel.quaternion.copy(rotation);wheel.rotateX(wheel.userData.spin)
   }
   for(const wheel of rig.wheels){
    if(wheel.parent!==car)continue
    wheel.rotation.x=(wheel.rotation.x-speed*dt/spec.radius)%(pi*2)
    if(wheel.position.z<0)wheel.rotation.y=steer*.36
   }
   rig.tail.material.emissiveIntensity=!hp?0:pose.brake?3.1:.43
   if(pose.hits>rig.hits){
    rig.hits=pose.hits;rig.flash=.37
    if(i===me){
     tone(88,.19,0,.14);tone(58,.28,.018,.1);tone(182,.08,.008,.07)
     if(pose.strength>.54||!hp)shatter()
    }
    rig.hit.set(pose.dx,.73,pose.dz);car.localToWorld(rig.hit)
    crumple(car,rig.hit,Math.min(1,.21+pose.strength*1.3))
   }
   rig.flash=Math.max(0,rig.flash-dt)
   rig.shell.material.emissive.setHex(0xff9827).multiplyScalar(Math.max(0,rig.flash-.19)*2)
   if(!hp)rig.shell.material.color.setHex(0x5c5050)
   if(rig.flash>0)for(let k=0;k<8;k++){
    const life=.37-rig.flash
    mote(rig.hit.x+Math.sin(k*21)*life*5,rig.hit.y+life*(2+k*.7)-life*life*12,rig.hit.z+Math.cos(k*21)*life*5,rig.flash*.22,k%2?0xffdb4d:0xfff5aa)
   }
   if(hp<=38||Math.abs(speed)>6){
    const smoke=hp<=38
    for(let k=0;k<6;k++){
     const f=(time*(smoke?.85:2.4)+k/6)%1
     v.set(smoke?Math.sin(k*2)*.24:(k%2?1:-1)*.68,.22,smoke?-spec.length*.33:spec.length*.47+f*2).applyQuaternion(car.quaternion).add(p)
     mote(v.x+.4*f,v.y+f*(smoke?2.45:.66)+(smoke?.83:0),v.z,f*(smoke?.44:.21),smoke?(k%2?0x383541:0x605d68):map.season==='winter'?0xdde8ef:0xe9ad74)
    }
   }
  }
  debris.count=n;debris.instanceMatrix.needsUpdate=true;if(debris.instanceColor)debris.instanceColor.needsUpdate=true
  if(!rigs[focus].hp&&alive){focus=rigs.findIndex(r=>r.hp>0);fresh=true}
  const target=rigs[focus],rear=a.keys.has('KeyC')?-1:1
  facing+=angle(target.yaw-facing)*(fresh?1:1-Math.exp(-10*dt))
  follow.lerp(target.car.position,fresh?1:1-Math.exp(-22*dt))
  const sin=Math.sin(facing)*rear,cos=Math.cos(facing)*rear
  const nearWall=T.MathUtils.smoothstep(Math.hypot(follow.x+sin*7,follow.z+cos*7)-map.radius,0,4)
  const range=(camera.aspect<1?10:8)-nearWall*1.65
  camera.position.set(follow.x+sin*range,follow.y+5.25+nearWall*3.1,follow.z+cos*range)
  const lookAhead=3.35-nearWall*1.72
  camera.lookAt(follow.x-sin*lookAhead,follow.y+.72,follow.z-cos*lookAhead)
  labels(rigs,camera)
  weather(follow.x,follow.z,time,state);fresh=false
  const {hp,clock,score,wheels}=my,speed=Math.round(Math.abs(my.speed)*3.6)
  const title=t<0?`Lähtö ${Math.ceil(-t)} · ${player.spec.name}`:
   hp?`${score} p · Kunto ${hp}/100 · ${speed} km/h`:`${score} p · Romuna · katsomo`
  const info=hp?(clock?`Osu ${clock} s kuluessa`:'Osu nyt! −5/s'):`Osumat ${my.strikes}`
  const remaining=Math.max(0,Math.ceil(DURATION-time))
  const detail=t<0?'1 p / vaurio · Romutus +25 p · Osu 20 s välein':
   `${time<until?note:`${alive} ajossa · Pyörät ${4-wheels.length}/4`} · ${remaining} s · ${info}`
  if(prev!==title+detail){a.status(title,detail,hp/100);prev=title+detail}
 }
}
