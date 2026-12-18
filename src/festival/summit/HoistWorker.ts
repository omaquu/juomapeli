import R from '@dimforge/rapier3d-compat'
import { Rigging } from './Rigging'
import type { Setup, Haul } from './Rules'

// A fresh worker belongs to one turn. Arena drives time, so pauses never consume a turn.
const ready=R.init()
let game:Rigging
self.onmessage=async({data}:MessageEvent<Setup|Haul>)=>{
  await ready
  if('seed' in data){
    game=new Rigging(data)
    self.postMessage(game.state)
  }else if(!game.state.done){
    const state=game.advance(data)
    self.postMessage(state)
    if(state.done) game.dispose()
  }
}
