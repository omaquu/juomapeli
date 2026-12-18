import * as T from 'three'
import { ImpactBlend } from './ImpactBlend'
import { RunnerStride } from './RunnerStride'
import { RunnerClips } from './RunnerClips'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { Look, Pose } from '../core/Types'
import { tailor, trainer } from './TeamKit'
import { fitThighs } from './kit/ThighFit'

export type Role = 'runner' | 'carrier' | 'rider' | 'beer'
const V = T.Vector3,
  Q = T.Quaternion
const names = [
  ['pelvis', 'spine005'],
  ['spine_03', 'spine003'],
  ['Head', 'face'],
  ['upperarm_l', 'upper_armL'],
  ['lowerarm_l', 'forearmL'],
  ['upperarm_r', 'upper_armR'],
  ['lowerarm_r', 'forearmR'],
  ['thigh_l', 'thighL'],
  ['calf_l', 'shinL'],
  ['thigh_r', 'thighR'],
  ['calf_r', 'shinR'],
  ['foot_l', 'footL'],
  ['foot_r', 'footR'],
  ['hand_l', 'handL'],
  ['hand_r', 'handR'],
]
const end = [0, 0, 0, 4, 13, 6, 14, 8, 11, 10, 12]
const sources: T.Group[] = []
let clips: T.AnimationClip[] = [],
  ready: Promise<void> | undefined
// FBX contains references to the original artist's external images. No map
// from the source is used; supply an empty texture without doing network I/O.
class NoMaps extends T.TextureLoader {
  override load() {
    return new T.Texture<HTMLImageElement>()
  }
}
async function load() {
  const manager = new T.LoadingManager().addHandler(/^\./, new NoMaps())
  const path = import.meta.env.BASE_URL + 'modellit/'
  const [glb, fbx] = await Promise.all([
    new GLTFLoader().loadAsync(path + 'animemaleriganimations.glb'),
    new FBXLoader(manager).loadAsync(path + 'animeGirlBase.fbx'),
  ])
  sources.push(glb.scene, fbx)
  clips = glb.animations.filter((a) =>
    /^(idle_loop|walk_loop|jog_fwd_loop|sprint_loop|jump_loop|crouch_fwd_loop|crouch_idle_loop|dance_loop)_fit$/.test(
      a.name,
    ),
  )
}
export function loadAthletes() {
  return (ready ??= load().catch((e) => {
    ready = undefined
    throw e
  }))
}

const tmp = new Q(),
  parentQ = new Q(),
  rootQ = new Q(),
  angles = new T.Euler(),
  vec = new V(),
  point = new V()
export class AthleteRig {
  private readonly impact = new ImpactBlend()
  readonly model = new T.Group()
  readonly female: boolean
  readonly joints: T.Object3D[]
  readonly rest: T.Quaternion[]
  readonly vertical: T.Quaternion[]
  readonly lengths: number[]
  readonly head: T.Group
  readonly waist: T.Group
  readonly back: T.Group
  private clips?: RunnerClips
  private stride = 0
  private flight = 0
  private runner = new RunnerStride()
  private orient = this.rotate.bind(this)
  private position = this.place.bind(this)
  private shoes: T.Group[] = []
  private clearance = 0
  private clock = 0
  private base: T.Quaternion[] = []
  private origin = new V()
  constructor(
    private root: T.Group,
    look: Look,
  ) {
    this.female = look.body === 'female'
    this.clearance = .105 * Math.max(0,look.hips??0) + .032 * Math.max(0,look.thigh??0)
    const f = +this.female
    if (!sources[f]) throw Error('Call AnimeCharacter.preload before constructing actors')
    const scene = clone(sources[f])
    this.model.add(scene)
    root.add(this.model)
    this.model.scale.setScalar(f ? 0.0113 : 1.84)
    this.model.position.z = f ? 0 : 0.092
    root.updateMatrixWorld(true)
    const mesh = scene.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh
    tailor(mesh, look)
    const nodes = (this.joints = names.map((n) => scene.getObjectByName(n[f])!))
    if (f) {
      fitThighs(mesh, [nodes[8], nodes[10]])
      this.model.updateMatrixWorld(true)
    }
    this.rest = nodes.map((b) => b.getWorldQuaternion(new Q()))
    this.base = nodes.map((b) => b.quaternion.clone())
    this.origin.copy(nodes[0].position)
    this.lengths = []
    this.vertical = this.rest.map((q, i) => {
      if (i < 3 || i > 10) return q.clone()
      const delta = nodes[end[i]].getWorldPosition(new V()).sub(nodes[i].getWorldPosition(vec))
      this.lengths[i] = delta.length()
      return new Q().setFromUnitVectors(delta.normalize(), new V(0, -1, 0)).multiply(q)
    })
    this.head = this.socket(2, 0, f ? 0.106 : 0.096, f ? 0.018 : 0.021)
    // Curl each finger toward the palm in bind space, not in world axes.
    if (f)
      scene.traverse((node) => {
        if (!/^f_(middle|ring|pinky|index)0/.test(node.name)) return
        const side = node.name.endsWith('L') ? 1 : -1
        const axis = new V(0, 0, -side).applyQuaternion(node.getWorldQuaternion(new Q()).invert())
        node.rotateOnAxis(axis, 0.84)
      })
    this.waist = this.socket(0, 0, f ? -0.038 : 0.018, f ? -0.015 : 0)
    this.back = this.socket(1, 0, 0.048, f ? -0.058 : 0)
    for (const foot of [11, 12]) {
      const shoe = this.socket(foot, 0, 0, 0)
      shoe.name = foot === 11 ? 'shoeL' : 'shoeR'
      trainer(shoe, look)
      this.shoes.push(shoe)
    }
    if (!f) this.clips = new RunnerClips(root, this.model, scene, clips, nodes, this.base, this.origin)
  }
  private socket(i: number, x: number, y: number, z: number) {
    const socket = new T.Group(),
      node = this.joints[i]
    socket.position.copy(node.getWorldPosition(vec)).add(point.set(x, y, z))
    this.root.add(socket)
    node.attach(socket)
    return socket
  }
  private turn(i: number, q: T.Quaternion, vertical = true) {
    const b = this.joints[i]
    b.parent!.getWorldQuaternion(parentQ).invert()
    b.quaternion
      .copy(parentQ)
      .multiply(rootQ)
      .multiply(q)
      .multiply((vertical ? this.vertical : this.rest)[i])
  }
  private rotate(i: number, x: number, y = 0, z = 0, twist = 0) {
    tmp.setFromEuler(angles.set(x, y, z, 'YXZ'))
    if (twist) tmp.multiply(parentQ.setFromAxisAngle(vec.set(0, 1, 0), twist))
    this.turn(i, tmp)
  }
  private place(x: number, y: number, z: number) {
    this.joints[7].getWorldPosition(point)
    this.joints[9].getWorldPosition(vec)
    this.root.worldToLocal(point.lerp(vec, 0.5))
    this.model.position.add(vec.set(x, y, z).sub(point))
  }
  private femalePose(p: Pose, v: number) {
    const f = this.stride,
      bob = 0.004 * Math.sin(this.clock * 3),
      jump = p.air ? 1 : 0,
      c = p.crawl ? 1 : 0
    this.rotate(0, 0.04 * Math.sin(f) * v + 0.2 * v, 0.08 * v * Math.sin(f))
    this.rotate(1, 0.15 * v + 0.78 * c, -0.13 * v * Math.sin(f), -0.035 * Math.sin(f) * v)
    this.rotate(2, 0.04 * v + 0.3 * c, 0.06 * Math.sin(this.clock * 1.7), 0.018 * Math.cos(f))
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1,
        step = Math.sin(f) * s,
        back = Math.max(0, Math.cos(f) * s)
      // Fold the lower leg back during flight. Adding a kick to a full stride
      // put the leading boot through the wall before the capsule even arrived.
      const tuck = T.MathUtils.smoothstep(this.flight, 0, 1)
      const thigh = T.MathUtils.lerp(-0.08 - (0.25 + 0.72 * step) * v - 0.55 * c, (i ? -.5 : -.94) - .08 * step, tuck)
      const shin = T.MathUtils.lerp(thigh + 0.16 + v * (0.22 + 1.04 * back) + 1.12 * c, (i ? 1.02 : .75) - .08 * step, tuck)
      this.rotate(7 + 2 * i, thigh, 0, s * 0.044)
      this.rotate(8 + 2 * i, shin, 0, s * 0.044)
      this.rotate(11 + i, 0.53 * Math.max(shin - 0.35, 0), s * 0.09)
      const upper = 0.11 + v * (0.41 + 0.87 * step) + 0.4 * jump + 0.07 * s * Math.sin(f)
      const gap=this.clearance*(1-.75*v)
      this.rotate(3 + 2 * i, upper, 0, s * (0.23 + 0.09 * v + gap))
      this.rotate(4 + 2 * i, upper - 0.34 - v * 1.1 - 0.6 * jump, 0, s * (.11+gap))
    }
    // Match standing height to the measured links even when ground() yields
    // to the airborne phase. Preserve the authored stride and boot allowance.
    const stance = this.lengths[7] + this.lengths[8] + 0.118
    this.place(0.014 * v * Math.cos(f), stance + bob - 0.245 * c + v * (0.028 * Math.cos(f * 2) - 0.066), 0)
  }
  // Two-link solve in actor coordinates. A fixed world elbow pole keeps the
  // hands on the same side of each handle throughout the stride.
  reach(i: number, target: T.Vector3, pole: T.Vector3) {
    this.clips?.grip(i)
    const arm = 3 + i * 2,
      shoulder = this.root.worldToLocal(this.joints[arm].getWorldPosition(new V()))
    const ray = target.sub(shoulder),
      a = this.lengths[arm],
      b = this.lengths[arm + 1]
    const d = T.MathUtils.clamp(ray.length(), Math.abs(a - b) + 0.002, a + b - 0.001)
    ray.normalize()
    const along = (a * a + d * d - b * b) / (2 * d)
    const elbow = pole
      .addScaledVector(ray, -ray.dot(pole))
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, a * a - along * along)))
      .addScaledVector(ray, along)
    this.turn(arm, tmp.setFromUnitVectors(vec.set(0, -1, 0), elbow.clone().normalize()))
    this.turn(arm + 1, tmp.setFromUnitVectors(vec.set(0, -1, 0), ray.multiplyScalar(d).sub(elbow).normalize()))
  }
  private carry(role: Role, p: Pose, v: number) {
    const balance = T.MathUtils.clamp(p.balance, -1, 1),
      t = this.stride
    if (role === 'rider') {
      this.rotate(0, 0.02, 0, -0.08 * balance)
      this.rotate(1, 0.1, 0, -0.32 * balance)
      this.rotate(2, 0.02, 0.08 * Math.sin(t), -0.26 * balance)
      for (let i = 0; i < 2; i++) {
        const s = i ? -1 : 1
        this.rotate(7 + i * 2, -1.34, s * (this.female ? 0.57 : 0.36))
        this.rotate(8 + i * 2, 0.77 + 0.06 * Math.sin(t) * v, s * 0.046, -s * 0.07)
        this.rotate(11 + i, 0.45, s * 0.15)
      }
      this.place(0, 0.026 * v * Math.cos(2 * t), 0)
    }
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1
      if (role === 'beer') this.reach(i, new V(s * 0.35, 1.11, 0.302), new V(s * 0.34, -0.8, -1))
      if (role === 'rider') this.reach(i, new V(s * 0.136, 0.37, 0.354), new V(s, 0.64, 0))
      if (role === 'carrier') this.reach(i, new V(s * 0.29, 0.94, -0.063), new V(s * 0.7, 0, -1))
    }
  }
  // Prone shuffle under the .83 m clearance. Angles are measured in the
  // character frame; the passenger lies along the spine instead of standing up.
  private crawl(role: Role, v: number) {
    const rider = role === 'rider',
      wave = Math.sin(this.stride) * v
    this.rotate(0, 1.46)
    this.rotate(1, 1.42, 0.09 * wave)
    this.rotate(2, 1.02, -0.08 * wave)
    this.place(0, rider ? -0.553 : 0.228, rider ? 0.06 : -0.26)
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1,
        step = s * wave
      this.rotate(7 + i * 2, 1.29 - 0.18 * step, 0, s * (rider ? 0.45 : 0.17 + 0.19 * step))
      this.rotate(8 + i * 2, 1.81 + 0.19 * step, 0, -s * 0.1)
      this.rotate(11 + i, 1.46)
      this.rotate(3 + i * 2, -0.53 + 0.52 * step, 0, s * 0.47)
      this.rotate(4 + i * 2, -1.47 + 0.15 * step, 0, -s * 0.24)
      if (role === 'beer') this.reach(i, new V(s * 0.34, 0.34, 0.31), new V(s * 0.4, -1, -1))
    }
  }
  private ground(speed: number) {
    let low = Infinity
    for (const shoe of this.shoes) {
      shoe.updateWorldMatrix(true, false)
      for (const z of [-0.074, 0.184]) {
        point.set(0, this.female ? -0.126 : -0.093, z).applyMatrix4(shoe.matrixWorld)
        low = Math.min(low, this.root.worldToLocal(point).y)
      }
    }
    // Keep the aerial phase of a fast stride, not floor penetration.
    const pin = this.female ? Number(speed < 2.1) : 1 - T.MathUtils.smoothstep(this.runner.speed, 1.65, 2.5)
    this.model.position.y -= T.MathUtils.clamp(low, -0.09, 0.09 * pin)
  }
  private fall(rig: Float32Array) {
    for (let i = 0; i < 11; i++) {
      // Rapier left is -X; both art rigs label their +X limbs left.
      const index = [0, 1, 2, 5, 6, 3, 4, 9, 10, 7, 8][i]
      tmp
        .fromArray(rig, index * 7 + 3)
        .normalize()
        .premultiply(parentQ.copy(rootQ).invert())
      this.turn(i, tmp)
      if (i === 8 || i === 10) this.turn(i === 8 ? 11 : 12, tmp)
    }
    vec.fromArray(rig)
    this.root.worldToLocal(vec)
    this.place(vec.x, vec.y, vec.z)
  }
  update(dt: number, p: Pose, role: Role, rig?: Float32Array) {
    this.impact.capture(this.model, this.joints, p.down && !!rig && rig.length >= 77 && role !== 'rider', dt)
    this.root.getWorldQuaternion(rootQ)
    this.model.position.set(0, 0, this.female ? 0 : 0.092)
    this.model.quaternion.identity()
    this.joints.forEach((b, i) => b.quaternion.copy(this.base[i]))
    this.joints[0].position.copy(this.origin)
    this.clock += dt
    this.flight = T.MathUtils.clamp(this.flight + dt * (p.air && !p.down ? 7 : -10), 0, 1)
    this.stride += dt * (p.speed < 0.1 ? 1.8 : 5 + p.speed * 0.98)
    const v = T.MathUtils.clamp(p.speed / 4, 0, 1)
    if (this.female) this.femalePose(p, v)
    else this.runner.update(dt, p, this.lengths, this.orient, this.position, this.clips, role)
    // The simulation already raises the actor root during a jump. Keep the
    // GLB sole clear of that plane before touchdown, not just on landing.
    if (!p.down && !p.crawl && (!p.air || !this.female) && role !== 'rider') this.ground(p.speed)
    if (p.down && rig && rig.length >= 77 && role !== 'rider') {
      this.fall(rig)
    } else if (p.crawl) {
      this.crawl(role, v)
      // Team may already have lowered and pitched the rider attachment.
      if (role === 'rider' && this.root.position.y < 0.8) {
        this.model.quaternion.copy(this.root.quaternion).invert()
        this.place(0, this.female ? -0.013 : 0.012, this.female ? 0.06 : 0)
      }
    } else if (role !== 'runner') {
      this.carry(role, p, v)
      if (role === 'rider' && p.down) {
        const pitch = rig?.length
          ? tmp.fromArray(rig, 10).normalize().premultiply(parentQ.copy(rootQ).invert())
          : tmp.setFromAxisAngle(vec.set(1, 0, 0), 1.45)
        this.model.quaternion.copy(pitch)
        // Express the offset in the carrier frame even if Team has already
        // lowered and pitched the rider root for a fall.
        point
          .set(0.34, 0.35, -0.36)
          .sub(this.root.position)
          .applyQuaternion(parentQ.copy(this.root.quaternion).invert())
        this.place(point.x, point.y, point.z)
      }
    }
    this.impact.apply(this.model, dt)
  }
  dispose() {
    this.clips?.dispose()
  }
}
