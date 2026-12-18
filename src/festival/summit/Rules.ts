import { clamp, seeded } from '../../core/MathUtils'
import type { Weather } from '../Contracts'

export const limit = 60, lift = 14, crane = 16.35, hook = .64, plane = .61
export const neighborX = 1.06, ropeStart = crane - hook
export const fins = [
  { side: -1, y: 2.8, edge: .77 },
  { side: 1, y: 6.7, edge: .62 },
  { side: -1, y: 9.9, edge: .69 },
  { side: 1, y: 12.35, edge: .93 },
]
export type Setup = { seed: number; weather: Weather }
export type Haul = { dt: number; pull: number; steer: number; brake: boolean }
export function wind(t: number, {seed,weather}: Setup) {
  const phase = (seed >>> 0) % 6283 * .001
  const gust = weather === 'storm' ? 1.32 : weather === 'wind' ? 1.17 : 1
  return gust * (6.2*Math.sin(1.48*t+phase) + 2.7*Math.sin(2.36*t-2*phase) + 1.6*Math.cos(.94*t))
}
export function neighbour(t:number) {
  return 3.9 - .91*Math.cos(.58*t) + .065*Math.sin(4*t)
}
export function initialState(s:Setup) {
  return {x:0, y:0, angle:0, time:0, wait:5, wind:wind(0,s), rival:neighbour(0), rope:ropeStart,
    broken:0, wallHits:0, climberHits:0, hitAt:-5, source:'', done:false, success:false}
}
export type State = ReturnType<typeof initialState>
export function hoistResult(s:State) {
  const bottles = 24-s.broken, height = clamp(Math.min(s.y,ropeStart-s.rope),0,lift)
  const points = s.success ? 2000 + 80*bottles + Math.round(10*(limit-s.time)) : Math.round(height*50*bottles/24)
  const result = s.success ? 'Huipulla' : !bottles ? 'Kori hajosi' : 'Aika loppui'
  return {points, detail:`${result} · ${height.toFixed(1)} m · ${bottles}/24 ehjää · ${s.time.toFixed(2)} s · ${points} p`}
}

export type Pin = {x:number; y:number}
export type Stance = Pin & {hand:number; jump:boolean; hands:Pin[]; feet:Pin[]}
export function route(seed:number) {
  const rand=seeded(seed), path:Stance[]=[]
  let x=0, y=0
  for(let n=0;n<=28;n++) {
    const hand=(n+1)%2, jump=[6,13,19,25].includes(n), prev=path[n-1]
    if(n){
      x=clamp(x+(jump?(x>0?-.49:.49):(rand()-.5)*.24),-.49,.49)
      y+=jump?1.22:.295+.035*rand()
    }
    const hands: Pin[]=[], feet: Pin[]=[]
    for(let i=0;i<2;i++){
      const side=i?1:-1
      hands.push(i===hand||jump||!n?{x:x+side*(.24+.09*rand()),y:y+(i===hand?1.7:1.39)}:prev.hands[i])
      feet.push(i!==hand||jump||!n?{x:x+side*(.21+.085*rand()),y:y+(i!==hand?.49:.18)}:prev.feet[i])
    }
    path.push({x,y,hand,jump,hands,feet})
  }
  return path
}
