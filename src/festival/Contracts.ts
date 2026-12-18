import type * as T from 'three'
import type {Look} from '../core/Types'
export type Activity='sauna'|'duel'|'roulette'|'slots'|'bowling'|'pins'|'throw'|'curl'|'theft'|'maze'|'hunt'|'dive'|'high'|'long'|'sprint'|'slow'|'crate'|'derby'|'summit'|'hoist'
export type Weather='clear'|'rain'|'wind'|'storm'|'snow'
export interface ArenaLink {
 index:number;players:{name:string;look:Look}[]
 input(keys:number):void;read(index:number):number
 publish(state:number[]):void;latest():number[]|undefined
 results(scores:{points:number;detail:string}[]):void
}
export interface Arena {
 field?:import('../maps/Fields').Field;link?:ArenaLink
 scene:T.Scene; camera:T.PerspectiveCamera; renderer:T.WebGLRenderer
 seed:number; weather:Weather; look:Look; name:string; activity:Activity
 // Assigned renderer uses full viewport; parent handles render, resizing, teardown, input blur and HUD.
 keys:Set<string>; taps:Set<string>; // KeyboardEvent.code e.g. Space KeyW ArrowLeft, taps valid during update only
 status:(title:string,detail:string,progress?:number)=>void // progress 0..1
 hint:(text:string)=>void
 finish:(points:number,summary:string,sips?:number)=>void // higher is better, nonnegative finite; sips only optional break prompt
 pause:(sips?:number)=>void // optional sip checkpoint, engine pauses both inputs and update if enabled
}
export interface ActivityGame{update(dt:number):void;dispose():void}
export type CreateGame=(arena:Arena)=>ActivityGame