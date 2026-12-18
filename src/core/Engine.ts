import * as T from 'three'
import {RaceCover, paintFirst} from '../ui/RaceCover'
import {Signposts} from '../world/Signposts'
import {Festival} from '../festival/Festival'
import {RaceWeather} from '../world/weather/RaceWeather'
import { Graphics } from '../ui/Graphics'
import { Stage } from './Stage'
import { PhysicsClient } from './PhysicsClient'
import { InputManager } from './InputManager'
import { AnimeCharacter } from '../entities/AnimeCharacter'
import { Team, standing } from '../entities/Team'
import { bot } from '../modes/Bot'
import {decode,recipe} from '../maps/Blueprint'
import { track } from '../world/TrackPlan'
import { PeerNetworkManager } from '../network/PeerNetworkManager'
import { initial, type Frame, type Look, type Course, type Controls } from './Types'
import { loadLook } from '../customization/CharacterCreator'
import { Lobby, el } from '../ui/Lobby'
import { RaceHud } from '../ui/RaceHud'
import { tone, unlock } from './Sound'
const cpu = 'cpu'
const rival: Look = { ...initial, body: 'female', color: '#2667be', hairColor: '#d28547', hair: 1 }
export class Engine {
  stage = new Stage()
  signs=new Signposts(this.stage.cabin.root)
  input = new InputManager(this.stage.renderer.domElement)
  net = new PeerNetworkManager({ name: localStorage.getItem('kesanimi') || 'Sisu', id: 'local', look: loadLook() })
  lobby = new Lobby(this.net, this.input)
  hud = new RaceHud(this.net)
  player = new PhysicsClient()
  weather=new RaceWeather(this.stage.scene)
  festival=new Festival(this.net,this.stage.renderer,this.input,v=>{this.player.hold(v);this.ai?.hold(v)})
  ai?: PhysicsClient
  actors = new Map<string, Team>()
  private retired = new Map<string,Team>()
  private releaseRetired(){
    for(const a of this.retired.values())a.dispose()
    this.retired.clear()
  }
  course!: Course
  timer = new T.Timer()
  time = 0
  next = 0
  lastPush = -1
  received = -1
  frames = 0
  private receivedKey = new WeakMap<Look,string>()
  private lookKey(l?:Look){
    if(!l)return ''
    if(l===this.net.me.look)return JSON.stringify(l)
    let key=this.receivedKey.get(l);if(!key){key=JSON.stringify(l);this.receivedKey.set(l,key)}
    return key
  }
  private cover = new RaceCover(()=>el('return').click())
  private building = false
  warm = 0
  settings!: import('./Types').Setup
  axis = 0
  boost = false
  mouse = 0
  riderDelta = 0
  rideAt = 0
  ready = false
  focus?: Frame
  fps = 0
  start = 0
  sample = 0
  rows = new Map<string, Frame>()
  get race() {
    return this.net.race
  }
  get hub() {
    return this.race.mode === 'hub'
  }
  get rider() {
    return this.race.mode === 'coop' && this.race.ids[1] === this.net.me.id
  }
  get driver() {
    return this.hub || (!this.rider && this.race.ids.includes(this.net.me.id))
  }
  async init() {
    const { stage, net, input } = this
    new Graphics(stage)
    await AnimeCharacter.preload(stage.renderer)
    addEventListener('pointerdown', unlock, { once: true })
    addEventListener('keydown', unlock, { once: true })
    const book=this.lobby.wall.library,refresh=book.changed;book.changed=()=>{refresh();this.signs.update(book.plan);this.lobby.choose.shelf.update()};book.changed()
    stage.cabin.root.add(input.walk.marker)
    input.onClick = (x, y) => {
      if (!this.hub || !input.active || input.editing) return
      const board=stage.pick(x,y),post=this.signs.pick(stage.ray)
      if(post)el(post).click()
      else if(board)input.onBoard()
      else input.walk.pick(stage.ray.ray, stage.cabin.boxes)
    }
    input.onPush = () => this.shove()
    this.festival.onLoadError=()=>this.cover.fail()
    net.onRace = () => this.reset()
    net.onPush = (id) => this.pushed(id)
    net.onRide = (a, b, mouse) => {
      this.mouse=T.MathUtils.clamp(this.mouse+mouse,-1,1)
      this.axis = a
      this.boost ||= b
      this.rideAt = this.time
    }
    this.reset()
    this.timer.connect(document)
    stage.renderer.setAnimationLoop(() => this.tick())
  }
  reset() {
    this.ai?.dispose()
    this.ai = undefined
    this.rows.clear()
    this.focus = undefined
    this.input.reset()
    this.input.runner = this.driver && !this.hub && this.race.mode !== 'arena'
    if (this.hub && document.querySelector('#friends[open]')) this.lobby.refresh()
    else this.lobby.close()
    this.warm=0
    this.cover.end();this.building=false
    el('help').hidden=false;this.hud.reset()
    if(this.hub){this.festival.reset();this.enter();return}
    this.building=true
    const id=this.cover.begin(this.race),painted=paintFirst()
    // Install multiplayer event handlers now so fast peers cannot outrun scene loading.
    this.festival.reset(painted)
    void painted.then(()=>{
      if(!this.cover.current(id))return
      this.enter();this.cover.prepared();this.building=false
      if(!this.festival.active)this.cover.end()
    }).catch(error=>{if(this.cover.current(id)){console.error(error);this.cover.fail()}})
  }
  private enter(){
    if(this.race.map&&!this.hub)this.lobby.wall.library.receive(this.race.map)
    if(this.festival.mini){this.releaseRetired();this.player.hold(true);for(const team of this.actors.values())team.dispose();this.actors.clear();return}
    const { mode, ids, seed, eliminate } = this.race
    if(mode==='arena')return
    this.mouse=this.riderDelta=0
    this.axis = 0
    this.boost = false
    const plan=this.race.map?decode(this.race.map):undefined
    const road=plan?.use&&plan.use!=='track'?{...recipe(seed),season:plan.season,view:plan.view,weather:plan.weather}:plan
    this.course = this.hub ? { boxes: this.stage.cabin.boxes, path: [], finish: 0, water: [0, 0], checks: [] } : track(seed,road)
    this.stage.set(this.course,this.hub,this.race.map??String(seed));this.hud.course=this.course
    const count = ids.length,
      vs = mode === 'solo' && count === 1
    const spawnX = this.hub
      ? ([0, 1.1, -1.1, 2.1, -2.1, 3.2][[...this.net.people.keys()].indexOf(this.net.me.id)] ?? 0)
      : vs
        ? -0.92
        : mode === 'coop'
          ? 0
          : (ids.indexOf(this.net.me.id) - (count - 1) / 2) * 1.02
    this.settings = { mode,rhythm:mode!=='hub',nonce:crypto.getRandomValues(new Uint32Array(1))[0], weather:this.race.meet?.weather??this.course.field?.weather,course: this.course, eliminate, spawnX: this.driver ? spawnX : 0 }
    this.player.reset(this.settings)
    this.warm = !this.hub && this.driver ? 5 : 0
    if (vs && this.driver) {
      this.ai = new PhysicsClient()
      this.ai.reset({ mode,weather:this.race.meet?.weather,course: this.course, eliminate, spawnX: 1.08 })
    }
    if (!this.hub) tone(440, 0.28)
  }
  shove() {
    if (!this.driver || !this.focus || this.focus.pose.down || this.time - this.lastPush < 0.85) return
    this.lastPush = this.time
    const p = this.focus.pose
    for (const [id, { pose: q }] of this.rows) {
      if (id === this.net.me.id) continue
      const x = q.x - p.x,
        z = q.z - p.z,
        l = Math.hypot(x, z)
      if (l < 2.1 && Math.abs(q.y - p.y) < 1.5) {
        if (id === cpu) this.ai?.push(3, 3)
        else this.net.push(id)
        tone(132)
      }
    }
  }
  pushed(id: string) {
    const p = this.player.frame?.pose,
      q = this.net.frames.get(id)?.pose
    if (!p || !q || !this.driver || this.time - this.received < 0.48) return
    let x = p.x - q.x,
      z = p.z - q.z
    const len = Math.hypot(x, z)
    if (len > 2.65 || Math.abs(q.y - p.y) > 2) return
    if (len < 0.1) {
      x = Math.sin(q.yaw)
      z = Math.cos(q.yaw)
    } else {
      x /= len
      z /= len
    }
    this.received = this.time
    this.player.push(x * 6, z * 6)
    tone(107)
  }
  control(c: Controls, send: boolean) {
    const n = this.net
    if (this.hub && this.player.frame) this.input.walk.steer(c, this.player.frame.pose)
    if (this.rider) {
      this.riderDelta=T.MathUtils.clamp(this.riderDelta+(c.mouse??0),-1,1)
      if(send||c.boost){n.ride(c.balance,c.boost,this.riderDelta);this.riderDelta=0}
    }
    if (this.driver) {
      if (this.race.mode === 'coop' && n.online && this.race.ids.length>1) {
        c.balance = this.time - this.rideAt < 0.45 ? this.axis : 0
        c.mouse=this.mouse;this.mouse=0
        c.boost = this.boost
        this.boost = false
      }
      this.player.input(c)
      if (send && this.player.frame) n.move(this.player.frame)
    }
    if (this.ai?.frame) this.ai.input(bot(this.ai.frame.pose, this.course))
  }
  renderActors(dt: number) {
    const { rows, net: n, lobby: l } = this,
      { mode, ids } = this.race
    if(mode==='arena')return
    rows.clear()
    if (this.driver && this.player.frame) rows.set(n.me.id, this.player.frame)
    if (this.ai?.frame) rows.set(cpu, this.ai.frame)
    for (const [id, f] of n.frames)
      if (n.people.has(id) && (this.hub || ids.includes(id)) && !(mode === 'coop' && ids[1] === id)) rows.set(id, f)
    this.focus = rows.get(this.driver ? n.me.id : ids[0]) || rows.values().next().value
    for (const [id, a] of this.actors)
      if (!rows.has(id) && !(this.driver && !this.player.frame)) {
        a.dispose()
        this.actors.delete(id)
      }
    for (const [id, f] of rows) {
      const self = id === n.me.id,
        look = self ? n.me.look : n.people.get(id)?.look || rival
      const rider = mode === 'coop' ? n.people.get(ids[1])?.look : undefined
      const other =
        rider ||
        (mode === 'coop' || mode === 'solo'
          ? {
              ...rival,
              body: look.body === 'male' ? ('female' as const) : ('male' as const),
              color: id === cpu ? '#ffcd42' : '#36a099',
            }
          : undefined)
      const key = this.lookKey(look)+'|'+mode+'|'+(rider?this.lookKey(rider):other?other.body+other.color:'')
      let a = this.actors.get(id)
      if (!a || (a.key !== key && !(mode === 'hub' && a.refreshLive(look,key)))) {
        // Keep shared programs alive until the replacement's first draw, even with an FPS cap.
        if (a?.mode === 'hub' && mode === 'hub' && !this.retired.has(id)) {
          a.actor.root.removeFromParent()
          this.retired.set(id,a)
        } else a?.dispose()
        a = new Team(this.stage.scene, look, mode, other, key)
        this.actors.set(id, a)
      }
      a.actor.root.visible = !l.editing || self
      if (a.actor.root.visible) {
        const pose=l.editing ? {...standing(l.angle),speed:l.running?5.25:0,time:this.time,...l.studio.preview()} : {...f.pose,weather:this.settings.weather}
        a.draw(dt,{...f,pose},self || id===cpu)
        if(!this.hub)this.stage.printStep(id,pose)
      }
    }
  }
  tick() {
    this.timer.update()
    const dt = Math.min(0.07, Math.max(0, this.timer.getDelta()))
    this.time += dt
    if(this.building){this.input.clear();this.input.active=false;return}
    this.input.active = !this.input.editing
    if (!this.input.active) this.input.clear()
    this.festival.tick(dt)
    if(this.festival.mini){if(this.cover.visible && (this.festival.game||this.festival.done))this.cover.end();return}
    if(this.festival.paused)return
    const send = this.time >= this.next
    if (send) this.next = this.time + 0.05
    if (!this.warm) this.control(this.input.read(!this.hub), send)
    this.renderActors(dt)
    const f = this.focus
    if (!f||document.querySelector('#mapEditor[open],#wall[open]')) return
    const sky=this.settings.weather??'clear'
    this.stage.weather=sky
    this.stage.view(f.pose, dt, this.input, this.lobby.editing, this.lobby.closeup)
    this.weather.update(sky,this.stage.camera,this.hub?undefined:this.course,f.pose.time,f.pose)
    if(this.stage.draw(dt,this.time,f.pose.time)){
      if(this.retired.size)this.releaseRetired()
      if(!this.driver && this.cover.visible)this.cover.end()
    }
    if (this.warm) {
      if ((!this.ai || this.ai.frame) && !--this.warm) {
        this.player.reset(this.settings)
        this.cover.end()
        this.ai?.reset({ ...this.settings,rhythm:false,spawnX: 1.08 })
        this.start = performance.now()
        this.sample = this.frames
        tone(880)
      }
    } else {this.hud.update(f,this.rows);this.festival.raceUpdate(f,this.rows,this.course.checks)}
    this.frames++
    const now = performance.now()
    if (now - this.start > 1000) {
      this.fps = ((this.frames - this.sample) * 1000) / (now - this.start)
      this.start = now
      this.sample = this.frames
    }
    if (!this.ready) {
      this.ready = true
      el('loading').hidden = true
      el('hud').hidden = new URLSearchParams(location.search).get('hud') === '0'
      console.info('Mökki valmis · WebGL2, Three ' + T.REVISION + ', Rapier-worker, COI=' + crossOriginIsolated)
    }
  }
}