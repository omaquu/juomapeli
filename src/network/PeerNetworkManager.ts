import {allowed,type DerbySignal} from './DerbyChannel'
import {safeLook} from '../customization/CharacterCreator'
import { Peer, type DataConnection } from 'peerjs'
import { home, pack, unpack, valid, type Person, type Race, type Packet } from './Protocol'
import type { Frame } from '../core/Types'
const local = new URLSearchParams(location.search).has('local') && ['127.0.0.1', 'localhost'].includes(location.hostname)
export class PeerNetworkManager {
  peer?: Peer
  links = new Map<string, DataConnection>()
  people = new Map<string, Person>()
  frames = new Map<string, Frame>()
  host = true
  code = ''
  race = home()
  status = 'Yksinpeli'
  online = false
  pending = false
  changed = () => {}
  onRace = () => {}
  onText = (_p: Person, _text: string) => {}
  onPush = (_id: string) => {}
  onSignal=(_id:string,_v:DerbySignal)=>{}
  signal(v:DerbySignal){this.send({t:'derby',id:this.me.id,round:this.race.round,v})}
  onRide = (_a: number, _boost: boolean, _mouse:number) => {}
  constructor(public me: Person) {
    this.people.set(me.id, me)
    addEventListener('pagehide', () => this.peer?.destroy())
  }
  private send(m: Packet, except = '') {
    this.links.forEach((c) => {
      if (c.open && c.peer !== except && (!(m.t === 'move'||(m.t==='derby'&&'state' in m.v)) || c.dataChannel.bufferedAmount < 64000)) c.send(m)
    })
  }
  connect(room = '') {
    this.leave()
    this.host = !room
    this.pending = true
    this.status = 'Yhdistetään…'
    this.changed()
    const code =
      room || Array.from(crypto.getRandomValues(new Uint8Array(6)), (v) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v % 32]).join('')
    const server = 'mokki-' + code,
      pid = this.host ? server : 'vieras-' + crypto.randomUUID()
    this.me.id = pid
    this.people = new Map([[pid, this.me]])
    const p = (this.peer = new Peer(
      pid,
      local ? { host: location.hostname, port: 9031, path: '/', secure: false, config: { iceServers: [] } } : {},
    ))
    const fail = (msg: string) => {
      if (this.peer === p) this.leave(msg)
    }
    setTimeout(() => {
      if (this.pending) fail('Yhteys aikakatkaistiin')
    }, 14500)
    const ready = () => {
      this.code = code
      this.status = 'Huone ' + code
      this.online = true
      this.pending = false
      this.changed()
    }
    p.on('error', (e) => {
      if (this.online && this.host) {
        this.status = 'Verkkovirhe: ' + e.type
        this.changed()
      } else fail('Ei yhteyttä: ' + e.type)
    })
    p.on('open', () => {
      if (p !== this.peer) return
      if (this.host) ready()
      else bind(p.connect(server, { reliable: true, serialization: 'json' }))
    })
    p.on('connection', (c) => {
      if (!this.host || this.peer !== p) {
        c.close()
        return
      }
      bind(c)
    })
    const bind = (c: DataConnection) => {
      let last = performance.now(),
        pulse = 0
      c.on('open', () => {
        if (p !== this.peer || this.links.has(c.peer)) {
          c.close()
          return
        }
        if (this.host && (this.links.size >= 5 || this.race.mode !== 'hub')) {
          c.send({ t: 'reject' })
          setTimeout(() => c.close(), 650)
          return
        }
        this.links.set(c.peer, c)
        last = performance.now()
        pulse = window.setInterval(() => {
          if (this.peer !== p || !c.open || this.links.get(c.peer) !== c) {
            clearInterval(pulse)
            drop()
            return
          }
          if (performance.now() - last > 6500) {
            drop()
            c.close()
            return
          }
          c.send({ t: 'ping' })
        }, 1300)
        if (!this.host) c.send({ t: 'hello', p: this.me })
        else
          setTimeout(() => {
            if (p === this.peer && !this.people.has(c.peer)) c.close()
          }, 6000)
      })
      c.on('data', (data) => {
        last = performance.now()
        const m = data as Packet
        if (p !== this.peer || this.links.get(c.peer) !== c || !valid(m)) return
        if (this.host) {
          if (m.t === 'hello') {
            if (this.race.mode === 'hub') {
              const fresh = !this.people.has(c.peer)
              this.people.set(c.peer, { ...m.p, id: c.peer, look:safeLook(m.p.look) })
              this.roster()
              if(fresh){c.send({t:'race',race:this.race});for(const code of this.pins)c.send({t:'pin',id:this.me.id,code})}
            }
            return
          }
          if (!this.people.has(c.peer) || !('id' in m)) return
          m.id = c.peer
          if ('round' in m && m.round !== this.race.round) return
          if(m.t==='derby'&&!allowed(this.race,m.id,m.v))return
          this.send(m, c.peer)
        } else if (m.t === 'roster') {
          this.people = new Map(m.players.map((u) => [u.id, u.id===pid?this.me:{...u,look:safeLook(u.look)}]))
          if (this.people.has(pid)) ready()
          return
        } else if (m.t === 'reject') {
          fail('Huone täynnä tai kisa käynnissä')
          return
        }
        this.receive(m)
      })
      const drop = () => {
        clearInterval(pulse)
        if (p !== this.peer || this.links.get(c.peer) !== c) return
        this.links.delete(c.peer)
        this.frames.delete(c.peer)
        this.people.delete(c.peer)
        if (!this.host) {
          fail('Yhteys isäntään katkesi')
          return
        }
        if (this.race.ids.includes(c.peer) && this.race.mode === 'coop'&&!this.race.meet) this.start(home())
        this.roster()
      }
      c.on('close', drop)
      c.on('error', drop)
    }
  }
  onProgress=(_id:string,_info:string,_ratio:number)=>{}
  progress(info:string,ratio:number){if(this.online&&this.links.size)this.send({t:'progress',id:this.me.id,round:this.race.round,info:info.slice(0,100),ratio})}
  onMark=(_m:import('../festival/Schedule').Mark)=>{}
  score(points:number,detail:string){const id=this.me.id;const packet={t:'mark' as const,id,round:this.race.round,result:{id,points,detail:detail.slice(0,200)}};this.receive(packet);this.send(packet)}
  onMap=(_code:string)=>{}
  pins:string[]=[]
  private remember(code:string){this.pins=[code,...this.pins.filter(x=>x!==code)].slice(0,12)}
  share(code:string){if(this.online&&this.race.mode==='hub'){this.remember(code);this.send({t:'pin',id:this.me.id,code})}}
  private receive(m: Packet) {
    if (m.t === 'race') {
      this.race = m.race
      this.frames.clear()
      this.onRace()
      return
    }
    if (!('id' in m) || ('round' in m && this.race.round !== m.round)) return
    const p = this.people.get(m.id)
    if (!p) return
    if(m.t==='pin'&&this.race.mode==='hub'){this.remember(m.code);this.onMap(m.code);return}
    if (m.t === 'text') this.onText(p, m.text)
    if (this.race.mode !== 'hub' && !this.race.ids.includes(m.id)) return
    if(m.t==='derby')this.onSignal(m.id,m.v)
    if(m.t==='progress')this.onProgress(m.id,m.info,m.ratio)
    if(m.t==='mark')this.onMark({id:m.id,points:m.result.points,detail:m.result.detail})
    if (m.t === 'move') this.frames.set(m.id, unpack(m.frame))
    if (m.t === 'push' && m.target === this.me.id) this.onPush(m.id)
    if (m.t === 'ride' && this.race.ids[1] === m.id && this.race.ids[0] === this.me.id) this.onRide(m.axis, m.boost,m.mouse??0)
  }
  roster() {
    if (this.host) this.send({ t: 'roster', players: [...this.people.values()] })
    else this.send({ t: 'hello', p: this.me })
    this.changed()
  }
  start(r: Race) {
    if (!this.host) return
    const race = { ...r, round: this.race.round + 1 }
    const m = { t: 'race' as const, race }
    this.send(m)
    this.receive(m)
  }
  text(text: string) {
    const m = { t: 'text' as const, id: this.me.id, text }
    this.send(m)
    this.receive(m)
  }
  move(f: Frame) {
    if (this.online && this.links.size) this.send({ t: 'move', id: this.me.id, round: this.race.round, frame: pack(f) })
  }
  ride(axis: number, boost: boolean,mouse=0) {
    this.send({ t: 'ride', id: this.me.id, round: this.race.round, axis, boost,mouse })
  }
  push(target: string) {
    this.send({ t: 'push', id: this.me.id, round: this.race.round, target })
  }
  leave(msg = 'Yksinpeli') {
    const p = this.peer
    this.peer = undefined
    p?.destroy()
    this.pins=[];this.links.clear()
    this.frames.clear()
    this.people.clear()
    this.me.id = 'local'
    this.people.set(this.me.id, this.me)
    this.online = this.pending = false
    this.host = true
    this.code = ''
    this.status = msg
    this.race = home()
    this.onRace()
    this.changed()
  }
}