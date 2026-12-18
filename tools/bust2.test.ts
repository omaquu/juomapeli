import assert from 'node:assert/strict'
import { Vector3, Group, Bone } from 'three'
import { sculptBust } from '../src/entities/kit/Bust'
import { bustMotion } from '../src/entities/kit/BustMotion'
for (const s of [1, -1]) {
  const p = new Vector3(0.067 * s, 1.3, 0.16)
  const move = (master: number, side: number, other = 0, at = p) => {
    const v = at.clone()
    sculptBust(v, master, s > 0 ? side : other, s > 0 ? other : side)
    return v.sub(at)
  }
  assert.equal(move(0, 0).length(), 0)
  assert.equal(move(0, 0, 1).length(), 0)
  const a = move(0, 1),
    b = move(0, -1),
    c = move(1, 0)
  assert(a.x * s > 0.003 && a.y < -0.002 && a.z > 0.01 && a.length() < 0.026)
  assert(b.x * s < -0.003 && b.y > 0.002 && b.z < -0.01)
  assert(c.x * s > 0.002 && c.y < -0.002)
  for (const fixed of [
    [0.06, 1.3, -0.08],
    [0.06, 1.46, 0.1],
    [0.2, 1.335, 0.06],
    [0.06, 1.1, 0.12],
  ])
    assert.equal(move(1, 1, 1, new Vector3(...fixed)).length(), 0)
}
console.log('Bilateral XYZ, master and fixed boundaries OK')

const brakes = [30, 60, 144].map((hz) => {
  const root = new Group(),
    spine = new Bone(),
    bone = new Bone()
  bone.name = 'tits_L'
  root.add(spine)
  spine.add(bone)
  root.updateMatrixWorld(true)
  const step = bustMotion(spine)
  step(root, 0, 8, 1)
  let peak = 0
  for (let n = 0; n < hz; n++) {
    step(root, 1 / hz, 0, 1)
    peak = Math.max(peak, bone.position.z * 1000)
  }
  assert(bone.position.length() < 1e-6)
  return peak
})
console.log('Brake mm at 30, 60 and 144 Hz:', brakes)
assert(Math.min(...brakes) > 6 && Math.max(...brakes) - Math.min(...brakes) < 1)
const root = new Group(),
  spine = new Bone(),
  bone = new Bone()
bone.name = 'tits_R'
root.add(spine)
spine.add(bone)
root.updateMatrixWorld(true)
const step = bustMotion(spine),
  clock = Date.now
let ms = 0
try {
  Date.now = () => ms
  for (let n = 0; n < 40; n++) {
    ms += 1000 / 60
    root.position.y = n < 20 ? 0.03 * Math.cos(n * 0.5) : 1
    step(root, n === 0 || n === 20 ? 0 : 1 / 60, 0, 1)
    if (n === 19) assert(bone.position.length() > 0.001)
    if (n >= 20) assert(bone.position.length() < 1e-8, 'residual spring after teleport')
  }
} finally {
  Date.now = clock
}
