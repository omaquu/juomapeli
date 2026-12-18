import R from '@dimforge/rapier3d-compat'
import { fps, friction, houseZ, launch, type Result, type Shot } from './rules'

// One immutable tape per release. The main thread can stop between any two poses
// (including while WASM loads) without the simulation clock outrunning the HUD.
export function simulate(s: Shot): Result {
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  try {
    return run(world, s)
  } finally {
    world.free()
  }
}
function run(world: R.World, s: Shot): Result {
  const pins = s.sport === 'pins',
    curl = s.sport === 'curl',
    field = s.sport === 'throw'
  const start = launch(s)
  const grip = curl ? friction : pins ? 0.76 : field ? 0.72 : 0.25
  const slab = curl ? [1.6, 4, -3.15] : [60, 90, -20]
  world.timestep = 1 / (fps * 2)
  const ground = world.createCollider(
    R.ColliderDesc.cuboid(slab[0], 0.25, slab[1]).setTranslation(0, -0.25, slab[2]).setFriction(grip),
  )
  function body(x: number, y: number, z: number, player = false) {
    const desc = R.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setCcdEnabled(true)
      .setLinearDamping(curl || field ? 0 : player ? 0.08 : 0.42)
      .setAngularDamping(curl ? 0.25 : player ? 0.35 : 0.85)
    if (curl) desc.enabledRotations(false, true, false)
    const b = world.createRigidBody(desc)
    const add = (shape: R.ColliderDesc) =>
      world.createCollider(
        shape
          .setFriction(player ? grip : 0.85)
          .setDensity(player ? 3 : 1)
          .setRestitution(curl ? 0 : 0.18),
        b,
      )
    if (pins) add(R.ColliderDesc.cylinder(player ? 0.44 : 0.295, player ? 0.119 : 0.149))
    else {
      add(R.ColliderDesc.cylinder(0.302, 0.154).setTranslation(0, -0.138, 0))
      add(R.ColliderDesc.cylinder(0.138, 0.078).setTranslation(0, 0.302, 0))
    }
    return b
  }
  const shot = body(0, start.y, 0, true)
  if (!curl && !field) shot.setRotation({ x: 0, y: 0, z: -Math.SQRT1_2, w: Math.SQRT1_2 }, true)
  shot.setLinvel({ x: start.vx, y: start.vy, z: start.vz }, true)
  shot.setAngvel(curl ? { x: 0, y: 3, z: 0 } : { x: field ? -6 : -start.speed / 0.15, y: 0, z: field ? 2 : 0 }, true)
  if (field) shot.addForce({ x: s.wind * shot.mass(), y: 0, z: 0 }, true)
  const bodies = [shot, ...s.rack.map((p) => body(p.x, pins ? 0.296 : 0.441, p.z))]
  const data = new Float32Array(fps * 6 * bodies.length * 7)
  let offset = 0,
    distance = 0,
    foul = false,
    landed = 0
  function record() {
    for (const b of bodies) {
      const p = b.translation(),
        q = b.rotation()
      data[offset++] = p.x
      data[offset++] = p.y
      data[offset++] = p.z
      data[offset++] = q.x
      data[offset++] = q.y
      data[offset++] = q.z
      data[offset++] = q.w
    }
  }
  function touching(b: R.RigidBody) {
    let contact = false
    for (let i = 0; i < b.numColliders(); i++)
      world.contactPair(b.collider(i), ground, (m) => {
        if (m.numSolverContacts()) contact = true
      })
    return contact
  }
  record()
  for (let tick = 1; tick < fps * 12 - 1; tick++) {
    world.step()
    const p = shot.translation()
    if (field && !landed && p.y < 0.52 && touching(shot)) {
      landed = tick
      distance = Math.hypot(p.x, p.z)
      foul = Math.abs(p.x) > 4.5
    }
    if (tick % 2) continue
    record()
    if (field) {
      if (landed && tick - landed > 14) break
    } else if (curl) {
      distance = Math.hypot(p.x - s.target, p.z - houseZ)
      foul = p.y < 0.35 || Math.abs(p.x) > 1.6 || p.z < -7.15
      const v = shot.linvel()
      if (p.y < -1.6 || Math.hypot(v.x, v.z) < 0.02) break
    } else if (tick > fps * 4.6) {
      const steady = bodies.slice(1).every((b) => {
        const v = b.linvel(),
          w = b.angvel()
        return Math.hypot(v.x, v.y, v.z) < 0.22 && Math.hypot(w.x, w.z) < 0.45
      })
      if (steady || tick >= fps * 7) break
    }
  }
  const fallen: number[] = []
  const rest = s.rack.map(({ id }, i) => {
    const b = bodies[i + 1],
      p = b.translation(),
      q = b.rotation()
    const up = 1 - 2 * (q.x * q.x + q.z * q.z)
    if (pins ? Math.abs(up) < 0.21 && touching(b) : up < 0.65) fallen.push(id)
    return { id, x: p.x, z: p.z }
  })
  return { frames: data.slice(0, offset), fallen, rest, distance, foul }
}
