import * as T from 'three'
import { WiggleRig } from 'wiggle/rig'

// A virtual pendulum in centimetres (above Wiggle's rest epsilon). Its
// transverse plane represents lateral swing and lift. Never wrap an athlete
// bone: Wiggle inserts pivots and rewrites the target's local transform.
export function hairWiggle() {
  const drive = new T.Bone(),
    bend = new T.Bone(),
    end = new T.Bone()
  drive.add(bend)
  bend.add(end)
  bend.position.y = end.position.y = 24
  // WiggleRig dispatches these to WiggleBone and WiggleSpring respectively.
  bend.userData.wiggleVelocity = 0.188
  end.userData.wiggleStiffness = 235
  end.userData.wiggleDamping = 18
  const skeleton = new T.Skeleton([drive, bend, end])
  const rig = new WiggleRig(skeleton)
  const mid = new T.Vector3(),
    tip = new T.Vector3(),
    sample = new T.Vector3()
  const tick = 1 / 120
  let credit = 0,
    last = 0,
    live = 0
  function reset() {
    credit = live = 0
    last = Date.now()
    drive.position.setScalar(0)
    mid.setScalar(0)
    tip.setScalar(0)
    rig.reset()
    rig.update(tick)
  }
  function update(goal: T.Vector3, dt: number) {
    // 0.0.17 ignores dt < 6 ms and doubles the velocity step above 10 ms.
    credit += dt
    if (credit < tick) return
    const count = Math.floor(credit / tick),
      h = count * tick
    credit -= h
    drive.position.set(goal.x * 100, 0, goal.y * 100)
    for (let i = 0; i < count; i++) rig.update(tick)
    bend.localToWorld(sample.set(0, 24, 0))
    mid.set(sample.x / 100, sample.z / 100, T.MathUtils.damp(mid.z, goal.z, 21, h))
    // WiggleSpring advances on Date.now(), not simulation time. While
    // scrubbing, fast-forwarding or resuming, follow the velocity link with
    // a bounded lag instead of pulling toward a stale wall-clock endpoint.
    const now = Date.now(),
      ratio = (now - last) / (1000 * h)
    last = now
    live = T.MathUtils.damp(live, ratio > 0.45 && ratio < 2.2 ? 1 : 0, 16, h)
    end.localToWorld(sample.set(0, 24, 0))
    sample
      .set(sample.x / 100, sample.z / 100, mid.z)
      .sub(mid)
      .clampLength(0, 0.046)
    tip.lerp(sample.multiplyScalar(live * 0.88).add(mid), 1 - Math.exp(-h * 18))
    mid.clampLength(0, 0.094)
    tip.clampLength(0, 0.094)
  }
  function dispose() {
    rig.dispose()
    skeleton.dispose()
  }
  return { mid, tip, reset, update, dispose }
}
