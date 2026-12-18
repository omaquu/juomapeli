import assert from 'node:assert/strict'
import { decode, encode, layout, legal, recipe, type Plan } from '../src/maps/Blueprint'
import { props } from '../src/maps/Fields'
import { valid } from '../src/network/Protocol'
import { blank, changeUse } from '../src/maps/Library'
const empty = blank()
changeUse(empty, 'crate')
assert.deepEqual(decode(encode(empty)).dots, [])
const base = recipe(),
  legacy = 'K2.AAAqClJhbnRhcmFsbGkAAQgCAAIqBAADSQIABGkDAAWMCgAGrAYAB2wHAAgHCgAJrAYACioEAAuLAwAMSQIADQoJAA6rBQAPawgAEIwG.11252fl'
assert.equal(encode(base), legacy)
assert.deepEqual(decode(legacy), base)
function check(p: Plan) {
  const c = encode(p)
  assert(c.startsWith('K3.'))
  assert(c.length <= 4096)
  assert.deepEqual(decode(c), p)
  assert(valid({ t: 'pin', id: 'local', code: c }))
  assert(!legal(c + 'x'))
  assert(!legal(c.slice(0, -2)))
  assert(!legal(c.replace('K3.', 'K2.')))
  return c.length
}
const route: Plan = {
  ...recipe(999999, 48, 'Ä'.repeat(28)),
  use: 'track',
  weather: 'snow',
  view: 'meadow',
  season: 'spring',
  checks: Array.from({ length: 64 }, (_, i) => i + 0.1),
  dots: Array.from({ length: 128 }, (_, i) => ({ kind: props[i % props.length], x: i % 2 ? 3.4 : -3.4, z: -i - 0.1 })),
}
const hunt: Plan = {
  ...route,
  use: 'hunt',
  radius: 80,
  controls: Array.from({ length: 20 }, (_, i) => ({ x: 80 - i, z: -80 + i })),
  dots: route.dots!.map((v, i) => ({ ...v, z: 60 - i })),
}
delete hunt.checks
console.log(
  'K3 lengths:',
  [
    route,
    hunt,
    { ...base, use: 'derby', radius: 55, dots: [{ kind: 'rock', x: 33, z: 0 }] },
    { ...base, use: 'crate', radius: 12, dots: [] },
    { ...base, checks: [] },
    { ...base, season: 'winter' },
  ].map((p) => check(p as Plan)),
)
for (const bad of [
  { checks: [0] },
  { checks: [layout(base).finish] },
  { checks: [2, 1] },
  { checks: [1, 1] },
  { checks: [3.05] },
  { checks: Array.from({ length: 65 }, (_, i) => i + 1) },
  { dots: Array(129).fill(route.dots![1]) },
  { dots: [{ kind: 'log', x: -3.5, z: -5 }] },
  { dots: [{ kind: 'log', x: 3, z: 2 }] },
  { dots: [{ kind: 'bad', x: 1, z: -4 }] },
  { use: 'hunt', controls: [{ x: NaN, z: 0 }] },
  { use: 'hunt', controls: [{ x: 0, z: 32.1 }] },
  { use: 'hunt', controls: Array(21).fill({ x: 1, z: 2 }) },
  { use: 'derby', radius: 21 },
  { use: 'crate', radius: 29 },
  { use: 'crate', dots: [{ x: 8, z: 8, kind: 'rock' }] },
  { weather: 'drizzle' },
  { view: 'desert' },
  { season: 'cold' },
  { use: 'n/a' },
])
  assert.throws(() => encode({ ...base, ...bad } as Plan), JSON.stringify(bad))
for (const bad of [{ checks: ['1'] }, { dots: [{ x: null, z: -2, kind: 'rock' }] }, { use: 'hunt', radius: '32' }])
  assert.throws(() => encode({ ...base, ...bad } as unknown as Plan))
assert(!legal('K3.' + 'a'.repeat(4096) + '.ab'))
console.log('PASS K2 reference, K3 limits, roundtrip, network and corrupt codes')
