import type {Sport} from './Schedule'
import {decode,legal,layout} from '../maps/Blueprint'
import type {Field} from '../maps/Fields'
export type Use=NonNullable<Field['use']>
export type MapSet=Partial<Record<Use,string>>
export const forSport=(s:Sport):Use=>s==='hunt'||s==='crate'||s==='derby'?s:'track'
const kinds:Use[]=['track','hunt','crate','derby']
export function validMaps(v:MapSet){
 return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,s])=>kinds.includes(k as Use)&&legal(s)&&(decode(s).use??'track')===k)
}
const storage='kesakisa.mapsByEvent'
export class MapShelf {
 private maps:MapSet={}
 private last=''
 setSeed(s:Sport,code:string){this.maps[forSport(s)]=code;try{localStorage.setItem(storage,JSON.stringify(this.maps))}catch{}}
 constructor(private selected:()=>string){
  try{const saved=JSON.parse(localStorage.getItem(storage)??'null');if(validMaps(saved))this.maps=saved}catch{}
 }
 update(){
  const code=this.selected();if(this.last===code)return
  this.last=code;const key=decode(code).use??'track'
  if(this.maps[key]!==code){this.maps[key]=code;try{localStorage.setItem(storage,JSON.stringify(this.maps))}catch{}}
 }
 describe(s:Sport){
  this.update();const key=forSport(s),code=this.maps[key]
  if(!code)return {track:'Perusrata',hunt:'Metsäsuunnistus',derby:'Rallimonttu',crate:'Korikehä'}[key]
  const p=decode(code)
  return p.name+' · '+(key==='track'?layout(p).finish+' m':key==='hunt'?(p.controls?.length||1)+' rastia':'Ø '+2*(p.radius??(key==='derby'?32:16))+' m')
 }
 mapsForCup(){this.update();return {...this.maps}}
 choose(s:Sport){this.update();return this.maps[forSport(s)]}
}
