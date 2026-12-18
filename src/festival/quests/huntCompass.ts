import type { FieldPoint } from '../../maps/Fields'
import type { Arena } from '../Contracts'
import type { HuntCourse, Solid } from './huntCourse'

const directions = ['pohjoiseen', 'koilliseen', 'itään', 'kaakkoon', 'etelään', 'lounaaseen', 'länteen', 'luoteeseen']
const names: Record<Exclude<Solid['kind'], 'tree'>, string> = {
  hut: 'Punaiselta mökiltä', tower: 'Lipputornilta', rock: 'Lohkareelta', log: 'Tukista',
  barrel: 'Punaiselta tynnyriltä', bale: 'Heinäpaalilta', tires: 'Rengaspinolta', fence: 'Aidasta',
}
const wrap = (degrees: number) => ((degrees % 360) + 360) % 360
export function survey(from: FieldPoint, to: FieldPoint) {
  const dx = to.x - from.x,
    dz = to.z - from.z,
    distance = Math.hypot(dx, dz),
    degrees = distance ? wrap(Math.round((Math.atan2(dx, -dz) * 180) / Math.PI)) : 0
  return { distance, degrees, direction: directions[Math.round(degrees / 45) % 8] }
}

// Read only objects that survived course clearance. On open fields use a painted boundary.
function landmark(c: HuntCourse, end: FieldPoint) {
  const { top, bottom, left, right } = c.bounds
  let closest = 18, clue = ''
  for (const b of c.blocks) {
    if (b.kind === 'tree') continue
    const { distance, direction } = survey(b, end)
    if (distance >= closest) continue
    closest = distance
    clue = `${names[b.kind]} ${Math.round(distance)} m ${direction}.`
  }
  if (clue) return clue
  const margins = [end.z - top, right - end.x, bottom - end.z, end.x - left],
    gap = Math.min(...margins),
    edge = ['pohjois', 'itä', 'etelä', 'länsi'][margins.indexOf(gap)]
  return gap < 0.5 ? `Aivan ${edge}rajalla.` : `Valkoiselta ${edge}rajalta ${Math.round(gap)} m sisäänpäin.`
}

// Fixed instructions, never recomputed from the runner's live position.
export function routeBook(c: HuntCourse) {
  return c.spots.slice(1).map((end, i) => {
    const { distance, direction, degrees } = survey(c.spots[i], end),
      source = i ? `Rastilta ${i}` : 'Lähdöstä'
    return {
      course: distance < 0.5 ? 'Sama paikka' : `${degrees}° · ${Math.round(distance)} m`,
      clue: `${source} ${distance < 0.5 ? 'ei siirtymää' : direction}. ${landmark(c, end)}`,
    }
  })
}

// A tap turns one degree. Holding turns continuously after a short fine-adjustment window.
// This dial belongs to the player: neither its value nor steering ever sees the goal.
export function compass() {
  let angle = 0, held = 0, previous = 0
  return (a: Pick<Arena, 'keys' | 'taps'>, dt: number) => {
    const pressed = (k: string) => Number(a.keys.has(k) || a.taps.has(k)),
      turn = pressed('KeyX') - pressed('KeyZ')
    if (turn !== previous || a.taps.has('KeyX') || a.taps.has('KeyZ')) {
      angle = Math.round(angle) + turn
      held = 0
    }
    if (turn) {
      held += dt
      angle += turn * 90 * Math.max(0, Math.min(dt, held - 1 / 6))
    }
    previous = turn
    return wrap(Math.round(angle))
  }
}
