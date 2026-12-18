import type { ActivityGame, Arena } from '../Contracts'
import { jumps } from './jumps'
import { sprint } from './sprint'

export function createAthletics(arena: Arena): ActivityGame {
  return arena.activity === 'sprint' ? sprint(arena) : jumps(arena)
}
