import { Box3, Mesh, MeshBasicMaterial, Ray, RingGeometry, Vector3 } from 'three'
import type { Box, Controls, Pose } from './Types'

// The cabin and terrace share one floor collider. Only consider that floor
// when it is the first solid surface under the mouse, not through furniture.
export class MouseWalk {
  readonly marker = new Mesh(
    new RingGeometry(.135, .175, 36),
    new MeshBasicMaterial({ color: '#ffcf52', toneMapped: false }),
  )
  private best = Infinity
  private lastProgress = 0

  constructor() {
    this.marker.rotation.x = -Math.PI / 2
    this.stop()
  }
  stop() {
    this.marker.visible = false
  }
  pick(ray: Ray, boxes: Box[]) {
    this.stop()
    if (ray.direction.y >= 0) return
    const bounds = new Box3(), hit = new Vector3()
    let nearest = Infinity
    for (const b of boxes) {
      bounds.min.set(b.x - b.w/2, b.y - b.h/2, b.z - b.d/2)
      bounds.max.set(b.x + b.w/2, b.y + b.h/2, b.z + b.d/2)
      if (!ray.intersectBox(bounds, hit)) continue
      const distance = hit.distanceToSquared(ray.origin)
      if (distance >= nearest) continue
      nearest = distance
      this.marker.visible = Math.abs(hit.y) < .001 && Math.abs(bounds.max.y) < .001
      this.marker.position.set(hit.x, .026, hit.z)
    }
    this.best = Infinity
  }
  steer(c: Controls, p: Pose) {
    if (!this.marker.visible) return
    const x = this.marker.position.x - p.x, z = this.marker.position.z - p.z
    const distance = Math.hypot(x, z)
    if (distance < this.best - .025) {
      this.best = distance
      this.lastProgress = p.time
    }
    if (p.down || c.x || c.z || distance < .075 || p.time - this.lastProgress > .45) {
      this.stop()
      return
    }
    // Ease off before arrival. Use the same analog axes, collisions and
    // acceleration as WASD; abandon a blocked route instead of pushing forever.
    const scale = 1 / Math.max(distance, .86)
    c.x = x * scale
    c.z = z * scale
  }
}
