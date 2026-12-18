import { MathUtils, Quaternion, Vector3, type Object3D } from 'three'

// Physics owns contacts from tick one. The visible rig alone eases out of
// its last stride. No references to transferable buffers outlive this tick.
export class ImpactBlend {
  private elapsed = Infinity
  private armed = false
  private readonly origin = new Vector3()
  private readonly rotation = new Quaternion()
  private readonly nodes = new Map<Object3D, {p:Vector3;q:Quaternion}>()
  private readonly local = new Vector3()
  private readonly orient = new Quaternion()

  capture(model: Object3D, joints: Object3D[], down: boolean, dt: number) {
    if (!down) {
      this.armed = dt > 0
      this.elapsed = Infinity
      return
    }
    if (!this.armed) return
    this.armed = false
    this.elapsed = 0
    // Animated spine, root and clavicles can sit between the controlled joints.
    if (!this.nodes.size) for(const joint of joints) {
      for(let node:Object3D|null=joint;node && node!==model;node=node.parent){
        if(this.nodes.has(node))break
        this.nodes.set(node,{p:new Vector3(),q:new Quaternion()})
      }
    }
    for (const [node,pose] of this.nodes) {
      pose.p.copy(node.position)
      pose.q.copy(node.quaternion)
    }
  }

  apply(model: Object3D, dt: number) {
    if (this.armed) {
      model.getWorldPosition(this.origin)
      model.getWorldQuaternion(this.rotation)
      return
    }
    if (this.elapsed >= .125) return
    // A spectator can join in the middle of a fall, or see a respawn warp.
    if (this.elapsed===0 && model.getWorldPosition(this.local).distanceToSquared(this.origin)>1.44) {
      this.elapsed=Infinity
      return
    }
    this.elapsed += Math.max(0,dt)
    const weight = 1 - MathUtils.smoothstep(this.elapsed, 0, .125)
    if (!weight) return
    // The simulation replaces the jumping root height with the floor on impact.
    // Reproject the last visible pose from world space, not the new floor frame.
    const root=model.parent!
    root.worldToLocal(this.local.copy(this.origin))
    root.getWorldQuaternion(this.orient).invert().multiply(this.rotation)
    model.position.lerp(this.local,weight)
    model.quaternion.slerp(this.orient,weight)
    for(const [node,pose] of this.nodes){
      node.position.lerp(pose.p,weight)
      node.quaternion.slerp(pose.q,weight)
    }
  }
}
