import {GroceryMode} from '../modes/GroceryMode'
import { joints, type Setup, type Pose, type Controls, type Frame } from './Types'
import { BaseMode, dt } from '../modes/BaseMode'
import { WifeCarryingMode } from '../modes/WifeCarryingMode'
import { BeerRunMode } from '../modes/BeerRunMode'
import { RagdollController } from '../entities/RagdollController'
import { RagdollStride } from '../entities/RagdollStride'
import { CheckpointSystem } from '../world/CheckpointSystem'
import { PhysicsRunner } from './PhysicsRunner'
import { PhysicsTrack } from './PhysicsTrack'

export const rigSize = joints.length * 7
export const capacity = rigSize + 24 * 7
export class PhysicsSimulation {
  readonly pose: Pose
  private setup: Setup
  private mode: BaseMode
  private track: PhysicsTrack
  private runner: PhysicsRunner
  private stride: RagdollStride
  private checks: CheckpointSystem
  private rag?: RagdollController
  private fallTime = 0
  private remountTick = -Infinity
  private safe = { x: 0, y: 0, z: 0 }
  private ticks = 0
  private settling = false

  constructor(setup: Setup) {
    this.setup = setup
    this.pose = {
      x: setup.spawnX,
      y: 0,
      z: 0,
      yaw: setup.mode === 'hub' ? 0 : Math.PI,
      speed: 0,
      crawl: false,
      air: false,
      mud: false,
      down: false,
      balance: 0,
      boost: 0,
      broken: 0,
      clink: 0,
      risk: 0,
      getup: 0,
      time: 0,
      finished: false,
      out: false,
    }
    this.track = new PhysicsTrack(setup.course)
    this.runner = new PhysicsRunner(this.track, this.pose, setup.rhythm && setup.mode !== 'hub', setup.nonce)
    this.stride = new RagdollStride(setup.mode)
    this.runner.weather=setup.weather??'clear'
    this.checks = new CheckpointSystem(setup.course)
    this.mode =
      setup.mode === 'hub'
        ? new BaseMode()
        : setup.mode === 'beer'
          ? new BeerRunMode(this.track.world)
          : setup.mode==='bags'||setup.mode==='paper'?new GroceryMode(setup.mode==='paper',setup.weather==='rain'||setup.weather==='storm'||setup.weather==='snow'):new WifeCarryingMode(setup.mode === 'coop')
  }
  push(x: number, z: number) {
    if (!this.pose.finished && !this.pose.out && !this.rag && Number.isFinite(x + z)) this.runner.push(x, z)
  }
  private soakedUntil = 0
  private fall() {
    const { pose: p, runner } = this
    this.safe = { x: p.x, y: p.y, z: p.z }
    if (this.mode instanceof BeerRunMode) this.mode.spill(p, runner.vx, runner.vz)
    this.rag = new RagdollController(this.track.world, p, runner.vx, runner.vz, runner.vy, this.stride)
    this.fallTime = p.time
    this.remountTick = -Infinity
    p.climbing = p.remount = p.beat = undefined
    p.down = true
    p.crawl = p.air = false
    p.speed = 0
    p.getup = 5
    p.boost = 0
  }
  private recover() {
    this.rag?.dispose()
    this.rag = undefined
    const p = this.pose
    p.down = false
    p.getup = 0
    this.mode.recover(p)
    if (this.mode instanceof WifeCarryingMode && this.setup.rhythm) {
      this.remountTick = this.ticks
      p.remount = 0
    }
    this.runner.reset(p)
  }
  tick(c: Controls) {
    const { pose: p, track, runner, mode, checks } = this
    if (p.finished || p.out) return
    // Freeze the runner and clock on the line. Glass that was already in
    // flight still has to land before the HUD can display a final score.
    if (this.settling && mode instanceof BeerRunMode) {
      track.world.step()
      mode.resolveImpacts(p)
      p.finished = !mode.inFlight
      return
    }
    p.time = ++this.ticks * dt
    if (p.remount !== undefined) {
      const progress = (this.ticks - this.remountTick) * dt
      p.remount = progress <= 1 ? progress : undefined
    }
    p.soaked = p.time < this.soakedUntil
    track.wave(p.time)
    const hub = this.setup.mode === 'hub'
    const impact = !this.rag && runner.move(p, c, mode, checks, hub)
    this.stride.tick(p)
    if (impact) this.fall()
    track.world.step()
    if(mode instanceof GroceryMode&&!this.rag)mode.step(p,runner.vx,runner.vz,runner.landing)
    if(p.down&&this.ticks===Math.round(this.fallTime*60)&&mode instanceof GroceryMode)mode.step(p,0,0,0)
    if (mode instanceof BeerRunMode) mode.step(p, runner.vx, runner.vz, runner.landing)
    if (this.rag) {
      const hip = this.rag.hips()
      p.x = hip.x
      p.z = hip.z
      checks.constrain(p, hub)
      p.y = track.probe(p.x, hip.y + 0.08, p.z, 1.3)?.y ?? hip.y - 0.18
      if (c.rise && p.getup) p.getup--
      // The lobby has no race HUD or get-up prompt after a shove.
      if (hub && p.time - this.fallTime > 1.6) p.getup = 0
      if (!p.getup && p.time - this.fallTime > 0.55) {
        if (!track.canStand(p) || (hub && p.y < -0.1)) Object.assign(p, this.safe)
        this.recover()
      }
    }
    if (hub) return
    const result = checks.update(p)
    if (result === 'finish' || result === 'water') p.climbing = p.beat = p.remount = undefined
    if (result === 'finish') {
      this.settling = mode instanceof BeerRunMode && mode.inFlight
      p.finished = !this.settling
      p.speed = p.boost = 0
    } else if (result === 'water') {
      this.soakedUntil = p.time + 2.5
      p.soaked = true
      if (this.setup.eliminate) {
        p.out = true
        p.speed = 0
        return
      }
      Object.assign(p, checks.respawn(track.floor), { yaw: Math.PI })
      this.recover()
    }
  }
  frame(buffer = new ArrayBuffer(capacity * 4)): Frame {
    const rig = new Float32Array(buffer, 0, this.rag ? rigSize : 0)
    this.rag?.write(rig)
    const beer = this.mode instanceof BeerRunMode ? this.mode : null
    const bottles = new Float32Array(buffer, rigSize * 4, beer ? 168 : 0)
    beer?.write(this.pose, bottles)
    return { pose: { ...this.pose }, rig, bottles }
  }
  dispose() {
    this.mode.dispose()
    this.track.world.free()
  }
}