import * as T from 'three'
import type { Look, Pose } from '../core/Types'
import { dress } from '../customization/WardrobeRegistry'
import { loadAthletes, AthleteRig, type Role } from './AthleteRig'
import { CliffGrip } from './CliffGrip'
import { Remount } from './Remount'
import { extras } from './extras'
import { exposure } from './Exposure'
import { face } from './FaceGenerator'
import {clothRig} from './kit/cloth/ClothRig'
import { tickKit } from './TeamKit'
import { hair,preloadHair } from './Hair'
import { ink } from '../core/Ink'

export class AnimeCharacter {
  private static renderer: T.WebGLRenderer
  static async preload(renderer: T.WebGLRenderer) {
    this.renderer = renderer
    await Promise.all([loadAthletes(),preloadHair()])
  }
  readonly root = new T.Group()
  private rig: AthleteRig
  private expression: ReturnType<typeof face>
  private locks: ReturnType<typeof hair>
  private gear: ReturnType<typeof dress>
  private surface:ReturnType<typeof exposure>
  private mount = new Remount()
  private cliff = new CliffGrip()
  private cloth:ReturnType<typeof clothRig>
  private time = 0
  constructor(look: Look) {
    this.root.name = look.body === 'female' ? 'Urheilija · FBX' : 'Urheilija · GLB'
    const rig = (this.rig = new AthleteRig(this.root, look))
    const mask=look.kitMask??3
    rig.model.traverse(o=>{const part=o.userData.kitPart
      if(part==='upper')o.visible=!!(mask&1)
      if(part==='lower'||part==='skirt')o.visible=!!(mask&2)
    })
    this.expression = face(rig.head, look)
    this.locks = hair(rig.head, look, AnimeCharacter.renderer)
    this.gear = dress(rig.head, rig.back, rig.waist, look)
    extras(rig.model,rig.head,rig.back,rig.waist,look)
    this.cloth=clothRig(rig.model,rig.joints,look)
    this.surface=exposure(rig.model)
    ink(this.root)
    this.update(
      0,
      {
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        speed: 0,
        air: false,
        down: false,
        mud: false,
        balance: 0,
        crawl: false,
        boost: 0,
        broken: 0,
        getup: 0,
        time: 0,
        out: false,
        finished: false,
      },
      'runner',
    )
  }
  update(dt: number, pose: Pose, role: Role, rig?: Float32Array) {
    this.time += dt
    const speed = Math.min(1, pose.speed / 5)
    this.rig.update(dt, pose, role, rig)
    this.mount.apply(this.rig,pose,role)
    this.cliff.apply(this.rig,pose,role,dt)
    tickKit(this.rig.model,pose,dt)
    this.cloth(dt,pose)
    this.expression(pose, this.time)
    this.surface(pose,dt)
    this.locks(this.time, dt, speed)
    this.gear(this.time, dt, speed, role === 'carrier')
  }
  refreshFace(look: Look) {
    this.locks.refit(look)
    this.expression.refresh(look)
    this.lipDepth=0
  }
  private lipDepth=0
  lip(target:T.Vector3){
    const head=this.rig.head, mouthY = -0.083 + head.getObjectByName('Kasvot')!.userData.lipOffset
    if(!this.lipDepth){
     head.updateWorldMatrix(true,true);const start=head.localToWorld(new T.Vector3(0,mouthY,.35)),end=head.localToWorld(new T.Vector3(0,mouthY,0))
     const hit=new T.Raycaster(start,end.sub(start).normalize()).intersectObject(head.getObjectByName('Kasvot')!,false)[0]
     this.lipDepth=hit?head.worldToLocal(hit.point).z-.002:.086
    }
    return head.localToWorld(target.set(0,mouthY,this.lipDepth))
  }
  drink(point:T.Vector3,angle:number){
    const h=this.rig.joints[13];const v=(s:string)=>h.children.find(c=>c.name.includes(s))!.position.clone()
    const a=v('index'),b=v('pinky'),center=a.clone().lerp(b,.5).multiplyScalar(.8)
    const axis=a.sub(b).normalize(),toward=center.clone().normalize()
    const basis=(x:T.Vector3,z:T.Vector3)=>{const y=z.clone().cross(x).normalize();return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,x.clone().cross(y)))}
    const end=new T.Vector3(-.72,.69,0).normalize().applyAxisAngle(new T.Vector3(1,0,0),Math.PI/2-angle)
    const q=basis(end,new T.Vector3(0,Math.cos(angle),-Math.sin(angle))).multiply(basis(toward,axis).invert())
    const pos=point.clone().add(new T.Vector3(.012,0,0)).addScaledVector(end,-center.length()*h.getWorldScale(new T.Vector3()).x)
    this.rig.reach(0,pos,new T.Vector3(1,-1,-.28));h.quaternion.copy(h.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(q))
  }
  grip(i:number,point:T.Vector3){this.rig.reach(i,point.clone(),new T.Vector3(i?-1:1,-.8,-.52))}
  dispose() {
    this.rig.dispose()
    this.root.removeFromParent()
    // Only release actor-owned resources; other players can still be parented to root.
    const materials = new Set<T.Material>(),
      textures = new Set<T.Texture>(),
      shapes = new Set<T.BufferGeometry>()
    this.rig.model.traverse((o) => {
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose()
      if (o instanceof T.Mesh) {
        shapes.add(o.geometry)
        for(const m of [o.material].flat())materials.add(m)
      }
    })
    materials.forEach((m) => {
      if (m instanceof T.MeshStandardMaterial) {
        for(const v of Object.values(m))if(v instanceof T.Texture) textures.add(v)
      }
      m.dispose()
    })
    textures.forEach((t) => t.dispose())
    shapes.forEach((g) => g.dispose())
    this.root.clear()
  }
}