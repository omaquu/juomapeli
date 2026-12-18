import type {Weather} from '../festival/Contracts'
export const views=['lake','forest','fell','meadow'] as const
export const seasons=['summer','autumn','winter','spring'] as const
export const props=['rock','tires','log','bale','barrel','fence'] as const
export type Prop=typeof props[number]
export type FieldPoint={x:number;z:number}
export type Field={
  use?:'track'|'hunt'|'derby'|'crate'
  season?:typeof seasons[number]; view?:typeof views[number]; weather?:Weather
  dots?:({kind:Prop}&FieldPoint)[]
  checks?:number[]; controls?:FieldPoint[]; radius?:number
}
