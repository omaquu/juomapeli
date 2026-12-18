import R from '@dimforge/rapier3d-compat'
import {Derby} from './Derby'
import {DT,type Layout} from './Layout'

type Command={map:Layout;people:number}|{dt:number;inputs:number[]}
let game:Derby|undefined,acc=0
// Pääsäie odottaa alkutilaa ennen ensimmäistä syötettä. Ei omaa kelloa tauon aikana.
self.onmessage=async({data}:MessageEvent<Command>)=>{
 if('map' in data){
  await R.init()
  game=new Derby(data.map,data.people)
 }else if(game&&!game.done){
  acc+=Math.min(.1,data.dt)
  while(acc>=DT&&!game.done){game.tick(data.inputs);acc-=DT}
 }else return
 self.postMessage({state:game.frame(),scores:game.done?game.results():undefined})
 if(game.done){game.world.free();game=undefined}
}
