import R from '@dimforge/rapier3d-compat'
import { clamp } from '../../core/MathUtils'
import { crane, fins, hook, initialState, lift, limit, neighbour, neighborX, plane, ropeStart, wind,
  type Haul, type Setup, type State } from './Rules'

const dt=1/120, origin={x:0,y:0,z:0}, eye={x:0,y:hook,z:0}
export class Rigging {
  readonly state:State
  private world = new R.World({x:0,y:-9.81,z:0})
  private mount = this.world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0,crane,plane))
  private crate = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,0,plane)
    .enabledTranslations(true,true,false).enabledRotations(false,false,true).setCcdEnabled(true)
    .setAngularDamping(1.55).setLinearDamping(.33).setCanSleep(false))
  private hull = this.world.createCollider(R.ColliderDesc.roundCuboid(.397,.164,.26,.036).setMass(12)
    .setFriction(.18).setRestitution(.29),this.crate)
  private rival = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(neighborX,neighbour(0),.45))
  private person = this.world.createCollider(R.ColliderDesc.capsule(.54,.335).setFriction(.11),this.rival)
  private rope = this.joint(ropeStart)
  private speed=0
  private blockedUntil=0
  private accumulator=0
  private ticks=0
  private contacts=new Map<number,number>()
  constructor(private setup:Setup) {
    const w=this.world
    w.timestep=dt; w.numSolverIterations=8
    this.state=initialState(setup)
    for(const side of [-1,1])w.createCollider(R.ColliderDesc.cuboid(.5,11,1).setTranslation(side*2.35,7,.2))
    for(const {side,y,edge} of fins){
      const half=(1.87-edge)*.5
      w.createCollider(R.ColliderDesc.roundCuboid(half-.08,.21,.6,.08).setTranslation((edge+half)*side,y,.24).setFriction(.17))
    }
  }
  private joint(length:number) {
    return this.world.createImpulseJoint(R.JointData.rope(length,origin,eye),this.mount,this.crate,true)
  }
  advance(input:Haul){
    const s=this.state
    if(input.pull||input.steer||input.brake)s.wait=0
    this.accumulator+=clamp(input.dt,0,.15)
    while(this.accumulator>=dt-1e-10&&!s.done){
      this.accumulator-=dt
      if(s.wait>0){s.wait=Math.max(0,s.wait-dt);continue}
      this.tick(input)
    }
    return s
  }
  private tick({pull,steer,brake}:Haul){
    const s=this.state, w=this.world, b=this.crate
    s.time=++this.ticks*dt; s.wind=wind(s.time,this.setup); s.rival=neighbour(s.time)
    this.rival.setNextKinematicTranslation({x:neighborX,y:s.rival,z:.45})
    const jammed=s.time<this.blockedUntil
    this.speed+=clamp((brake?0:pull*1.35)-this.speed,-dt*5,dt*5)
    if(jammed)this.speed=Math.min(this.speed,-.36)
    // Do not wind through a jam. Stop shortening when the load is pinned under a ledge.
    const reach=Math.hypot(s.x-hook*Math.sin(s.angle),crane-s.y-hook*Math.cos(s.angle))
    const length=clamp(s.rope-this.speed*dt,crane-lift-hook-.15,ropeStart)
    if(s.rope!==length && (length>s.rope||reach-s.rope<.038)){
      w.removeImpulseJoint(this.rope,true)
      this.rope=this.joint(s.rope=length)
    }
    // The four-point sling resists rolling over when the corner snags.
    b.applyTorqueImpulse({x:0,y:0,z:-dt*(25*Math.sin(s.angle)+2*b.angvel().z)},true)
    const vx=b.linvel().x
    b.applyImpulse({x:dt*b.mass()*(s.wind*.235+steer*4.85-(brake?4.6:.53)*vx),y:0,z:0},true)
    w.step()
    w.contactPairsWith(this.hull, other=>{
      let impulse=0
      w.contactPair(this.hull,other,m=>{
        for(let i=0;i<m.numContacts();i++)impulse+=m.contactImpulse(i)
        if(impulse>0&&Math.abs(m.normal().y)>.29&&this.speed>0)this.blockedUntil=s.time+.26
      })
      if(impulse<=0)return
      const last=this.contacts.get(other.handle)??-1
      this.contacts.set(other.handle,s.time)
      const person=other.handle===this.person.handle
      if(s.time-last>.16&&s.time-s.hitAt>.18){
        s.broken=Math.min(24,s.broken+clamp(Math.round(impulse/b.mass()*1.7),1,5)+Number(person))
        s.hitAt=s.time; s.source=person?'Kiipeilijä':'Kallio'
        if(person)s.climberHits++;else s.wallHits++
      }
    })
    const v=b.linvel(), omega=b.angvel().z
    if(Math.abs(v.x)>4||Math.abs(v.y)>3)b.setLinvel({x:clamp(v.x,-4,4),y:clamp(v.y,-3,3),z:0},true)
    if(Math.abs(omega)>3)b.setAngvel({x:0,y:0,z:clamp(omega,-3,3)},true)
    const q=b.rotation(), p=b.translation()
    s.angle=2*Math.atan2(q.z,q.w);s.x=p.x;s.y=p.y
    s.success=s.y>=lift&&s.rope<=crane-lift-hook+.05&&s.broken<24
    s.done=s.success||s.broken===24||s.time>=limit
  }
  dispose(){this.world.free()}
}
