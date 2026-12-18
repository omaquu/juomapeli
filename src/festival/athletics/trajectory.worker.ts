import R from '@dimforge/rapier3d-compat'
import { impulse, hz, measure, type Launch } from './flight'
const ready = R.init()
self.onmessage = async ({ data }: { data: { launch: Launch; id: number } }) => {
  await ready
  const s = data.launch,
    v = impulse(s)
  const world = new R.World({ x: 0, y: -9.81, z: 0 })
  world.timestep = 1 / hz
  try {
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setAdditionalMass(1).setTranslation(s.x, 0, 0).setLinvel(v.x, v.y, 0))
    const flight = measure(s, () => {
      world.step()
      return body.translation()
    })
    self.postMessage({ id: data.id, flight })
  } finally {
    world.free()
  }
}
