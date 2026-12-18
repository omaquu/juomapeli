import * as T from 'three'
import type { Pose } from '../core/Types'

const { smoothstep, damp } = T.MathUtils
const hip = new T.Vector3()

// Keep the source's neck, spine, clavicles, wrists and fingers. All three
// forward loops have left contact at t=0 but different authored durations.
export class RunnerClips {
  private mixer: T.AnimationMixer
  private actions = new Map<string, T.AnimationAction>()
  private fingers: { node: T.Object3D; open: T.Quaternion; saved: T.Quaternion; side: number }[] = []
  private special = 0
  private jump = 0
  private flight = 0
  private dance = 0
  private crouch = 0
  private position = new T.Vector3()
  constructor(
    private root: T.Group,
    private model: T.Group,
    scene: T.Object3D,
    clips: T.AnimationClip[],
    private joints: T.Object3D[],
    private base: T.Quaternion[],
    private origin: T.Vector3,
  ) {
    this.mixer = new T.AnimationMixer(scene)
    for (const clip of clips) {
      const action = this.mixer.clipAction(clip).setEffectiveWeight(0).play()
      this.actions.set(clip.name.slice(0, -4), action)
      if (clip.name !== 'jump_loop_fit') continue
      // The jump has a loose, cupped hand. Retain the artist's individual
      // finger arcs rather than straightening the fist to a flat bind hand.
      for (const track of clip.tracks) {
        if (!/^(index|middle|ring|pinky|thumb)_0[123]_/.test(track.name)) continue
        const node = scene.getObjectByName(track.name.split('.')[0])!
        this.fingers.push({
          node,
          open: new T.Quaternion().fromArray(track.values),
          saved: node.quaternion.clone(),
          side: node.name.endsWith('_l') ? 0 : 1,
        })
      }
    }
  }
  grip(side?: number) {
    for (const f of this.fingers) if (side === undefined || f.side === side) f.node.quaternion.copy(f.saved)
  }
  private weight(name: string, w: number, phase?: number) {
    const action = this.actions.get(name)!
    if (phase !== undefined) {
      action.paused = true
      action.time = phase * action.getClip().duration
    }
    action.setEffectiveWeight(w < 0.00001 ? 0 : w)
  }
  sample(dt: number, p: Pose, phase: number, active: number, run: number, sprint: number) {
    this.grip()
    // Ease both ends: one airborne flag on a step must not snap the arms out.
    this.flight = T.MathUtils.clamp(this.flight + (p.air && !p.finished && !p.crawl ? 5 : -5) * dt, 0, 1)
    this.jump = smoothstep(this.flight, 0, 1)
    this.dance = damp(this.dance, p.finished ? 1 : 0, 10, dt)
    this.crouch = damp(this.crouch, p.crawl && !p.finished ? 1 : 0, 18, dt)
    this.special = this.dance + (1 - this.dance) * this.jump
    const move = 1 - this.special,
      crawl = this.crouch * move,
      regular = move - crawl
    const crawlSpeed = smoothstep(p.speed, 0.03, 0.5)
    this.weight('dance_loop', this.dance)
    this.weight('jump_loop', this.jump * (1 - this.dance))
    this.weight('crouch_fwd_loop', crawl * crawlSpeed)
    this.weight('crouch_idle_loop', crawl * (1 - crawlSpeed))
    this.weight('idle_loop', regular * (1 - active))
    this.weight('walk_loop', regular * active * (1 - run), phase)
    this.weight('jog_fwd_loop', regular * active * run * (1 - sprint), phase)
    this.weight('sprint_loop', regular * active * run * sprint, phase)
    this.mixer.update(dt)
    // Extract root motion once. Simulation owns translation, even at a clip wrap.
    this.model.position.z -= this.root.worldToLocal(this.joints[0].getWorldPosition(hip)).z
    this.joints.forEach((b, i) => this.base[i].copy(b.quaternion))
    this.origin.copy(this.joints[0].position)
    for (const f of this.fingers) f.saved.copy(f.node.quaternion)
    this.position.copy(this.model.position)
  }
  relax(run: number, breath: number) {
    const loose = (0.86 - 0.43 * run + 0.035 * breath) * (1 - this.special)
    for (const f of this.fingers) f.node.quaternion.slerp(f.open, loose)
  }
  hip(index: number) {
    return this.root.worldToLocal(this.joints[index].getWorldPosition(hip))
  }
  // Fade the correction itself as well as the clip weights. Dropping the
  // solver on the first airborne frame otherwise teleports every limb.
  blendBack() {
    if (this.special < 0.0001) return
    this.joints.forEach((b, i) => b.quaternion.slerp(this.base[i], this.special))
    this.model.position.lerp(this.position, this.special)
  }
  dispose() {
    this.mixer.stopAllAction()
    this.mixer.uncacheRoot(this.mixer.getRoot())
  }
}
