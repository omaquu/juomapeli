import * as T from 'three'
import {cel} from '../core/ShaderLibrary'
import {AnimeCharacter} from '../entities/AnimeCharacter'
import {standing} from '../entities/Team'
import {liquid} from './Liquid'
import {Build,wood} from '../world/landscape/Build'
import {sky} from '../world/landscape/Lake'
import {tone} from '../core/Sound'
import type {Arena,ActivityGame} from './Contracts'
import {clamp} from '../core/MathUtils'
// A damped rotational degree of freedom about the lip; declining head pressure
// raises the minimum neck pitch. A brief tolerance absorbs hand tremor.
export class Pour{
 angle=.58;velocity=0;target=.58;volume=1;rate=0;elapsed=0;gap=0;started=false
 get threshold(){return 1.08+.91*(1-this.volume)**1.45}
 step(dt:number){const n=Math.max(1,Math.ceil(dt*120)),h=dt/n
 for(let i=0;i<n;i++){
  this.velocity+=h*((this.target-this.angle)*122-16*this.velocity-.5*Math.sin(this.angle))
  this.angle+=h*this.velocity
  const head=Math.max(0,Math.sin(Math.min(1.57,this.angle-this.threshold+.014*Math.sin(this.elapsed*6))))
  this.rate=.48*Math.sqrt(head);if(this.rate>.035)this.started=true
  if(!this.started)continue
  this.gap=this.rate<.035?this.gap+h:0
  if(this.gap>.42)return 'gap'
  if(this.rate>=.035){this.elapsed+=h;this.volume=Math.max(0,this.volume-this.rate*h)}
  if(!this.volume)return 'empty'
 }
 }
}
export function createSlow(a:Arena):ActivityGame{
 const {scene,camera,renderer}=a,actor=new AnimeCharacter(a.look),b=new Build(),environment=new T.Group(),sun=new T.DirectionalLight('#fff0cb',2.55)
 sun.position.set(3,5,4);scene.add(sun,new T.HemisphereLight('#dbf0ff','#ffe2d4',1.8),environment,actor.root,sky())
 b.box(0x398898,0,-.3,1,80,.2,80);for(let i=-17;i<18;i++){b.put('cone',i%3?0x36594f:0x547953,-7+i*.16,.23,i*.54,1.3,3+Math.sin(i*17),1.3);b.box(0xa06639,i*.19,-.05,0,.187,.1,3.8)}
 for(const z of [-1.4,1.45])b.box(0xc1804d,0,1.05,z,6,.09,.1);for(let i=-6;i<=6;i++)b.box(0xfaf0cd,i*.27,.5,-1.4,.07,1,.08)
 b.finish(environment,true,wood());scene.fog=new T.FogExp2('#c7e9ef',.091)
 const pour=new Pour(),pose=standing(0),bottle=new T.Group(),mouth=new T.Vector3(),hand=new T.Vector3()
 const points=[[.009,0],[.014,.003],[.014,.016],[.012,.021],[.014,.072],[.034,.112],[.036,.123],[.036,.257],[.033,.268],[.001,.268]].map(([r,y])=>new T.Vector2(r,-y))
 const shell=new T.Mesh(new T.LatheGeometry(points,36),new T.MeshPhysicalMaterial({color:'#97d8b2',transmission:.83,ior:1.47,thickness:.015,roughness:.08,transparent:true,opacity:.65,side:T.DoubleSide}))
 const fill=new T.Mesh(new T.CylinderGeometry(.032,.032,.145,32),cel('#ff9f19',{roughness:.22}))
 bottle.add(shell,fill);for(const y of [-.106,-.245,-.022]){const r=y===-.022?.015:.036
  const ring=new T.Mesh(new T.CylinderGeometry(r,r,.012,30),cel('#094840'));ring.position.y=y;bottle.add(ring)}
 const bubble=liquid();bubble.mesh.scale.setScalar(.012);bottle.add(bubble.mesh);scene.add(bottle)
 const canvas=renderer.domElement
 const point=(e:PointerEvent)=>{if(!document.querySelector('dialog[open]'))pour.target=.54+clamp(1-e.clientY/innerHeight,0,1)*2.12}
 canvas.addEventListener('pointermove',point);canvas.addEventListener('pointerdown',point)
 let time=0,sounded=0
 a.hint('Nosta hiirtä hitaasti tai säädä nuolilla ↑ ↓. Pidä virtaus lähellä 5 %/s. Älä anna sen katketa.')
 return {update(dt){time+=dt
  pour.target=clamp(pour.target+dt*.56*(+a.keys.has('ArrowUp')-+a.keys.has('ArrowDown')),.54,2.66)
  const end=pour.step(dt);pose.time=time;pose.emotion=pour.gap>.16?'panic':pour.rate>.19?'blush':end==='empty'?'smile':'auto';actor.update(dt,pose,'runner');actor.lip(mouth)
  bottle.position.copy(mouth);bottle.rotation.x=-pour.angle;hand.set(0,-.154,0);bottle.localToWorld(hand);actor.drink(hand,pour.angle)
  fill.scale.y=Math.max(.001,pour.volume);fill.position.y=-.257+.0725*pour.volume;bubble.mesh.position.y=-.254+.14*pour.volume;bubble.update(time,dt)
  camera.position.set(1.23,1.65,.91);camera.lookAt(0,1.53,.125);camera.fov=innerWidth<600?49:29;camera.updateProjectionMatrix()
  const flowing=pour.rate>=.035
  if(flowing&&time-sounded>.32){tone(290+pour.rate*220,.08,0,.025);sounded=time}
  a.status(pour.elapsed.toFixed(2)+' s · '+Math.ceil(pour.volume*100)+' %',(!flowing?(pour.started?'Nosta heti!':'Nosta pulloa'):pour.rate>.23?'Liian nopea • laske hiirtä':'Virtaa • pidä tasaisena')+' · '+Math.round(pour.rate*100)+' %/s',pour.volume)
  if(end)a.finish(end==='empty'?Math.round(pour.elapsed*100):0,(end==='gap'?'Katkesi · ':'Tyhjä · ')+pour.elapsed.toFixed(2)+' s')
 },dispose(){canvas.removeEventListener('pointermove',point);canvas.removeEventListener('pointerdown',point);bubble.dispose();actor.dispose()}}
}