import type {Arena,ActivityGame} from '../Contracts'
import {course} from './Layout'
import {Playback,readFrame,type Frame} from './Frames'
import {drawDerby} from './View'

function input(keys:Set<string>){
 const down=(key:string,arrow:string)=>+(keys.has('Key'+key)||keys.has('Arrow'+arrow))
 return down('W','Up')|down('S','Down')<<1|down('A','Left')<<2|down('D','Right')<<3|+keys.has('Space')<<4|+keys.has('KeyR')<<5
}
interface Snapshot {state:number[];scores?:{points:number;detail:string}[]}
export function createDerby(a:Arena):ActivityGame{
 const {link}=a,index=link?.index??0,people=link?.players.length??1
 const map=course(a.field,a.weather,a.seed)
 const worker=index===0?new Worker(new URL('./Worker.ts',import.meta.url),{type:'module'}):undefined
 const playback=new Playback()
 let state:Frame|undefined,finished=false,send=0,lastKeys=-1,publish=0
 const draw=drawDerby(a,map,index)
 a.hint('W/S kaasu ja pakki · A/D ohjaus · Väli käsijarru · C taakse · R pohjassa 1 s: palauta pysähtynyt auto')
 a.status('Romuralli',worker?'Valmistellaan autoja…':'Odotetaan lähtöä…')
 if(worker){
  worker.onmessage=({data}:MessageEvent<Snapshot>)=>{
   if(finished)return
   state=readFrame(data.state)
   if(link&&(publish<=0||data.scores)){
    link.publish(data.state);publish+=1/12
   }
   if(data.scores){
    finished=true
    draw(state,0)
    worker.terminate()
    if(link)link.results(data.scores)
    else a.finish(data.scores[0].points,data.scores[0].detail)
   }
  }
  worker.onerror=()=>{if(!finished)a.status('Ajofysiikka ei käynnistynyt','Keskeytä erä ja yritä uudestaan.')}
  worker.postMessage({map,people})
 }
 return {
  update(dt){
   if(finished)return
   const mask=input(a.keys)
   dt=Math.min(.1,Math.max(0,dt))
   if(worker){
    if(state&&dt>0){
     publish=Math.max(-.1,publish-dt)
     const inputs=Array.from({length:people},(_,i)=>i===0?mask:link!.read(i))
     worker.postMessage({dt,inputs})
    }
   }else if(link){
    send-=dt
    if(mask!==lastKeys||send<=0){link.input(mask);lastKeys=mask;send=.075}
    playback.push(link.latest())
    state=playback.sample(dt)
   }
   if(state)draw(state,dt)
  },
  dispose(){finished=true;worker?.terminate()}
 }
}
