import assert from 'node:assert/strict'
import { compass, routeBook, survey } from '../src/festival/quests/huntCompass'
import { huntCourse, moveRunner } from '../src/festival/quests/huntCourse'
import { props } from '../src/maps/Fields'

const origin = { x: 0, z: 0 }
for (const [i, [x, z]] of [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].entries()) {
  assert.equal(survey(origin, { x, z }).degrees, i * 45)
}
for (const fps of [10, 30, 60, 120]) {
  const turn = compass(), keys = new Set(['KeyX']), taps = new Set<string>()
  for (let i = 0; i < fps; i++) turn({ keys, taps }, 1 / fps)
  keys.clear()
  assert.equal(turn({ keys, taps }, 0), 76)
  taps.add('KeyZ')
  assert.equal(turn({ keys, taps }, 0), 75)
}
for (let seed = 0; seed < 200; seed++) {
  const c = huntCourse(seed), book = routeBook(c)
  assert.equal(book.length, 3)
  for (const [i, { course, clue }] of book.entries()) {
    const from = c.spots[i], to = c.spots[i + 1], p = from.clone()
    const [, bearing, metres] = course.match(/^(\d+)° · (\d+) m$/)!
    const angle = Number(bearing) * Math.PI / 180
    moveRunner(c, p, Math.sin(angle) * Number(metres), -Math.cos(angle) * Number(metres))
    assert(p.distanceTo(to) < 1.42, `Reitti ${seed}, väli ${i + 1}`)
    const b = c.blocks.find(b => b.kind === ['hut', 'rock', 'tower'][i])!
    const range = Math.round(Math.hypot(b.x - to.x, b.z - to.z))
    const name = ['Punaiselta mökiltä', 'Lohkareelta', 'Lipputornilta'][i]
    assert(clue.includes(`${name} ${range} m `), clue)
  }
}
for (const [i, kind] of props.entries()) {
  const c = huntCourse(12, { use: 'hunt', controls: [origin], dots: [{ kind, x: -4, z: 0 }] })
  const name = ['Lohkareelta', 'Rengaspinolta', 'Tukista', 'Heinäpaalilta', 'Punaiselta tynnyriltä', 'Aidasta'][i]
  assert(routeBook(c)[0].clue.includes(`${name} 4 m itään.`))
}
const edge = { x: -80, z: 80 }
const book = routeBook(huntCourse(12, { use: 'hunt', radius: 80, controls: [edge, edge] }))
assert.match(book[0].clue, /rajalla/)
assert.equal(book[1].course, 'Sama paikka')
console.log('200 siementä: 600 rastiväliä ja maamerkkiä, kuusi esinettä, reunat, päällekkäisyys ja kompassin nopeus OK')
