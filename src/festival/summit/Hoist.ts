import * as T from 'three'
import { clamp } from '../../core/MathUtils'
import type { Arena, ActivityGame } from '../Contracts'
import { cargo } from './Crane'
import { climber } from './Climber'
import { valley } from './Valley'
import { hoistResult, initialState, lift, limit, neighborX, type Haul, type State } from './Rules'

export function hoist(a:Arena):ActivityGame{
  const {camera:cam,keys,seed,weather}=a
  const vista=valley(a,14.1,2.1),load=cargo(a),other=climber(a)
  const worker=new Worker(new URL('./HoistWorker.ts',import.meta.url),{type:'module',name:'Vinssi · Rapier 120 Hz'})
  let s=initialState({seed,weather}), ready=false, center=.85, submitted=false, failed=false
  worker.onmessage=({data}:MessageEvent<State>)=>{s=data;ready=true}
  worker.onerror=()=>{failed=true}
  worker.postMessage({seed,weather})
  a.hint('W nosta · S laske · A/D ohjaa · Välilyönti jarruttaa. Varo kallioita ja kiipeilijää!')
  const held=(k:string,arrow:string)=>+(keys.has(k)||keys.has(arrow))
  return {update(dt){
    if(submitted)return
    dt=clamp(dt,0,.1)
    if(ready&&!s.done&&!failed){
      const input:Haul={dt,pull:held('KeyW','ArrowUp')-held('KeyS','ArrowDown'),
        steer:held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),brake:keys.has('Space')}
      if(dt>0)worker.postMessage(input)
    }
    const hurt=s.source==='Kiipeilijä'&&s.time-s.hitAt<.5
    // Alternate on the same staggered holds drawn along the neighbouring line.
    const hands=[0,1].map(i=>{
      const base=2.27+i*.42, progress=(s.rival+.69-base)/.84
      const index=Math.floor(progress)+T.MathUtils.smoothstep(progress%1,.34,.64)
      return {x:neighborX+(i?.28:-.28),y:base+index*.84}
    })
    const feet=hands.map((h,i)=>({x:h.x,y:hands[1-i].y-1.26}))
    other.move(dt,neighborX,s.rival-.89,.4+(hurt?.12:0),hands,feet,0,hurt)
    load.update(s,dt)
    center=T.MathUtils.damp(center,s.y+.86,7,dt)
    vista.follow(center)
    const dist=Math.max(1,1.05/cam.aspect)
    cam.position.set(-1.03*dist,center+1.14*dist,5.74*dist);cam.lookAt(s.x*.23,center,.49)
    const wind=`Tuuli ${s.wind<0?'←':'→'} ${Math.abs(s.wind).toFixed(1)} m/s`
    const feedback=s.time-s.hitAt<.8?`${s.source}!`:`${(limit-s.time).toFixed(1)} s`
    const title=s.wait?`Nosta · ${Math.ceil(s.wait)} s`:`${clamp(s.y,0,lift).toFixed(1)} / ${lift} m · ${24-s.broken} ehjää`
    if(failed)a.status('Vinssi ei käynnistynyt','Keskeytä ja yritä uudelleen.')
    else if(!ready)a.status('Kiristetään köyttä…','24 pulloa · 14 metriä',0)
    else a.status(title,`${wind} · ${feedback}`,clamp(s.y/lift,0,1))
    if(s.done){
      submitted=true;worker.terminate()
      const r=hoistResult(s);a.finish(r.points,r.detail)
    }
  },dispose(){worker.terminate();other.dispose();load.dispose();vista.dispose()}}
}
