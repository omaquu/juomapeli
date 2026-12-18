import R from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'
import { joints, type Joint, type Pose } from '../core/Types'
import { RagdollStride } from './RagdollStride'

type Part = {
  x: number
  y: number
  r: number
  half: number
  mass: number
  parent?: Joint
  pivot?: number
  limits?: [number, number]
}
function arm(side: number, lower: boolean): Part {
  return lower
    ? {
        x: side * 0.209,
        y: 1.0,
        r: 0.061,
        half: 0.117,
        mass: 1.75,
        parent: side > 0 ? 'rightUpperArm' : 'leftUpperArm',
        pivot: 1.155,
        limits: [-2.37, 0],
      }
    : { x: side * 0.209, y: 1.285, r: 0.07, half: 0.071, mass: 2.4, parent: 'chest', pivot: 1.415 }
}
function leg(side: number, lower: boolean): Part {
  return lower
    ? {
        x: side * 0.105,
        y: 0.292,
        r: 0.076,
        half: 0.172,
        mass: 4,
        parent: side > 0 ? 'rightUpperLeg' : 'leftUpperLeg',
        pivot: 0.525,
        limits: [0, 2.38],
      }
    : { x: side * 0.105, y: 0.7325, r: 0.095, half: 0.13, mass: 7.7, parent: 'hips', pivot: 0.94 }
}
// Rest heights in metres; the art anchors the midpoint of the two thighs
// at the pelvis body. The protocol's first limb pair is the -X side.
const parts: Record<Joint, Part> = {
  hips: { x: 0, y: 0.94, r: 0.156, half: 0.025, mass: 11 },
  chest: { x: 0, y: 1.246, r: 0.164, half: 0.091, mass: 15, parent: 'hips', pivot: 1.21, limits: [-0.32, 0.56] },
  head: { x: 0, y: 1.636, r: 0.153, half: 0.028, mass: 5, parent: 'chest', pivot: 1.485, limits: [-0.4, 0.46] },
  leftUpperArm: arm(-1, false),
  leftLowerArm: arm(-1, true),
  rightUpperArm: arm(1, false),
  rightLowerArm: arm(1, true),
  leftUpperLeg: leg(-1, false),
  leftLowerLeg: leg(-1, true),
  rightUpperLeg: leg(1, false),
  rightLowerLeg: leg(1, true),
}
const X = new Vector3(1, 0, 0),
  Y = new Vector3(0, 1, 0),
  Z = new Vector3(0, 0, 1)

// Rapier 0.21 returns a GenericImpulseJoint for spherical descriptors.
// Use the typed WASM set for both stops and motors; axes, not bitmasks.
function socket(world: R.World, j: R.ImpulseJoint, arm: boolean, side: number) {
  const raw = world.impulseJoints.raw
  const stop = (axis: number, lo: number, hi: number, target: number) => {
    raw.jointSetLimits(j.handle, axis, lo, hi)
    raw.jointConfigureMotorPosition(j.handle, axis, target, arm ? 10 : 16, arm ? 4.7 : 5.5)
    raw.jointSetMotorMaxForce(j.handle, axis, arm ? 6 : 14)
  }
  stop(R.JointAxis.AngX, arm ? -1.65 : -1.55, arm ? 1.12 : 0.45, arm ? 0.1 : -0.24)
  const twist = arm ? 0.61 : 0.38
  stop(R.JointAxis.AngY, -twist, twist, 0)
  const out = arm ? 1.19 : 0.64
  stop(R.JointAxis.AngZ, side > 0 ? -0.12 : -out, side > 0 ? out : 0.12, side * (arm ? 0.24 : 0.08))
}

export class RagdollController {
  private bodies = new Map<Joint, R.RigidBody>()
  private world: R.World
  constructor(world: R.World, p: Pose, vx: number, vz: number, vy = 0, stride?: RagdollStride) {
    this.world = world
    if (!stride) {
      stride = new RagdollStride()
      const sample = { ...p, down: false, speed: Math.hypot(vx, vz) }
      for (let i = 0; i < 24; i++) stride.tick(sample)
    }
    const yaw = new Quaternion().setFromAxisAngle(Y, p.yaw)
    const clearance = new Vector3(),
      origin = new Vector3(p.x, p.y + 0.85, p.z)
    const spin = new Vector3(Math.min(2.4, Math.hypot(vx, vz) * 0.31), 0, p.balance * 2.7).applyQuaternion(yaw)
    for (const [i, name] of joints.entries()) {
      const a = parts[name],
        pose = stride.segment(i)
      const parent = a.parent && this.bodies.get(a.parent)
      const q = yaw.clone(),
        pos = new Vector3(p.x, p.y + stride.height, p.z)
      const omega = spin.clone(),
        vel = new Vector3(vx, vy, vz)
      const u = new Vector3(),
        v = new Vector3()
      if (parent && a.parent) {
        const b = parts[a.parent]
        u.set(a.x - b.x, a.pivot! - b.y, 0)
        v.y = a.pivot! - a.y
        if (a.limits) {
          q.copy(parent.rotation())
          omega.copy(parent.angvel())
          pose.pitch = Math.max(a.limits[0], Math.min(a.limits[1], pose.pitch))
        }
      }
      q.multiply(new Quaternion().setFromAxisAngle(Z, pose.roll * (a.limits ? 0 : 1)))
      q.multiply(new Quaternion().setFromAxisAngle(X, pose.pitch))
      omega.addScaledVector(X.clone().applyQuaternion(q), 0.58 * pose.rate)
      if (parent) {
        // Both pivot position and velocity must agree at the first solve.
        const upper = u.clone().applyQuaternion(new Quaternion().copy(parent.rotation()))
        const lower = v.clone().applyQuaternion(q)
        pos.copy(parent.translation()).add(upper).sub(lower)
        vel
          .copy(parent.linvel())
          .add(new Vector3().copy(parent.angvel()).cross(upper))
          .sub(omega.clone().cross(lower))
      }
      const body = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(pos.x, pos.y, pos.z)
          .setRotation(q)
          .setLinvel(vel.x, vel.y, vel.z)
          .setAngvel(omega)
          .setLinearDamping(0.42)
          .setAngularDamping(1.95)
          .setCcdEnabled(true)
          .setAdditionalSolverIterations(7),
      )
      world.createCollider(
        R.ColliderDesc.capsule(a.half, a.r).setMass(a.mass).setCollisionGroups(0x40005).setFriction(0.84),
        body,
      )
      // Shoes follow the shins in AthleteRig. Include the whole sole in CCD,
      // but keep its mass in the shin so the pivot velocity stays valid.
      if (name === 'leftLowerLeg' || name === 'rightLowerLeg') {
        world.createCollider(
          R.ColliderDesc.capsule(0.098, 0.057)
            .setRotation(new Quaternion().setFromAxisAngle(X, Math.PI / 2))
            .setTranslation(0, -0.296, 0.056)
            .setMass(0)
            .setCollisionGroups(0x40005)
            .setFriction(0.94),
          body,
        )
      }
      this.bodies.set(name, body)
      // The runner's collision box omits swinging limbs. Sweep from inside
      // that box so a raised knee can't spawn beyond a thin obstacle.
      for (let k = 0; k < body.numColliders(); k++) {
        const c = body.collider(k)
        const ray = new Vector3().copy(c.translation()).sub(origin)
        const hit = world.castShape(origin, c.rotation(), ray, c.shape, 0.003, 1, true, undefined, 0x40001)
        if (!hit) continue
        const n = hit.normal1
        const deficit = -ray.dot(n) * (1 - hit.time_of_impact) - clearance.dot(n)
        if (deficit > 0) clearance.addScaledVector(n, deficit)
      }
      if (!parent) continue
      const joint = world.createImpulseJoint(
        a.limits ? R.JointData.revolute(u, v, X) : R.JointData.spherical(u, v),
        parent,
        body,
        true,
      )
      joint.setContactsEnabled(false)
      if (a.limits && joint instanceof R.RevoluteImpulseJoint) {
        joint.setLimits(...a.limits)
        joint.configureMotorPosition(i < 3 ? 0 : i < 7 ? -0.65 : 0.49, i < 3 ? 26 : 9, 4.7)
        joint.setMotorMaxForce(i < 3 ? 12 : 5)
      }
      if (!a.limits) socket(world, joint, a.parent === 'chest', Math.sign(a.x))
    }
    if (clearance.lengthSq() > 0) {
      for (const body of this.bodies.values())
        body.setTranslation(new Vector3().copy(body.translation()).add(clearance), true)
    }
  }
  hips() {
    return this.bodies.get('hips')!.translation()
  }
  write(out: Float32Array) {
    let i = 0
    for (const b of this.bodies.values()) {
      const p = b.translation(),
        q = b.rotation()
      out[i++] = p.x
      out[i++] = p.y
      out[i++] = p.z
      out[i++] = q.x
      out[i++] = q.y
      out[i++] = q.z
      out[i++] = q.w
    }
  }
  dispose() {
    for (const body of this.bodies.values()) this.world.removeRigidBody(body)
  }
}
