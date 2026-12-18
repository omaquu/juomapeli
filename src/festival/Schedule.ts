import {forSport} from './MapSet'
import {decode} from '../maps/Blueprint'
import type {Mode} from '../core/Types'
import type {Activity,Weather} from './Contracts'
import type {Race} from '../network/Protocol'
export type Sport=Exclude<Mode,'hub'>|Activity
export const disciplines={
 solo:['Eukonkanto','Tasapainota hiirellä tai Q/F. Seuraa rytmimerkkejä mudassa, mäessä ja seinällä. Yksin saat tekoälyvastustajan.',6],
 coop:['Eukonkanto · pari','Ensimmäinen juoksee, toinen tasapainottaa hiirellä tai nuolilla ← → ja antaa vauhtia ↑. Yksin voitte pelata samalla näppäimistöllä.',2],
 beer:['Kaljakorin kanto','Vie 24 pulloa ehjinä maaliin. Pitkä spurtti voi rikkoa pulloja. Jokaisesta lisätään 2 sekuntia.',6],
 bags:['Kauppakassikisa','Juokse kahden ostoskassin kanssa. Äkkikäännökset heilauttavat ostoksia. Pudotus maksaa 2 s.',6],
 paper:['Paperikassiralli','Paperi kastuu mudassa ja sateessa. Vältä iskuja ja pitkiä spurtteja. Jokainen pudotus maksaa 2 s.',6],
 high:['Korkeushyppy','Ylitä rima kolmella yrityksellä. Ajoita ponnistus.',1],long:['Pituushyppy','Kiihdytä ja ponnista ennen lankkua.',3],sprint:['Kaljapikajuoksu','Juokse sata metriä rytmissä A ja D. Horjahduksesta noustaan R:llä.',6],
 bowling:['Kaljakeilaus','Kaada pullorivi vierittämällä pulloa.',2],pins:['Mölkky','Kaada numeroituja puukeiloja. Yksi antaa numeronsa, useampi lukumäärän.',1],
 throw:['Pullonheitto','Valitse kulma ja voima. Pisin kantama voittaa.',3],curl:['Pöytäcurling','Liu’uta pullot baaripöydän maalirenkaisiin.',1],
 hunt:['Pullosuunnistus','Lue rastivihje, ota kompassista suunta ja etsi kätketty pullo.',6],dive:['Sukellus','Sukella järven pohjaan ja etsi pullo. Tarkkaile ilmaa.',6],
 theft:['Juoksukaljat','Hiivi hyllyjen välissä, poimi saalis ja pakene sarjakuvajahtia.',1],maze:['Kaljalabyrintti','Ohjaa huojuva hahmo reitin läpi. Kaadetut pullot vähentävät pisteitä.',2],
 sauna:['Löylykisa','Heitä löylyä ja ajoita kuusi virtuaalista juomaa. Varo ylikuumenemista.',3],
 duel:['Kaljaduelli','Rytmikisa virtuaalista vastustajaa vastaan. Tarkkuus ratkaisee.',2],
 slow:['Hidas huikka','Kallista virtuaalipulloa hiirellä. Pisimpään katkeamatta virtaava pullo voittaa.',1],
 roulette:['Kaljaruletti','Arvaa väri. Osuma tuplaa pelimerkit. Ei rahapanoksia.',1],
 slots:['Hedelmäpeli','Pyöräytä kiekot ja pysäytä oikeaan aikaan. Vain pelipisteitä.',1],
 crate:['Koriralli','Suojaa pulloja kutistuvalla kentällä. Viimeinen pystyssä voittaa.',6],
 derby:['Romuralli','Eniten pisteitä kerännyt voittaa. Vahinko 1 p / yksikkö, romutus +25 p. Suojaa renkaita!',6],
 summit:['Vuorikiipeily','Valitse otteet rytmissä ja ponnista kohti huippua. Vältä putoamisia.',1],
 hoist:['Tuulinen korinosto','Nosta kori kalliojyrkänteelle. Vastusta puuskia ja väistä seinämää sekä naapuria.',1]
} as const
export const schedule=Object.keys(disciplines) as Sport[]
export const road=(s:Sport):s is Exclude<Mode,'hub'>=>['solo','coop','beer','bags','paper'].includes(s)
export const forecast:Record<Weather,string>={clear:'Pouta',wind:'Puuskat',rain:'Sade',storm:'Myrsky',snow:'Lumisade'}
export type Mark={id:string;points:number;detail:string}
export type Meet={event:Sport;cup:boolean;entrants:string[];totals:number[];done:Mark[];start:number;drink:boolean;weather:Weather}
export function isMark(m:Mark){return !!m&&typeof m.id==='string'&&Number.isFinite(m.points)&&m.points>=-1&&m.points<=1e9&&typeof m.detail==='string'&&m.detail.length<=220}
export function heat(meet:Meet){return meet.entrants.slice(meet.start,meet.start+disciplines[meet.event][2])}
export function validMeet(m:Meet,mode:string,ids:string[]){return !!m&&schedule.includes(m.event)&&Object.hasOwn(forecast,m.weather)&&typeof m.cup==='boolean'&&typeof m.drink==='boolean'&&Array.isArray(m.entrants)&&m.entrants.length<=6&&m.entrants.every(x=>typeof x==='string'&&x.length<64)&&new Set(m.entrants).size===m.entrants.length&&Array.isArray(m.totals)&&m.totals.length===m.entrants.length&&m.totals.every(Number.isFinite)&&Array.isArray(m.done)&&m.done.length<=6&&m.done.every(isMark)&&Number.isInteger(m.start)&&m.start>=0&&m.start<m.entrants.length&&mode===(road(m.event)?m.event:'arena')&&heat(m).join(',')===ids.join(',')}
export function round(base:Race,m:Meet):Race{
 const map=base.maps?base.maps[forSport(m.event)]:base.map
 const plan=map?decode(map):undefined
 const weather=base.cupWeather??m.weather
 const meet=base.maps?{...m,weather:plan?.weather??weather}:m
 return {...base,cupWeather:base.maps?weather:undefined,map,seed:plan?.seed??base.seed,mode:road(m.event)?m.event:'arena',meet,ids:heat(m)}
}
export function stage(meet:Meet,marks:Mark[]){
 const done=[...meet.done,...marks],start=meet.start+heat(meet).length
 if(start<meet.entrants.length)return {done,totals:meet.totals,next:{...meet,start,done},complete:false}
 const totals=meet.entrants.map((id,i)=>{
 const s=done.find(row=>row.id===id);if(!s||s.points<0)return meet.totals[i]
 return meet.totals[i]+Math.max(1,10-2*done.filter(row=>row.points>s.points).length)
 });const event=schedule[schedule.indexOf(meet.event)+1]
 const next=meet.cup&&event?{...meet,event,totals,start:0,done:[]}:undefined
 return {done,totals,next,complete:true}
}