import {MapShelf} from './MapSet'
import {decode,encode} from '../maps/Blueprint'
import {disciplines,road,schedule,type Sport,type Meet,round} from './Schedule'
import type {PeerNetworkManager} from '../network/PeerNetworkManager'
import type {Weather} from './Contracts'
import './festival.css'
const $=<T extends HTMLElement=HTMLButtonElement>(id:string)=>document.getElementById(id) as T
export class Choose{
 shelf:MapShelf
 event:Sport='solo';cup=false
 constructor(private net:PeerNetworkManager,private ids:()=>string[],code:()=>string){
  this.shelf=new MapShelf(code)
  $('seed').onchange=()=>{
    const input=$<HTMLInputElement>('seed'),event=this.cup?'solo':this.event
    const map=this.shelf.choose(event)
    if(input.checkValidity()&&map)this.shelf.setSeed(event,encode({...decode(map),seed:+input.value}))
  }
  window.addEventListener('map-use',e=>{
    this.shelf.update()
    const use=(e as CustomEvent).detail
    if(['hunt','crate','derby'].includes(use)){this.event=use;this.cup=false}
    else if(!road(this.event))this.event='solo'
    this.applyMap()
    requestAnimationFrame(()=>document.querySelector('#modes .selected')?.scrollIntoView({block:'nearest'}))
  })
  const list=$('modes')
  for(const [i,s]of schedule.entries()){
    const [title,,capacity]=disciplines[s]
    const group=({0:'Esterata',5:'Yleisurheilu',8:'Heittolajit',12:'Seikkailut',16:'Sauna ja pelihuone',21:'Romurallit',23:'Vuorilajit'} as Record<number,string>)[i]
    if(group){const h=document.createElement('small');h.textContent=group;list.append(h)}
    const b=document.createElement('button');b.dataset.mode=s
    const tag=document.createElement('span');tag.textContent=s==='coop'?'Pari':capacity===1?'Vuoro':capacity===6?'Yhdessä':capacity+' / erä';b.append(title,tag)
    b.onclick=()=>{this.cup=false;this.event=s;this.render();this.applyMap()};list.append(b)
  }
  $('oneEvent').onclick=()=>{this.cup=false;this.render()};$('olympics').onclick=()=>{this.cup=true;this.render()}
  $('drink').onchange=()=>this.render();$('start').onclick=()=>this.launch()
 }
 private applyMap(){
  const code=this.shelf.choose(this.event);if(!code)return
  const p=decode(code);$<HTMLInputElement>('seed').value=String(p.seed)
  if(p.weather)$<HTMLSelectElement>('weather').value=p.weather
 }
 render(){const [title,brief,cap]=disciplines[this.event],n=this.ids().length,host=this.net.host
  for(const b of document.querySelectorAll<HTMLButtonElement>('[data-mode]'))b.classList.toggle('selected',!this.cup&&this.event===b.dataset.mode)
  $('oneEvent').setAttribute('aria-pressed',String(!this.cup));$('olympics').setAttribute('aria-pressed',String(this.cup))
  $('discipline').textContent=this.cup?'Kesäolympialaiset':title
  $('format').textContent=this.cup?schedule.length+' LAJIN SARJA':cap===1?'VUOROTELLEN':this.event==='coop'?'PARIKISA':cap===6?'YHTEISLÄHTÖ':cap+' PELAAJAA / ERÄ'
  $('brief').textContent=this.cup?'Kaikki lajit järjestyksessä. Sijoituksesta 10, 8, 6, 4, 2 tai 1 pistettä. Tasatulokset jakavat sijoituksen.':brief
  $('trackOptions').hidden=!(this.cup||road(this.event)||['throw','high','long','sprint','hunt','crate','derby','summit','hoist'].includes(this.event));$('drinkNote').hidden=!$<HTMLInputElement>('drink').checked
  $('mapTitle').textContent=this.shelf.describe(this.cup?'solo':this.event)
  $('mapTitle').parentElement!.hidden=!(this.cup||road(this.event)||['hunt','crate','derby'].includes(this.event))
  $('water').parentElement!.hidden=!(this.cup||road(this.event))
  const noPair=!this.cup&&this.event==='coop'&&this.net.online&&n!==2
  $('start').disabled=!host||!n||noPair||this.net.pending
  $('start').textContent=!host?'Isäntä valitsee lajin':!n?'Valitse osallistujat':noPair?'Valitse kaksi pelaajaa':this.cup?'Aloita olympialaiset':'Aloita kilpailu'
 }
 launch(){if(!this.net.host||$('start').disabled)return
  const field=$<HTMLInputElement>('seed');if(!field.checkValidity()){field.reportValidity();return}
  const ids=this.ids(),event=this.cup?schedule[0]:this.event
  const m:Meet={event,cup:this.cup,entrants:ids,totals:ids.map(()=>0),done:[],start:0,drink:$<HTMLInputElement>('drink').checked,weather:$<HTMLSelectElement>('weather').value as Weather}
  this.net.start(round({map:this.shelf.choose(event),maps:this.cup?this.shelf.mapsForCup():undefined,mode:'hub',ids,round:0,seed:+field.value,eliminate:$<HTMLSelectElement>('water').selectedIndex===1},m))
 }
}