import type { Arena, ActivityGame } from '../Contracts'
import { Play } from './play'
import { theft } from './theft'
import { maze } from './maze'
import { hunt } from './hunt'
import { dive } from './dive'

export function createQuest(arena: Arena): ActivityGame {
  const factory = { theft, maze, hunt, dive }[arena.activity as 'theft' | 'maze' | 'hunt' | 'dive']
  if (!factory) throw new Error(`Tuntematon seikkailu: ${arena.activity}`)
  const play = new Play(arena),
    tick = factory(play)
  play.art.flush(play.root)
  const update = (dt: number) => {
    if (play.done) return
    dt = Math.max(0, Math.min(dt, 0.1))
    play.input(dt)
    tick(dt)
  }
  update(0)
  return { update, dispose: () => play.dispose() }
}
