import {validMaps,type MapSet} from '../festival/MapSet'
import {forecast} from '../festival/Schedule'
import {legalSignal,type DerbySignal} from './DerbyChannel'
import {validLook} from '../customization/LookData'
import {validMeet,isMark,type Meet,type Mark} from '../festival/Schedule'
import {legal} from '../maps/Blueprint'
import type { Look, Frame, Mode, Pose } from '../core/Types'
export type Person = { id: string; name: string; look: Look }
export type Race = {maps?:MapSet;cupWeather?:import('../festival/Contracts').Weather;map?:string; meet?:Meet; mode: Mode|'arena'; seed: number; ids: string[]; eliminate: boolean; round: number }
export const home = (): Race => ({ mode: 'hub', seed: 42, ids: [], eliminate: false, round: 0 })
export type Wire = { pose: Pose; rig: number[]; bottles: number[] }
export type Packet =
  | { t: 'hello'; p: Person }
  | { t: 'roster'; players: Person[] }
  | { t: 'race'; race: Race }
  | { t: 'text'; id: string; text: string }
  | { t: 'move'; id: string; round: number; frame: Wire }
  | { t: 'push'; id: string; round: number; target: string }
  | { t: 'ride'; id: string; round: number; axis: number; boost: boolean; mouse?:number }
  | {t:'derby';id:string;round:number;v:DerbySignal}
  | { t: 'reject' }
  | { t: 'pin';id:string;code:string }
  | {t:'progress';id:string;round:number;info:string;ratio:number}
  | { t:'mark';id:string;round:number;result:Mark }
  | { t: 'ping' }
export function pack(f: Frame): Wire {
  return { pose: f.pose, rig: Array.from(f.rig), bottles: Array.from(f.bottles) }
}
export function unpack(f: Wire): Frame {
  return { pose: f.pose, rig: new Float32Array(f.rig), bottles: new Float32Array(f.bottles) }
}
const idOK = (id: string) => typeof id === 'string' && /^[a-z0-9-]{1,60}$/i.test(id)
function person(p: Person) {
  return (
    p &&
    idOK(p.id) &&
    typeof p.name === 'string' &&
    p.name.length <= 18 &&
    p.name.trim() &&
    validLook(p.look)
  )
}
function pose(p: Pose) {
  return (
    p &&
    (p.soaked===undefined||typeof p.soaked==='boolean') && p.emotion===undefined && p.weather===undefined &&
    (p.climbing===undefined || (!!p.climbing && ['A','D','Space'].includes(p.climbing.hand) && typeof p.climbing.mountain==='boolean'
      && Number.isInteger(p.climbing.total) && p.climbing.total>0 && p.climbing.total<=64 && Number.isInteger(p.climbing.step) && p.climbing.step>=0 && p.climbing.step<=p.climbing.total
      && Number.isFinite(p.climbing.progress) && p.climbing.progress>=0 && p.climbing.progress<=1)) &&
    (p.remount===undefined||(Number.isFinite(p.remount)&&p.remount>=0&&p.remount<=1)) &&
    (!p.beat || (typeof p.beat.label==='string' && p.beat.label.length<128 && typeof p.beat.key==='string' && p.beat.key.length<32 && typeof p.beat.feedback==='string' && p.beat.feedback.length<128 && [p.beat.phase,p.beat.window,p.beat.combo].every(Number.isFinite))) &&
    [p.x, p.y, p.z, p.yaw, p.speed, p.balance, p.getup, p.boost, p.broken, p.time].every(
      (x) => Number.isFinite(x) && Math.abs(x) < 100000,
    ) &&
    [p.air, p.down, p.finished, p.crawl, p.out, p.mud].every((x) => typeof x === 'boolean')
  )
}
const floats = (a: number[], max: number) => Array.isArray(a) && (!a.length || a.length === max) && a.every(Number.isFinite)
export function valid(m: Packet) {
  if (!m || typeof m !== 'object') return false
  switch (m.t) {
    case 'hello':
      return person(m.p)
    case 'roster':
      return Array.isArray(m.players) && m.players.length <= 6 && m.players.every(person)
    case 'pin':return legal(m.code)
    case 'progress':return typeof m.info==='string'&&m.info.length<=100&&Number.isFinite(m.ratio)&&m.ratio>=0&&m.ratio<=1
    case 'mark':return Number.isInteger(m.round)&&isMark(m.result)
    case 'race': {
      const r = m.race
      return (
        r &&
        ['solo','beer','bags','paper','hub','coop','arena'].includes(r.mode) &&
        (r.maps===undefined||validMaps(r.maps)) && (r.cupWeather===undefined||Object.hasOwn(forecast,r.cupWeather)) &&
        Number.isInteger(r.seed) && (r.map===undefined||legal(r.map)) &&
        Number.isInteger(r.round) &&
        Array.isArray(r.ids) &&
        r.ids.length <= 6 &&
        r.ids.every(idOK) && (r.meet?validMeet(r.meet,r.mode,r.ids):r.mode!=='arena')
      )
    }
    case 'move':
      return m.frame && pose(m.frame.pose) && floats(m.frame.rig, 77) && floats(m.frame.bottles, 168)
    case 'text':
      return typeof m.text === 'string' && m.text.length <= 200
    case 'derby':return Number.isInteger(m.round)&&legalSignal(m.v)
    case 'ride':
      return (m.mouse===undefined||(Number.isFinite(m.mouse)&&Math.abs(m.mouse)<=1)) && [-1, 0, 1].includes(m.axis) && typeof m.boost === 'boolean'
    case 'push':
      return idOK(m.target)
    case 'reject':
      return true
    default:
      return false
  }
}