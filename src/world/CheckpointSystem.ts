import { clamp, mix } from '../core/MathUtils'
import type { Course, Pose } from '../core/Types'

export function center(course: Pick<Course, 'path'>, distance: number) {
  const path = course.path
  if (!path.length) return 0
  const d = clamp(distance, 0, path.length - 1),
    i = Math.floor(d)
  return mix(path[i], path[i + 1] ?? path[i], d - i)
}

export class CheckpointSystem {
  private last = 0
  private course: Course
  constructor(course: Course) {
    this.course = course
  }

  constrain(p: Pose, hub: boolean) {
    p.z = clamp(p.z, hub ? -7 : -this.course.finish - 1, hub ? 4.5 : 3)
    const x = hub ? 0 : center(this.course, -p.z),
      width = hub ? 5 : 3.7
    p.x = clamp(p.x, x - width, x + width)
  }

  update(p: Pose) {
    const d = -p.z, pools=this.course.waters??[this.course.water]
    if ((p.y < -.42 && pools.some(([start,end])=>d>=start-.5 && d<=end+.5)) || p.y < -2) return 'water'
    if (!p.down && !p.air) {
      for (const check of this.course.checks) if (d >= check && check > this.last) this.last = check
      if (d >= this.course.finish) return 'finish'
    }
    return 'race'
  }

  // Use a floor probe, not y=0: a checkpoint can be on a raised landing.
  respawn(height: (x: number, z: number) => number) {
    const x = center(this.course, this.last),
      z = -this.last
    return { x, z, y: height(x, z) }
  }
}