import { initial, type Look } from '../core/Types'

export const shape = {
  biceps:'Hauikset',wrist:'Kyynärvarret',faceLength:'Kasvojen pituus',chinSharpness:'Leuan terävyys',chestLeft:'Vasen',chestRight:'Oikea',
  torso:'Ylävartalo', chest:'Rinta', belly:'Vatsa', hips:'Lantio', seat:'Pakarat', thigh:'Reidet', calf:'Pohkeet',
  headSize:'Pään koko',faceWidth:'Kasvojen leveys',cheeks:'Posket',jaw:'Leuan leveys',
}
export const fitControls = {upperTightness:'Yläosan kireys',lowerTightness:'Alaosan kireys',sockTightness:'Sukkien kireys'}
export const dynamics = {...fitControls,motion:'Jousiliike', hairMotion:'Hiusten liike', eyeDepth:'Silmien syvyys'}
export const shades = {
  color:initial.color,bottomColor:'#203566',hairColor:initial.hairColor,eyeColor:initial.eyeColor,
  accent:'#fff1ab',accentBottom:'#fff1ab',shoeColor:'#253758',legColor:'#282035',makeupColor:'#904780',lipColor:'#b74b60',
}
export const labels = {
  hair:'Kampaus',eye:'Silmät',outfit:'Yläosa',bottom:'Alaosa',hat:'Päähine',decor:'Koriste',
  makeup:'Meikki',neckwear:'Kaulakoru',hosiery:'Sukat',footwear:'Kengät',pattern:'Yläkuosi',patternBottom:'Alakuosi',
}
export type Option = keyof typeof labels
export type Color = keyof typeof shades
export type Slider = keyof typeof shape | keyof typeof dynamics
export type Catalog = Record<Option,readonly string[]>
const keys = <T extends object>(o:T) => Object.keys(o) as (keyof T)[]
export const options=keys(labels)
export const maxShape=(key:string)=>key==='chestLeft'||key==='chestRight'?2:1
export const sliders=keys({...shape,...dynamics})
export function isColor(s:unknown):s is string {return typeof s==='string' && /^#[a-f0-9]{6}$/i.test(s)}
export const defaults = { male:initial.hair, female:151 }
export function sanitize(source:Partial<Look>|null,catalog:Catalog):Look {
  const body=source?.body==='female'?'female':'male'
  const l:Look={...initial,body,kitMask:3}
  if(Number.isInteger(source?.kitMask)&&source!.kitMask!>=0&&source!.kitMask!<=3) l.kitMask=source!.kitMask
  for(const k of options){
    // Original profiles used a single 0–4 set ID for both layers. An explicit 0 is a choice.
    const n=k==='bottom' && source?.bottom===undefined && (source?.outfit??5)<5 ? source?.outfit : source?.[k]
    l[k]=typeof n==='number' && Number.isInteger(n) && n>=0 && n<catalog[k].length ? n : k==='hair'?defaults[body]:0
  }
  for(const k of keys(shades)) {
    const c=source?.[k];l[k]=isColor(c)?c:shades[k]
  }
  for(const k of sliders){
    const n=source?.[k],limited=Object.hasOwn(dynamics,k)
    l[k]=typeof n==='number' && Number.isFinite(n) ? Math.min(maxShape(k),Math.max(limited?0:-1,n)) : Object.hasOwn(fitControls,k)?.5:limited?.65:0
  }
  return l
}
// Wire validation stays independent of WebGL. Bound array access against the installed catalog when dressing.
export function validLook(l:Look){
  if (!l || typeof l!=='object' || !['male','female'].includes(l.body))return false
  for(const k of keys(initial)) if(!Object.hasOwn(l,k))return false
  return keys(l).every(k=>{
    const v=l[k]
    if(k==='body') return true
    if(Object.hasOwn(shades,k))return isColor(v)
    if(typeof v!=='number'||!Number.isFinite(v))return false
    if(Object.hasOwn(shape,k))return v>=-1&&v<=maxShape(k)
    if(Object.hasOwn(dynamics,k))return v>=0&&v<=1
    return Number.isInteger(v)&&v>=0&&(k==='kitMask'?v<=3:Object.hasOwn(labels,k)&&v<(k==='hair'?200:64))
  })
}