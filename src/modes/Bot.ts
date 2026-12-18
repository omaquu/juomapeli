import type { Pose, Course, Controls } from '../core/Types'
import { idle } from './BaseMode'
import { center } from '../world/CheckpointSystem'
import {crossfall,distanceOn} from '../world/TrailRelief'

// Only public course geometry and the last observed pose; no privileged moves.
export function bot(p: Pose, course: Course): Controls {
  if (p.finished || p.out) return { ...idle }
  if (p.down) return { ...idle, rise: true }
  const d = -p.z
  const water = (course.waters ?? [course.water]).find(([a, b]) => d >= a - 6 && d < b)
  // Stay in the right lane until the approach. During a crossing, steer toward
  // the next landing, not a sharp bend beyond the final raft.
  const laneCenter = center(course, d + 2.5)
  let targetX = laneCenter + 0.7
  let crawl = false,
    climb = false,
    edge = Infinity
  if (water) {
    const [shore, end] = water
    targetX = center(course, Math.min(end, Math.max(shore, d + 2.5)))
    if (d <= shore + 0.35) edge = shore
  }
  for (const b of course.boxes) {
    if(b.terrain){
      const s=distanceOn(b,p.z)
      if(s>=-3 && s<b.d-1){
        // Take the dry right shoulder around the first pair, then cut
        // across the gap to the left of the second group.
        targetX=b.terrain==='holes'?b.x+(s<2.8?2.45:s<4.2?.04:-2.45):b.x+.5-.4*crossfall(b,s+1)
      }
    }
    const near = -b.z - b.d / 2,
      far = -b.z + b.d / 2
    if (b.kind === 'crawl' && d > near - 1.5 && d < far + 0.4) crawl = true
    if (b.kind === 'climb' && d > near - 1.7 && d < far) climb = true
    if (water && b.kind === 'raft' && near >= water[0] && far <= water[1] && far >= d - 0.35) edge = Math.min(edge, far)
  }
  // Evaluate lanes relative to the road at EACH prop. A constant world X
  // looks clear on the approach but can pin the runner to the outside verge.
  const ahead = course.boxes.filter(b => b.kind === 'prop' && -b.z + b.d/2 > d-.46 && -b.z - b.d/2 < d+5.4)
  if (ahead.length) {
    const next = ahead.reduce((a,b) => -a.z-a.d/2 < -b.z-b.d/2 ? a : b)
    let best = Infinity
    const here = p.x - center(course, d)
    const rows = ahead.map(b => ({
      b, side: b.x - center(course, -b.z),
      sweep: Math.abs(center(course, -b.z+b.d/2+.3)-center(course, -b.z-b.d/2-.3)) / 2,
    }))
    for (let lane=-3;lane<=3;lane+=.25) {
      let score = Math.abs(lane-here)*.42 + Math.abs(lane-.4)*.52 + Math.abs(lane)*.2
      for (const {b,side,sweep} of rows) {
        const gap = Math.abs(lane-side)-b.w/2-sweep
        score += Math.max(0,.64-gap)*(b===next?100:12/Math.max(1,-b.z-d))
      }
      if(score<best){ best=score; targetX=laneCenter+lane }
    }
  }
  const dx = (targetX - p.x) / 2.5,
    norm = Math.hypot(dx, 1)
  return {
    x: dx / norm,
    z: -1 / norm,
    climb,
    crawl,
    rise: false,
    // A pinched runner can jump a low row instead of grinding into a corner.
    jump: !p.air && (d >= edge - 0.85 || (!water && !crawl && p.speed < 1.15 && ahead.some(b => Math.abs(b.z+d)<b.d/2+.56))),
    balance: Math.abs(p.balance) > 0.17 ? -Math.sign(p.balance) : 0,
    boost: !water && !p.air && d > 1 && d < 2,
  }
}
