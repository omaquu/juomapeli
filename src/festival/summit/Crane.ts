import * as T from 'three'
import { BeerCrate } from '../../entities/BeerCrate'
import { standing } from '../../entities/Team'
import { Build, paint, wood } from '../../world/landscape/Build'
import { cel } from '../../core/ShaderLibrary'
import { crane, fins, hook, neighborX, plane, type State } from './Rules'
import type { Arena } from '../Contracts'

function machinery(a:Arena){
  const b=new Build(),lumber=new Build()
  for(const side of [-1,1]){
    b.box(0x675f70,2.1*side,7,.25,.5,20,1.3)
    for(let i=0;i<32;i++){
      b.put('puff',i%3?0x807888:0x998487,side*2.18,i*.6-3,.45,.67,1.12,1.33,.12,0,.08*Math.sin(i))
      b.box(i%2?0xf9bd29:0x392e3f,1.896*side,i*.45+.17,.948,.105,.448,.052)
    }
    lumber.box(0x99512e,side*1.54,crane-.83,.05,.18,2.23,.29)
    lumber.line(0xe19749,[1.54*side,crane-1.11,.12],[.42*side,crane+.2,.55],.15,'box')
    b.box(0x194350,side*1.54,crane+.22,.54,.27,.39,.39)
  }
  for(const {side,y,edge} of fins){
    const x=side*(edge+1.9)/2,w=1.9-edge
    b.put('round',0x594e62,x,y,.25,w,.58,1.36)
    b.put('puff',0x96858a,x+.1*side,y+.06,.57,w,.57,.99)
    b.box(0xffb52f,x,y,1.072,w,.185,.05)
    for(let i=-1;i<=1;i++)b.box(0x4c3445,x+i*.195,y,1.101,.075,.216,.012,0,0,-.45*side)
  }
  for(let i=0;i<9;i++){
    const x=neighborX+(i%2?.28:-.28)
    b.put('puff',i%2?0xe76436:0x00bcc7,x,2.27+i*.42,.071,.29,.15,.2)
  }
  lumber.box(0xe7a454,0,crane+.21,plane,3.8,.29,.3)
  b.put('pole',0x16394c,0,crane+.11,plane,.43,.45,.43,Math.PI/2)
  b.put('ring',0xfab737,0,crane+.11,plane+.24,.38,.38,.24)
  b.box(0x293f4f,0,14,-.005,3.7,.22,.11)
  for(let i=-8;i<=8;i++)for(let j=0;j<2;j++)b.box((i+j)%2?0xffda49:0x193853,i*.216,13.946+j*.108,.082,.216,.108,.042)
  b.finish(a.scene);lumber.finish(a.scene,true,wood())
}

export function cargo(a:Arena){
  machinery(a)
  const beer=new BeerCrate(),frame={pose:standing(0),rig:new Float32Array(0),bottles:new Float32Array(24*7)}
  const load=new T.Group(),sling=new Build()
  load.name='Olutkori';beer.root.scale.setScalar(1.25);load.add(beer.root)
  frame.pose.y=-1.04;frame.pose.z=-.47
  for(const x of [-1,1])for(const z of [-1,1]){
    sling.line(0xffc332,[x*.409,.082,z*.28],[0,hook,0],.024)
    sling.box(0x193746,x*.408,0,z*.28,.062,.27,.066)
  }
  sling.put('ring',0x203648,0,hook,0,.139,.139,.103)
  sling.finish(load)
  const mark=paint(384,96,g=>{
    g.fillStyle='#ffd43a';g.fillRect(0,0,384,96);g.fillStyle='#183849';g.font='italic 900 79px Arial';g.textAlign='center';g.fillText('OLUT',189,78)
  })
  const label=new T.Mesh(new T.PlaneGeometry(.46,.116),cel('#ffffff',{map:mark}))
  label.position.set(0,-.027,.314);load.add(label)
  const rope=new T.Mesh(new T.CylinderGeometry(.019,.019,1,10),cel('#fdd35c'))
  rope.name='Vinssiköysi';rope.castShadow=true
  a.scene.add(load,rope)
  const start=new T.Vector3(0,crane,plane), eye=new T.Vector3(),up=new T.Vector3(0,1,0)
  const wind=new T.Group(),streaks=new Build()
  for(let i=0;i<20;i++)streaks.box(0xefffff,0,0,0,.025,.012,.014)
  streaks.finish(wind,false,new T.MeshBasicMaterial({transparent:true,opacity:.56,depthWrite:false}));a.scene.add(wind)
  const trails=wind.children[0] as T.InstancedMesh,m=new T.Matrix4()
  let phase=0
  return {update(s:State,dt:number){
    load.position.set(s.x,s.y,plane);load.rotation.z=s.angle
    eye.set(0,hook,0).applyQuaternion(load.quaternion).add(load.position)
    rope.scale.y=start.distanceTo(eye);rope.position.lerpVectors(eye,start,.5)
    rope.quaternion.setFromUnitVectors(up,eye.subVectors(start,eye).normalize())
    for(let i=0;i<24;i++){
      const j=7*i,b=frame.bottles
      b[j]=(i%6-2.5)*.097;b[j+1]=(i*7)%24<s.broken?-100:.036;b[j+2]=(Math.floor(i/6)-1.5)*.098;b[j+6]=1
    }
    frame.pose.broken=s.broken;beer.update(frame,dt)
    phase+=dt*s.wind*.82
    for(let i=0;i<20;i++){
      const x=T.MathUtils.euclideanModulo(i*2.319+phase,9)-4.5
      m.makeScale(.055+Math.abs(s.wind)*.044,.012,.014).setPosition(x,s.y+(i*3.411%6)-2.3,.28)
      trails.setMatrixAt(i,m)
    }
    trails.frustumCulled=false;trails.instanceMatrix.needsUpdate=true
  },dispose(){beer.dispose()}}
}
