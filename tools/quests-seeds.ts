import { strict as assert } from 'node:assert'
import { course } from '../src/festival/quests/course'
const maps = new Set<string>()
for (let seed = 0; seed < 256; seed++) {
  const data = course(seed),
    { spots, trees, lake } = data
  assert.deepEqual(data, course(seed))
  maps.add(JSON.stringify(spots))
  assert(lake.z < -20 && lake.z > -40 && Math.abs(lake.x) < 18)
  assert(trees.length > 60)
  for (let i = 1; i < spots.length; i++) {
    const p = spots[i - 1],
      t = spots[i]
    assert(t.z < p.z - 10 && t.z >= -60 && Math.abs(t.x) < 20)
    for (const tree of trees) {
      const v = t.clone().sub(p)
      const k = Math.max(0, Math.min(1, tree.clone().sub(p).dot(v) / v.lengthSq()))
      assert(p.clone().addScaledVector(v, k).distanceTo(tree) > 1.6)
    }
  }
}
assert.equal(maps.size, 256)
console.log('256 seeds: safe corridors, distinct targets, lake bounds, replay OK')
