/// <reference types="node" />
import R from '@dimforge/rapier3d-compat'
import assert from 'node:assert/strict'
import { Match, initialRack, pinScore, ringPoints, launch, type Sport } from '../src/festival/sports/rules'
import { simulate } from '../src/festival/sports/physics'

await R.init()
assert.equal(pinScore(38, [12]).total, 50)
assert.equal(pinScore(39, [12]).total, 25)
assert.equal(pinScore(23, [8, 10, 12]).value, 3)
assert.deepEqual([0.19, 0.28, 0.66, 1, 1.3].map(ringPoints), [10, 5, 3, 1, 0])
for (const sport of ['pins', 'bowling', 'throw', 'curl'] as Sport[]) {
  const match = new Match(sport)
  for (const power of [0, 0.25, 0.5, 0.61, 0.67, 0.7, 0.73, 0.77, 0.82, 0.9, 1]) {
    const shot = { sport, rack: initialRack(sport), power, aim: 0, angle: 38, wind: 0, target: 0 }
    const r = simulate(shot)
    assert(r.frames.every(Number.isFinite))

    console.log(
      sport,
      power,
      launch(shot).speed.toFixed(2),
      r.fallen.length,
      r.distance.toFixed(2),
      r.foul,
      r.frames.length / 7 / (1 + shot.rack.length),
    )
  }
  while (!match.done) {
    const r = simulate({ sport, rack: match.rack, power: 0.75, aim: 0, angle: 38, wind: 0, target: match.target })
    match.resolve(r)
    console.log(match.message, match.points)
  }
}
