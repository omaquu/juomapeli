import assert from 'node:assert/strict'
import { displacement } from '../src/entities/kit/squeeze/Backend.ts'
assert.equal(displacement(0), -1)
assert.ok(displacement(1.5) > 0.1)
for (const x of [3.5, 4, Infinity, NaN]) assert.equal(displacement(x), 0)
let volume = 0
for (let i = -112; i <= 112; i++) {
  const y = displacement(i / 32)
  assert.ok(y >= -1 && y < 1)
  assert.equal(y, displacement(-i / 32))
  volume += y / 32
}
assert.ok(Math.abs(volume) < 1e-5, `area residual ${volume}`)
console.log({ volume, profile: Array.from({ length: 15 }, (_, i) => displacement(i / 4)) })
