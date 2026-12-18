import * as T from 'three'
import { portraitKeys } from './FaceGenerator'
import {board} from './Remount'
import { AnimeCharacter } from './AnimeCharacter'
import {BagCarry} from './BagCarry'
import { BeerCrate } from './BeerCrate'
import type { Look, Frame, Mode, Pose } from '../core/Types'
import { safeLook } from '../customization/CharacterCreator'
import { ink } from '../core/Ink'
export class Team {
  actor: AnimeCharacter
  passenger?: AnimeCharacter
  bag?:BagCarry
  beer?: BeerCrate
  key: string
  private appearance: Look
  first = true
  constructor(
    scene: T.Scene,
    look: Look,
    public mode: Mode,
    passenger: Look | undefined,
    key: string,
  ) {
    this.key = key
    this.appearance = safeLook(look)
    this.actor = new AnimeCharacter(this.appearance)
    scene.add(this.actor.root)
    if (passenger) {
      this.passenger = new AnimeCharacter(safeLook(passenger))
      this.actor.root.add(this.passenger.root)
    }
    if(mode==='bags'||mode==='paper')this.bag=new BagCarry(mode==='paper',this.actor)
    if (mode === 'beer') {
      this.beer = new BeerCrate()
      scene.add(this.beer.root)
    }
    ink(this.actor.root)
  }
  refreshLive(look: Look, key: string) {
    if (this.mode !== 'hub') return false
    const next = safeLook(look)
    for (const field of Object.keys(next) as (keyof Look)[])
      if (field !== 'motion' && field !== 'hairMotion' && !portraitKeys.has(field) && this.appearance[field] !== next[field]) return false
    this.actor.refreshFace(next)
    // The hair and kit springs close over this private, per-actor object.
    Object.assign(this.appearance,next)
    this.key = key
    return true
  }
  draw(dt: number, f: Frame, local: boolean) {
    const { pose: p } = f,
      g = this.actor.root,
      alpha = local || this.first || p.down || Math.abs(g.position.z - p.z) > 3 ? 1 : 1 - Math.exp(-dt * 22)
    this.first = false
    g.position.x += (p.x - g.position.x) * alpha
    g.position.y += (p.y - g.position.y) * alpha
    g.position.z += (p.z - g.position.z) * alpha
    g.rotation.y += Math.atan2(Math.sin(p.yaw - g.rotation.y), Math.cos(p.yaw - g.rotation.y)) * alpha
    this.actor.update(dt, p, this.beer ? 'beer' : this.passenger ? 'carrier' : 'runner', p.down ? f.rig : undefined)
    if (this.passenger) {
      const r = this.passenger.root
      r.position.set(
        -p.balance * 0.12,
        p.down ? 0.26 : p.crawl ? 0.48 : 1.02 + 0.027 * Math.sin(p.time * 12) * Math.min(p.speed / 4, 1),
        p.down ? -0.52 : -0.26,
      )
      r.rotation.set(p.down ? -1.4 : p.crawl ? 1.16 : 0.12, 0, p.balance * 0.31)
      if(p.remount!=null&&!p.down&&!p.crawl)board(r,p.remount)
      this.passenger.update(dt, p, 'rider', p.down ? f.rig : undefined)
    }
    this.bag?.update(p,dt)
    this.beer?.update(f, dt)
  }
  dispose() {
    this.passenger?.root.removeFromParent()
    this.passenger?.dispose()
    this.actor.root.removeFromParent()
    this.bag?.dispose()
    this.actor.dispose()
    this.beer?.dispose()
  }
}
export const standing = (yaw: number): Pose => ({
  x: 0,
  y: 0,
  z: 0,
  yaw,
  speed: 0,
  crawl: false,
  air: false,
  mud: false,
  down: false,
  balance: 0,
  boost: 0,
  broken: 0,
  getup: 0,
  time: 0,
  finished: false,
  out: false,
})