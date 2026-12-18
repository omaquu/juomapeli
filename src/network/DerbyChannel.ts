import type { ArenaLink } from '../festival/Contracts'
import type { Race } from './Protocol'
import type { PeerNetworkManager } from './PeerNetworkManager'
import { initial } from '../core/Types'

type Results = {points:number;detail:string}[]
export type DerbySignal = {keys:number} | {state:string} | {scores:Results}
export function isDerby(r:Race){return r.mode==='arena'&&(r.meet?.event==='crate'||r.meet?.event==='derby')}
export function legalSignal(v:DerbySignal){
 if(!v || typeof v!=='object' || Object.keys(v).length!==1)return false
 if('keys' in v)return Number.isInteger(v.keys)&&v.keys>=0&&v.keys<=65535
 if('state' in v)return typeof v.state==='string' && v.state.length>0 && v.state.length<=21848 && v.state.length%4===0 && /^[a-zA-Z0-9+/]+={0,2}$/.test(v.state)
 return 'scores' in v && Array.isArray(v.scores)&&v.scores.length>0&&v.scores.length<=6&&v.scores.every(s=>s&&Number.isFinite(s.points)&&s.points>=-1&&s.points<=1e9&&typeof s.detail==='string'&&s.detail.length<=220)
}
export function allowed(r:Race,id:string,v:DerbySignal){
 return isDerby(r)&&r.ids.includes(id)&&('keys' in v ? id!==r.ids[0] : id===r.ids[0]&&(!('scores' in v)||v.scores.length===r.ids.length))
}
// Wire snapshots are Float32; a full 6 x 24-body collision scene stays bounded.
export function compressed(values:number[]){
 if(!values.length||values.length>4096||!values.every(v=>Number.isFinite(Math.fround(v))))throw Error('Virheellinen areenatila')
 return btoa(String.fromCharCode(...new Uint8Array(Float32Array.from(values).buffer)))
}
function expand(state:string){
 try{
   const raw=atob(state)
   if(raw.length%4 || raw.length>16384)return
   const values=new Float32Array(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer)
   if(values.every(Number.isFinite))return Array.from(values)
 }catch{/* malformed input is never rendered */}
}
export class DerbyChannel implements ArenaLink {
 private controls=new Map<number,{keys:number;time:number}>()
 private state?:number[]
 private lastInput=-1;private sent=-Infinity;private ended=false
 private race:Race
 index:number
 players:ArenaLink['players']
 constructor(private net:PeerNetworkManager,private finish:(scores:Results)=>void){
  this.race=net.race;this.index=this.race.ids.indexOf(net.me.id)
  this.players=this.race.ids.map(id=>{const p=net.people.get(id);return {name:p?.name??'Poistunut',look:p?.look??initial}})
 }
 accept(id:string,v:DerbySignal){
  if(this.ended||this.net.race!==this.race||!allowed(this.race,id,v))return
  if('keys' in v)this.controls.set(this.race.ids.indexOf(id),{keys:v.keys,time:performance.now()})
  else if('state' in v)this.state=expand(v.state)??this.state
  else{this.ended=true;this.finish(v.scores)}
 }
 input(keys:number){
  if(this.index<=0||this.ended||this.race!==this.net.race)return
  const now=performance.now();if(keys===this.lastInput&&now-this.sent<150)return
  this.lastInput=keys;this.sent=now;this.net.signal({keys})
 }
 read(i:number){
  if(!this.net.people.has(this.race.ids[i]))return -1
  const v=this.controls.get(i);return v&&performance.now()-v.time<550?v.keys:0
 }
 publish(values:number[]){
  if(this.index===0&&!this.ended&&this.race===this.net.race)this.net.signal({state:compressed(values)})
 }
 latest(){return this.state}
 results(scores:Results){
  if(this.index!==0||this.ended||this.race!==this.net.race)return
  const v={scores:this.players.map((_,i)=>({points:Math.max(-1,Math.min(1e9,scores[i]?.points??-1)),detail:(scores[i]?.detail??'Keskeytti').slice(0,200)}))}
  if(!legalSignal(v))throw Error('Puutteellinen romurallin tulos')
  this.net.signal(v);this.accept(this.net.me.id,v)
 }
}
