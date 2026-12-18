import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { props, type Field } from '../src/maps/Fields'
import { huntCourse, moveRunner } from '../src/festival/quests/huntCourse'
import { course } from '../src/festival/quests/course'
const base: Field = { use: 'hunt', controls: [{ x: 0, z: -5 }], radius: 20 }
for (const kind of props) {
  const c = huntCourse(77, { ...base, dots: [{ x: 0, z: 0, kind }] }),
    p = c.spots[0].clone()
  for (let i = 0; i < 30; i++) moveRunner(c, p, 0, -0.86)
  assert(Math.abs(p.z - c.blocks[0].radius - 0.36) < 1e-6, kind)
  console.log(kind, p.z)
}
const wall = huntCourse(77, {
  ...base,
  dots: Array.from({ length: 13 }, (_, i) => ({ kind: 'fence', x: i * 3.3 - 19.8, z: 0 })),
})
assert(wall.blocks.filter((b) => b.kind === 'fence').length < 13, 'suljettuun aitaan on jätettävä aukko')
const crowded = huntCourse(77, {
  ...base,
  controls: [-16, 16].flatMap((z) => Array.from({ length: 9 }, (_, i) => ({ x: i * 4 - 16, z }))),
})
assert(
  crowded.spots.slice(0, -1).every((s) => s.distanceTo(crowded.spots.at(-1)!) > 3),
  'pullo ei saa olla rastin kohdalla',
)
for (let seed = 0; seed < 60; seed++) {
  assert.deepEqual(huntCourse(seed).spots, course(seed).spots)
  for (const radius of [20, 32, 80]) {
    const controls = [
      { x: radius, z: radius },
      { x: -radius, z: -radius },
      { x: -radius, z: -radius },
      { x: 0, z: -radius },
    ]
    const c = huntCourse(seed, { ...base, radius, controls }),
      p = c.spots[0].clone()
    assert.deepEqual(
      c.spots.slice(1, -1),
      controls.map((s) => new Vector3(s.x, 0, s.z)),
    )
    for (const goal of c.spots.slice(1)) {
      moveRunner(c, p, goal.x - p.x, goal.z - p.z)
      assert(p.distanceTo(goal) < 1e-6, 'vapaa rastiväli')
    }
    assert(c.limit >= 75)
    if (radius === 80) assert(c.limit > 75)
  }
}
console.log('60 siementä, oletus + kolme kokoa: reunarastit, päällekkäiset rastit, pullon saavutettavuus OK')
