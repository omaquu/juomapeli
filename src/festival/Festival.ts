import {decode} from '../maps/Blueprint'
import {DerbyChannel,isDerby} from '../network/DerbyChannel'
import * as T from 'three'
import {disciplines,forecast,stage,schedule,round,type Mark,type Meet} from './Schedule'
import type {PeerNetworkManager} from '../network/PeerNetworkManager'
import type {InputManager} from '../core/InputManager'
import {finish} from '../core/Sound'
import type {Frame} from '../core/Types'
import type {Arena,Activity,ActivityGame} from './Contracts'
import {release} from '../core/Dispose'
import {el,dialog,show} from '../ui/Lobby'

const summitFactories=import.meta.glob<{createSummit:import('./Contracts').CreateGame}>('./summit/index.ts')
const derbyFactories=import.meta.glob<{createDerby?:import('./Contracts').CreateGame;createCrate?:import('./Contracts').CreateGame}>('./crash*/index.ts')
export class Festival{
 onLoadError=()=>{}
 private link?:DerbyChannel
 private nextUpdate=0
 game?:ActivityGame;scene?:T.Scene;camera?:T.PerspectiveCamera
 marks=new Map<string,Mark>();paused=false;done=false;holding=false;pending?:()=>void
 checkpoint=0;limit=0;token=0;next?:Meet;epoch=0;shown=false;lastTick=0
 get race(){return this.net.race}
 get active(){return this.race.ids.includes(this.net.me.id)}
 get mini(){return this.race.mode==='arena'}
 constructor(private net:PeerNetworkManager,private renderer:T.WebGLRenderer,private input:InputManager,private hold:(value:boolean)=>void){
  net.onSignal=(id,v)=>this.link?.accept(id,v)
  net.onProgress=(id,title,ratio)=>{
    if(!this.mini||this.active||!this.race.ids.includes(id)||this.marks.has(id))return
    const line=el('aDetail');line.textContent=this.name(id)+' · '+title
    const bar=el<HTMLProgressElement>('aProgress');bar.hidden=false;bar.value=ratio
  }
  net.onMark=m=>{if(!this.race.ids.includes(m.id)||this.marks.has(m.id))return
   this.marks.set(m.id,m)
   if(this.race.mode==='coop'&&this.race.ids[0]===m.id&&this.race.ids[1])this.marks.set(this.race.ids[1],{...m,id:this.race.ids[1]})
   this.board()
  }
  el('yield').onclick=()=>{if(confirm('Keskeytetäänkö oma suoritus?')){if(this.link?.index===0)this.link.results(this.race.ids.map((_,i)=>({points:i?0:-1,detail:i?'Erä keskeytyi':'Keskeytti'})));else this.submit(-1,'Keskeytti',0,true)}}
  el('podium').onclick=()=>this.board(true)
  el('advance').onclick=()=>{if(net.host&&this.next){const next=this.next;this.next=undefined;net.start(round(this.race,next))}}
  el('skipSip').onclick=el('ackSip').onclick=()=>this.resume();dialog('sip').oncancel=e=>{e.preventDefault();this.resume()}
 }
 reset(painted:Promise<void>=Promise.resolve()){
  this.link=undefined;this.nextUpdate=0;this.input.arena=this.mini;this.epoch++;this.marks.clear();this.done=this.paused=this.holding=this.shown=false;this.next=this.pending=undefined;this.checkpoint=0
  this.input.clear();this.game?.dispose();this.game=undefined
  if(this.scene)release(this.scene);this.scene=this.camera=undefined
  for(const id of ['yield','podium','heat','advance','miniHelp','arenaHud'])el(id).hidden=true
  const m=this.race.meet;if(!m)return
  const title=disciplines[m.event][0],heat=this.race.ids.map(id=>this.name(id)).join(' + ')
  this.limit=this.race.ids.length;this.token=0
  if(isDerby(this.race)&&this.limit>1){
   this.link=new DerbyChannel(this.net,scores=>{
    this.race.ids.forEach((id,i)=>{if(!this.marks.has(id))this.marks.set(id,{id,...scores[i]})})
    const display=()=>{finish();this.board(true)}
    if(this.active&&!this.done)this.pause(1,display);else display()
   })
  }
  el('heat').hidden=false;el('heat').textContent=(m.cup?(schedule.indexOf(m.event)+1)+' / '+schedule.length+' • ':'')+title+' · '+(this.mini?'Erä: '+heat:forecast[m.weather])
  el('yield').hidden=!this.active||this.race.mode==='coop'&&this.race.ids[1]===this.net.me.id
  if(this.mini){el('help').hidden=true;el('stats').hidden=true;el('arenaHud').hidden=false;el('heatName').textContent=title;el('aTitle').textContent='Valmistellaan…';el('aDetail').textContent='';el('aProgress').hidden=true
   if(this.active){const epoch=this.epoch;void painted.then(()=>{if(this.epoch===epoch)return this.load(m.event as Activity,epoch)}).catch(error=>{if(epoch!==this.epoch)return;console.error(error);this.onLoadError();el('aTitle').textContent='Lajin lataus epäonnistui';el('aDetail').textContent='Palaa mökille ja yritä uudelleen.'})}
   else{el('aTitle').textContent='Vuorossa '+heat;el('aDetail').textContent='Odota erän tulosta.'}
  }else el('help').hidden=false
 }
 private async load(activity:Activity,id:number){
  const create=activity==='summit'||activity==='hoist'?(await summitFactories['./summit/index.ts']()).createSummit:
   activity==='derby'?(await derbyFactories['./crashCar/index.ts']()).createDerby!:
   activity==='crate'?(await derbyFactories['./crashCrate/index.ts']()).createCrate!:
   ['roulette','slots','duel','sauna'].includes(activity)?(await import('./room')).createRoom:
   ['bowling','pins','throw','curl'].includes(activity)?(await import('./sports')).createSport:
   ['high','long','sprint'].includes(activity)?(await import('./athletics')).createAthletics:
   activity==='slow'?(await import('./Slow')).createSlow:(await import('./quests')).createQuest
  if(id!==this.epoch||this.done)return
  const scene=this.scene=new T.Scene(),camera=this.camera=new T.PerspectiveCamera(49,innerWidth/innerHeight,.025,300)
  const p=this.race.map?decode(this.race.map):undefined
  const field=p?.use===activity?p:p&&{season:p.season,view:p.view,weather:p.weather}
  const m=this.race.meet!,a:Arena={scene,camera,activity,field,link:this.link,seed:p?.seed??this.race.seed,weather:m.weather,renderer:this.renderer,look:this.net.me.look,name:this.net.me.name,keys:this.input.keys,taps:this.input.taps,
    hint:t=>{if(this.epoch===id){el('miniHelp').hidden=false;el('miniHelp').textContent=t}},
    status:(title,detail,progress)=>{if(this.epoch!==id)return;el('aTitle').textContent=title;el('aDetail').textContent=detail;const bar=el<HTMLProgressElement>('aProgress');bar.hidden=progress===undefined;if(progress!==undefined)bar.value=progress;if(performance.now()>this.nextUpdate){this.nextUpdate=performance.now()+240;this.net.progress(title,Math.min(1,Math.max(0,progress??0)))}} ,
    pause:n=>{if(id===this.epoch)this.pause(n)},finish:(points,detail,n)=>{if(id===this.epoch)this.submit(points,detail,n)}}
  this.game=create(a)
  this.input.clear()
 }
 private name(id:string){return this.net.people.get(id)?.name||'Poistunut'}
 private pause(n=1,after?:()=>void){
  if(!this.race.meet?.drink||n<=0){after?.();return}
  if(this.paused){if(after)this.pending=after;return}
  this.paused=true;this.hold(true);this.pending=after;this.input.clear()
  el('tokens').textContent='Pelimerkkejä: '+Math.min(99,Math.ceil(n))+' · Voit pitää tauon tai jatkaa heti.';show('sip')
 }
 private resume(){dialog('sip').close();this.input.clear();this.paused=false;this.hold(false);const after=this.pending;this.pending=undefined;after?.()}
 private submit(points:number,summary:string,n=1,skip=false){if(this.done)return;this.done=true;el('yield').hidden=true
  const send=()=>{finish();this.net.score(points,summary);this.board(true)}
  if(!skip&&!this.checkpoint)this.pause(n,send);else send()
 }
 raceUpdate(f:Frame,rows:Map<string,Frame>,checks:number[]){
  if(!this.race.meet||this.mini||this.paused)return
  const p=f.pose
  if(this.active&&!this.done&&!(this.race.mode==='coop'&&this.race.ids[1]===this.net.me.id)){
   if(p.finished||p.out){const penalty=2*p.broken;const record=p.out?'Putosi':p.time.toFixed(2)+' s'+(penalty?' + '+penalty+' s':'')+(this.race.mode==='beer'?' • '+p.broken+' rikki':this.race.mode==='bags'||this.race.mode==='paper'?' • '+p.broken+' putosi':'')
    this.submit(p.out?-1:Math.max(0,10000000-Math.round(100*(p.time+penalty))),record)}
   else if(!this.checkpoint&&this.race.meet.drink&&checks.length>1&&-p.z>=checks[Math.floor(checks.length/2)]&&!p.air&&!p.down){this.checkpoint++;this.pause()}
  }
  if(this.done&&dialog('results').open&&rows.has('cpu')){const b=rows.get('cpu')!.pose;el('score').textContent='Kerttu • tekoäly: '+(b.finished?b.time.toFixed(2)+' s':b.out?'Putosi':Math.floor(-b.z)+' m')}
 }
 tick(dt:number){
  const m=this.race.meet;if(!m)return
  if(performance.now()-this.lastTick>600){this.lastTick=performance.now();for(const id of this.race.ids)if(!this.net.people.has(id)&&!this.marks.has(id))this.net.onMark({id,points:-1,detail:'Poistunut'})}
  if(!this.mini)return
  if(this.link&&!this.net.people.has(this.race.ids[0])&&this.marks.size<this.limit){
   for(const id of this.race.ids)if(!this.marks.has(id))this.net.onMark({id,points:-1,detail:'Erän järjestäjä poistui'})
  }
  if(this.scene&&this.camera){const c=this.camera;c.aspect=innerWidth/innerHeight;c.updateProjectionMatrix();if(!this.done&&!this.paused)this.game?.update(dt)
   this.renderer.info.reset();this.renderer.render(this.scene,c)}
  this.input.taps.clear()
 }
 board(force=false){const m=this.race.meet;if(!m||this.paused)return
  const ready=this.marks.size===this.limit
  if(!force&&!ready&&!this.done&&!dialog('results').open)return
  if(!this.active&&!ready&&!force)return
  if(ready){this.done=true;el('yield').hidden=true}
  el('podium').hidden=false;el('resultMode').textContent=disciplines[m.event][0]
  const state=stage(m,[...this.marks.values()]);this.next=ready?state.next:undefined
  el('verdict').textContent=!ready?'Odotetaan muita':!state.complete?'Erä valmis':m.cup&&!state.next?'Loppupisteet':this.mini?'Tulokset':'Maalissa!'
  el('score').textContent=ready?(this.next?'Seuraavaksi: '+disciplines[this.next.event][0]:'Kisa päättyi.'):`${this.marks.size} / ${this.limit} valmiina`
  el('advance').hidden=!this.net.host||!this.next;el('advance').textContent=state.complete?'Seuraava laji →':'Seuraava erä →'
  el('again').textContent=this.net.host?(this.next||!ready?'Lopeta kilpailu':'Mökille'):'Poistu huoneesta'
  const rank=el('ranking');rank.replaceChildren()
  const final=ready&&m.cup&&!this.next
  const table=m.entrants.map((id,i)=>({id,i,mark:state.done.find(r=>r.id===id),points:ready?state.totals[i]:m.totals[i]}))
  table.sort((a,b)=>final?b.points-a.points:(b.mark?.points??-2)-(a.mark?.points??-2))
  for(const item of table){const div=document.createElement('div'),b=document.createElement('b');div.append(this.name(item.id)+(item.id===this.net.me.id?' • sinä':''));b.textContent=(item.mark?.detail??(this.race.ids.includes(item.id)?'Radalla':'Odottaa'))+(m.cup?' · '+item.points+' p':'');div.append(b);rank.append(div)}
  show('results')
 }
}