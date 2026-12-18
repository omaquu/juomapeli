// Helsinki Wheelman 3.3 · driving/Drive — paikallinen romurallisovitus.
import {streetFront,type StreetCar} from './Catalogue'
import {height as ground, type Layout} from './Layout'
import RAPIER from "@dimforge/rapier3d-compat";
import * as T from "three";

const height = 0.77;
const zero = { x: 0, y: 0, z: 0 };
const { clamp, damp } = T.MathUtils;
/** Main owns the fixed clock: before -> world.step() -> after, once per tick. */
export class Drive {
  readonly body: RAPIER.RigidBody;
  readonly pos = new T.Vector3();
  yaw = 0;
  speed = 0;
  slip = 0;
  steer = 0;

  private readonly ray = new RAPIER.Ray({ ...zero }, { x: 0, y: -1, z: 0 });
  private readonly impulse = new T.Vector3();
  readonly chassis: RAPIER.Collider;
  readonly cage: RAPIER.Collider;
  private power = 1
  private load = 0
  private patches: {x:number;front:number;rear:number}
  freeX = 0
  freeZ = 0
  epoch = 0
  lost = 0
  readonly loose: {slot:number; body:RAPIER.RigidBody}[]=[]
  constructor(private world:RAPIER.World,private map:Layout,readonly spec:StreetCar,x:number,z:number,yaw:number){
    const front=streetFront(spec.kind)-spec.length/2
    this.patches={x:spec.track/2,front,rear:front+spec.wheelbase}
    this.body=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .enabledRotations(false,true,false).setCcdEnabled(true).setSoftCcdPrediction(.42).setCanSleep(false))
    // Yhteinen romuralliluokka: keveimpiin lisäpainot, raskaista sisusta pois.
    const mass=1500+.42*(spec.mass-1500)
    this.chassis=world.createCollider(RAPIER.ColliderDesc.roundCuboid(spec.width/2-.09,.30,spec.length/2-.09,.09)
      .setCollisionGroups(0x00080003).setFriction(.18).setRestitution(.34).setMass(mass),this.body)
    // Matala pohjalevy osuu maahan ja esteisiin. Vain autojen keskinäinen
    // turvakehikko ulottuu ylemmäs: ratkaisin ei voi erottaa keuloja pystysuunnassa.
    this.cage=world.createCollider(RAPIER.ColliderDesc.cuboid(spec.width/2+.025,1.35,spec.length/2+.045)
      .setCollisionGroups(0x00100010).setDensity(0).setFriction(.24).setRestitution(.35),this.body)
    this.place(x,z,yaw)
  }
  place(x:number,z:number,yaw:number){
    const y=ground(this.map.radius,x,z)
    this.body.setTranslation({x,y:height+y,z},true)
    this.body.setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},true)
    this.body.setLinvel(zero,true);this.body.setAngvel(zero,true)
    this.pos.set(x,y,z);this.yaw=yaw
    this.speed=this.steer=this.slip=this.freeX=this.freeZ=0
    this.epoch++
  }
  // Paikat 0..3: vasen etu, oikea etu, vasen taka, oikea taka.
  detach(dx:number,dz:number){
    if(this.loose.length>=2)return
    let slot=-1,best=Infinity
    for(let i=0;i<4;i++){
      if(this.lost&(1<<i))continue
      const d=Math.hypot((i&1?1:-1)*this.patches.x-dx,(i&2?this.patches.rear:this.patches.front)-dz)
      if(d<best){best=d;slot=i}
    }
    if(slot<0||best>2.25)return
    this.lost|=1<<slot
    const s=Math.sin(this.yaw),c=Math.cos(this.yaw),side=slot&1?1:-1
    const z=slot&2?this.patches.rear:this.patches.front,x=side*(this.patches.x+.19)
    const {radius:r}=this.spec,v=this.body.linvel(),spin=-(this.speed/r+side*9)
    const body=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(this.pos.x+c*x+s*z,this.pos.y+r+.27,this.pos.z+c*z-s*x)
      .setRotation(this.body.rotation()).setLinvel(v.x*.55+side*c*4,4.7,v.z*.55-side*s*4)
      .setAngvel({x:c*spin,y:1.9,z:-s*spin+side*3}).setLinearDamping(.47).setAngularDamping(.67).setCcdEnabled(true))
    // Irronnut rengas pomppii kuopassa, mutta ei voi nostaa autoa ilmaan tai antaa pisteitä.
    this.world.createCollider(RAPIER.ColliderDesc.roundCylinder(.085,r-.025,.025)
      .setRotation({x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2}).setCollisionGroups(0x00040007)
      .setMass(19).setFriction(.79).setRestitution(.54),body)
    this.loose.push({slot,body})
  }
  // Four tire patches. Pitch and roll are locked, so the four spring impulses
  // can be accumulated at the COM without injecting rotational energy.
  private suspension(s: number, c: number, vy: number): number {
    const p = this.body.translation();
    let lift = 0,
      contacts = 0;
    for (let i = 0; i < 4; i++) {
      if(this.lost&(1<<i))continue
      const x = (i & 1 ? 1 : -1) * this.patches.x;
      const z = i & 2 ? this.patches.rear : this.patches.front;
      const origin = this.ray.origin;
      origin.x = p.x + c * x + s * z;
      origin.y = p.y;
      origin.z = p.z + c * z - s * x;
      const hit = this.world.castRay(
        this.ray,
        height + 0.52,
        false,
        RAPIER.QueryFilterFlags.ONLY_FIXED |
          RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        0x00010001, // vain kulhon pohja, ei esteiden kattoja
      );
      if (!hit) continue;
      const grade=ground(this.map.radius,origin.x,origin.z)-ground(this.map.radius,p.x,p.z)
      lift += clamp(
        -this.world.gravity.y + (height - grade - hit.timeOfImpact) * 175 - vy * 21,
        0,
        60,
      );
      contacts++;
    }
    this.impulse.y = lift / (4-this.loose.length);
    return contacts * 0.25;
  }

  before(
    dt: number,
    throttle: number,
    steerInput: number,
    brake: boolean,
    life: number,
  ): void {
    const v = this.body.linvel(),
      scale=Math.min(1,45/Math.max(.01,Math.hypot(v.x,v.z))),
      up=clamp(v.y,-7,7);
    if(scale<1||up!==v.y){v.x*=scale;v.z*=scale;v.y=up;this.body.setLinvel(v,true)}
    const
      s = Math.sin(this.yaw),
      c = Math.cos(this.yaw);
    const fwd = -v.x * s - v.z * c,
      right = v.x * c - v.z * s;
    const rise=.144*(v.x*this.pos.x+v.z*this.pos.z)/this.map.radius
    const contact = this.suspension(s, c, v.y-rise);
    const response=1.22
    this.power=(.79+.21*life/100)*(1-.14*this.loose.length)
    const mu=this.map.grip*(this.map.season==='winter'?.87:1),
      u = Math.abs(fwd);
    throttle = clamp(throttle, -1, 1);
    this.load = brake ? 0 : Math.abs(throttle);
    // Opposite throttle is the service brake until the wheels stop.
    let change: number;
    if (brake || (fwd * throttle < 0 && u > 0.15)) {
      change =
        -Math.sign(fwd) *
        Math.min(u, dt * (brake ? 12 : 18 * this.load) * mu * this.power);
    } else if (throttle) {
      const limit = throttle > 0 ? this.spec.top*.50 : 13;
      const thrust = throttle > 0 ? this.spec.thrust*1.16 : 9;
      change =
        throttle *
        thrust *
        dt *
        (1 - (fwd / limit) ** 2) *
        this.power *
        Math.sqrt(mu);
    } else {
      change = -Math.sign(fwd) * Math.min(u, dt * (1.4 + 0.002 * fwd * fwd));
    }
    // Load the steering rack progressively; do not snap to lock on a keyboard tap.
    const tuning = clamp(response, 0.65, 1.25);
    const counter = this.steer * steerInput < 0;
    this.steer = damp(
      this.steer,
      clamp(steerInput, -1, 1),
      !steerInput
        ? 6.4
        : counter
          ? 7.3
          : (4.7 - 1.35 * Math.min(1, u / 36)) * Math.sqrt(tuning),
      dt,
    );
    // Rear lock breaks lateral traction before steering authority disappears.
    const lock = brake ? Math.min(u / 6, 1) : 0;
    const pull=((this.lost&1?1:0)-(this.lost&2?1:0))*.13
    const turn = (this.steer*(this.lost&3?.76:1)+pull) * this.spec.turn * 1.24 * this.power * (1 + lock * 0.52);
    const target =
      (tuning * 0.92 * (turn * fwd)) /
      (u + 4) /
      (1 + 0.036 * Math.max(0, u - 16));
    const spin = this.body.angvel().y;
    const y = clamp(damp(spin, target, contact * (4.6 + mu * 3.2), dt),-5,5);
    this.body.setAngvel({ x: 0, y, z: 0 }, true);
    const traction = (6.2 * mu * mu + 1.35) * (1 - lock * 0.87);
    const lateral = damp(right, 0, traction, dt) - right;
    const slide = Math.abs(right) / (3 + 0.27 * u) + lock * 0.35;
    this.slip = damp(this.slip, Math.min(1, slide) * contact, 12, dt);
    this.impulse.x = (-s * change + c * lateral) * contact;
    this.impulse.z = (-c * change - s * lateral) * contact;
    this.impulse.y *= dt;
    const downhill=1.4*dt*contact*Math.min(1,u/2)/this.map.radius
    this.impulse.x-=this.pos.x*downhill
    this.impulse.z-=this.pos.z*downhill
    this.freeX = v.x + this.impulse.x;
    this.freeZ = v.z + this.impulse.z;
    this.body.applyImpulse(this.impulse.multiplyScalar(this.body.mass()), true);
  }

  after(): void {
    const p = this.body.translation(),
      q = this.body.rotation(),
      v = this.body.linvel();
    this.pos.set(p.x, p.y - height, p.z);
    this.yaw = 2 * Math.atan2(q.y, q.w);
    this.speed = -v.x * Math.sin(this.yaw) - v.z * Math.cos(this.yaw);
  }
}
