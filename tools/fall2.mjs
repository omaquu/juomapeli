// node --import tsx tools/fall2.mjs (production worker classes, actual Rapier WASM)
import assert from 'node:assert/strict'
import { test } from 'node:test'
import R from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'
import { PhysicsSimulation } from '../src/core/PhysicsSimulation.ts'
import { neutral } from './physicsFixture.mjs'
await R.init()
const ground = { x: 0, z: 0, y: -0.5, w: 30, d: 60, h: 1 }
const wall = { x: 0, z: -8, y: 2, w: 20, d: 1, h: 4 }
const make = (mode = 'solo', boxes = [ground, wall], rhythm = false) =>
  new PhysicsSimulation({
    mode,
    spawnX: 0,
    rhythm,
    course: { boxes, checks: [0], path: [], finish: 25, water: [22, 24] },
  })
function impact(s, jump = -1, controls = {}) {
  for (let n = 0; n < 180 && !s.pose.down; n++) s.tick({ ...neutral, z: -1, jump: n === jump, ...controls })
  assert(s.pose.down)
  const rig = s.frame().rig
  assert.equal(rig.length, 77)
  return rig
}
const rot = (rig, i) => new Quaternion().fromArray(rig, i * 7 + 3).normalize()
const flex = (rig, i) => rot(rig, i - 1).angleTo(rot(rig, i))

test('opposite balance inputs tip the head to opposite sides', () => {
  for (const balance of [-1, 1]) {
    const s = make('solo', [ground])
    impact(s, -1, { balance })
    for (let n = 0; n < 15; n++) s.tick(neutral)
    const head = s.rag.bodies.get('head').translation()
    assert(head.x * balance > 0.2, 'no side-dependent tumble')
    s.dispose()
  }
})

test('blocked stride retains bent legs, released grip and airborne momentum', () => {
  const samples = []
  for (const jump of [-1, 60, 92]) {
    const s = make(),
      rig = impact(s, jump)
    const vy = s.runner.vy,
      hip = s.rag.bodies.get('hips').linvel().y
    samples.push({ jump, vy, hip, knees: [flex(rig, 8), flex(rig, 10)], elbow: flex(rig, 4) })
    s.dispose()
  }
  console.log(samples)
  assert(samples[1].vy < -3 && samples[1].hip < -2 && samples[2].vy > 3 && samples[2].hip > 2)
  for (const sample of samples) assert(Math.max(...sample.knees) > 0.5 && sample.elbow > 0.1)
})

const v = (a) => new Vector3().copy(a)
const pivot = (body, anchor) =>
  v(anchor).applyQuaternion(new Quaternion().copy(body.rotation())).add(body.translation())
test('all modes: constrained joints, contacts, thin wall, get-up, remount', () => {
  const stats = []
  for (const mode of ['hub', 'solo', 'coop', 'beer', 'bags', 'paper']) {
    const sheet = { ...wall, z: -5.04, d: 0.08 }
    const s = make(mode, [ground, sheet], mode === 'coop')
    if (mode === 'hub') {
      for (let i = 0; i < 70; i++) s.tick({ ...neutral, z: -1 })
      s.push(0, -8)
    }
    impact(s)
    const w = s.track.world,
      joints = w.impulseJoints.getAll()
    assert.equal(joints.length, 10)
    for (const joint of joints.filter((j) => !(j instanceof R.RevoluteImpulseJoint))) {
      for (const axis of [R.JointAxis.AngX, R.JointAxis.AngY, R.JointAxis.AngZ]) {
        assert(w.impulseJoints.raw.jointLimitsEnabled(joint.handle, axis))
      }
    }
    const stat = { mode, gap: 0, hip: 0, shoulder: 0, twist: 0, hinge: 0, depth: 0, rest: 0, contact: false }
    for (let k = 0; k < (mode === 'hub' ? 90 : 210); k++) {
      const { rig } = s.frame()
      assert.equal(rig.length, 77)
      assert(rig.every(Number.isFinite))
      for (const j of joints) {
        const a = j.body1(),
          b = j.body2()
        assert(!j.contactsEnabled())
        stat.gap = Math.max(stat.gap, pivot(a, j.anchor1()).distanceTo(pivot(b, j.anchor2())))
        const q = new Quaternion()
          .copy(a.rotation())
          .invert()
          .multiply(new Quaternion().copy(b.rotation()))
          .normalize()
        if (j instanceof R.RevoluteImpulseJoint) {
          const angle = 2 * Math.atan2(q.x * Math.sign(q.w), Math.abs(q.w))
          stat.hinge = Math.max(stat.hinge, angle - j.limitsMax(), j.limitsMin() - angle, 2 * Math.hypot(q.y, q.z))
        } else {
          const name = a === s.rag.bodies.get('hips') ? 'hip' : 'shoulder'
          stat[name] = Math.max(stat[name], 2 * Math.acos(Math.abs(q.w)))
          stat.twist = Math.max(stat.twist, 2 * Math.asin(Math.abs(q.y)))
        }
      }
      for (const body of s.rag.bodies.values()) {
        for (let i = 0; i < body.numColliders(); i++) {
          const c = body.collider(i),
            pos = c.translation(),
            q = c.rotation()
          assert(pos.z > -5.04, 'wall crossing')
          const y = new Vector3(0, 1, 0).applyQuaternion(new Quaternion().copy(q))
          stat.depth = Math.max(
            stat.depth,
            c.radius() + Math.abs(y.y) * (c.halfHeight() || 0) - pos.y,
            c.radius() + Math.abs(y.z) * (c.halfHeight() || 0) - pos.z - 5,
          )
          if (!stat.contact)
            w.contactPairsWith(c, (other) => {
              if (!other.parent())
                w.contactPair(c, other, (m) => {
                  if (m.numSolverContacts()) stat.contact = true
                })
            })
        }
        if (k >= 190) stat.rest = Math.max(stat.rest, v(body.linvel()).length())
      }
      s.tick(neutral)
    }
    stats.push(stat)
    for (let i = 0; s.pose.down && i < 15; i++) s.tick({ ...neutral, rise: true })
    assert(!s.pose.down && s.frame().rig.length === 0 && w.impulseJoints.len() === 0)
    if (mode === 'coop') {
      assert.equal(s.pose.remount, 0)
      for (let i = 0; i < 61; i++) s.tick(neutral)
      assert.equal(s.pose.remount, undefined)
    }
    s.dispose()
  }
  console.table(stats)
  for (const r of stats) {
    assert(r.hip < 2.1 && r.shoulder < 2.7 && r.twist < 1.1, 'excess ball-joint rotation')
    assert(r.gap < 0.035 && r.hinge < 0.14, 'broken pivot or reversed hinge')
    assert(r.depth < 0.035 && r.contact && r.rest < 0.22, 'bad terrain contact or jitter')
  }
})
