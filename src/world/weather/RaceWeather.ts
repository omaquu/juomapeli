import * as T from 'three'
import type { Course, Pose } from '../../core/Types'
import type { Weather } from '../../festival/Contracts'
import { release } from '../../core/Dispose'
import { raceSnow } from './RaceSnow'
import { air, runner, floats } from '../landscape/Surface'
import { Shower } from './Shower'
import { Puddles } from './Puddles'

export class RaceWeather {
  private wet = new T.Group()
  private snow = raceSnow()
  private shower = new Shower()
  private puddles = new Puddles()
  private spray = new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x60361c,roughness:.27}),38)
  private transform = new T.Matrix4()
  constructor(scene: T.Scene) {
    this.wet.name = 'Sadekuuro'
    this.wet.visible = false
    this.wet.add(this.puddles.mesh,this.shower.streaks,this.shower.splashes)
    this.spray.name = 'Mutaroiskeet'
    this.spray.frustumCulled = false
    this.spray.visible = false
    scene.add(this.wet,this.spray,this.snow.mesh)
  }
  dispose() {
    release(this.wet)
    release(this.spray)
    release(this.snow.mesh)
  }
  update(type:Weather,camera:T.PerspectiveCamera,course:Course|undefined,t:number,pose:Pose):void {
    const storm=type==='storm', rain=!!course&&(type==='rain'||storm)
    const snow=!!course&&type==='snow'
    const gust=.5+.3*Math.sin(.84*t)+.2*Math.sin(.29*t+2)
    const wind=snow?.38+.48*gust:course && (storm||type==='wind')?.69+.49*gust:rain?.38:.18
    air.value.set(rain?(storm?1:.63):0,wind,snow?.86:rain?(storm?1:.78):course && type==='wind'?.25:0)
    this.snow.mesh.visible=snow
    if(snow)this.snow.update(camera,t)
    this.wet.visible=rain
    this.spray.visible=false
    for (const f of floats.value) f.w=0
    if (!course) {
      runner.value.set(0,0,0,0)
      return
    }
    let active=0
    for(const b of course.boxes) {
      if(b.kind!=='raft'||Math.abs(b.z-pose.z)>15)continue
      floats.value[active++].set(b.x,b.z,Math.sin(t*2+(b.phase??0)),1)
      if(active===floats.value.length)break
    }
    if(rain){
      this.puddles.update(course,camera.position.z)
      this.shower.update(course,camera,t,storm,(storm?.76:.36)+.23*gust)
    }
    const stride=pose.air?0:Math.min(1,Math.abs(pose.speed)*.43)
    runner.value.set(pose.x,pose.z,pose.air?0:1,pose.mud?stride:0)
    if(!pose.mud || stride<.09)return
    this.spray.visible=true
    const dx=Math.cos(pose.yaw),dz=-Math.sin(pose.yaw)
    for(let i=0;i<this.spray.count;i++) {
      const key=i*.618034%1,phase=(t*2.48+key)%1
      const side=(i%2?1:-1)*(.13+phase*(.19+.45*key))
      const back=phase*stride*(.35+.91*(i*.291%1))
      const radius=(.014+.034*key)*(1-phase*phase)*stride
      this.transform.makeScale(radius,radius*(1.8-phase),radius).setPosition(
        pose.x+side*dx+back*dz,.065+phase*(1-phase)*stride*(.56+key*1.4),pose.z+side*dz-back*dx)
      this.spray.setMatrixAt(i,this.transform)
    }
    this.spray.instanceMatrix.needsUpdate=true
  }
}
