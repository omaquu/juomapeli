import R from '@dimforge/rapier3d-compat'
import type { Box, Course, Pose } from './Types'
import { dt } from '../modes/BaseMode'
import { trailMesh } from '../world/TrailRelief'

// 1 scenery, 2 runner, 4 limbs, 8 glass. Casts for movement see only scenery.
export const runnerGroup = 0x20001
const identity = { x: 0, y: 0, z: 0, w: 1 }
function rotation(rx = 0, ry = 0) {
  const s = Math.sin(rx / 2),
    c = Math.cos(rx / 2),
    t = Math.sin(ry / 2),
    u = Math.cos(ry / 2)
  return { x: s * u, y: t * c, z: s * t, w: u * c }
}

export class PhysicsTrack {
  readonly world = new R.World({ x: 0, y: -16, z: 0 })
  private rafts: { box: Box; body: R.RigidBody }[] = []
  readonly surfaces = new Map<number, Box>()
  constructor(course: Course) {
    const w = this.world
    w.timestep = dt
    w.maxCcdSubsteps = 2
    for (const box of course.boxes) {
      const { x, y, z, rx, ry, kind } = box
      if (box.terrain) {
        const {vertices,indices}=trailMesh(box)
        const road=R.ColliderDesc.trimesh(vertices,indices,R.TriMeshFlags.FIX_INTERNAL_EDGES)
          .setFriction(.85).setCollisionGroups(0x1000e)
        this.surfaces.set(w.createCollider(road).handle,box)
        continue
      }
      const desc = R.ColliderDesc.cuboid(box.w / 2, box.h / 2, box.d / 2)
        .setFriction(kind === 'ice' ? 0.04 : kind === 'mud' ? 1.3 : 0.8)
        .setCollisionGroups(0x1000e)
      let body: R.RigidBody | undefined
      if (kind === 'raft') {
        body = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z))
        this.rafts.push({ box, body })
      } else desc.setTranslation(x, y, z).setRotation(rotation(rx, ry))
      this.surfaces.set(w.createCollider(desc, body).handle, box)
    }
    this.wave(0)
    w.step() // populate broad phase before the first character cast
  }
  wave(time: number) {
    for (const { body, box } of this.rafts) {
      const wave = Math.sin(time * 2 + (box.phase ?? 0))
      body.setNextKinematicTranslation({ x: box.x, y: box.y + 0.1 * wave, z: box.z })
      body.setNextKinematicRotation(rotation(0.045 * wave, box.ry))
    }
  }
  probe(x: number, y: number, z: number, length: number) {
    const hit = this.world.castRay(new R.Ray({ x, y, z }, { x: 0, y: -1, z: 0 }), length, true, undefined, runnerGroup)
    if (hit) return { y: y - hit.timeOfImpact, box: this.surfaces.get(hit.collider.handle) }
  }
  floor = (x: number, z: number) => this.probe(x, 12, z, 16)?.y ?? 0
  canStand(p: Pose) {
    return !this.world.intersectionWithShape(
      { x: p.x, y: p.y + 1.27, z: p.z },
      identity,
      new R.Cuboid(0.27, 0.44, 0.27),
      undefined,
      runnerGroup,
    )
  }
}
