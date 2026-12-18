import type { Arena, ActivityGame } from '../Contracts'
import { climb } from './Climb'
import { hoist } from './Hoist'

export function createSummit(a:Arena):ActivityGame {
  return a.activity==='hoist'?hoist(a):climb(a)
}
