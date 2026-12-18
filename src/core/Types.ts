export type Mode = 'hub' | 'solo' | 'coop' | 'beer'|'bags'|'paper'
export type Look = {
  body: 'male' | 'female'
  hair: number
  hairColor: string
  eye: number
  eyeColor: string
  outfit: number
  kitMask?: number
  bottom?: number
  bottomColor?: string
  color: string
  hat: number
  decor: number
  biceps?:number; wrist?:number; faceLength?:number; chinSharpness?:number; chestLeft?:number; chestRight?:number
  chest?: number; seat?: number; hips?: number; belly?: number; torso?: number
  thigh?: number; calf?: number; headSize?: number; jaw?: number; cheeks?: number; faceWidth?: number
  motion?: number; hairMotion?: number; eyeDepth?: number
  upperTightness?: number; lowerTightness?: number; sockTightness?: number
  makeup?: number; lipColor?: string; makeupColor?: string
  footwear?: number; hosiery?: number; neckwear?: number; shoeColor?: string; legColor?: string
  pattern?: number; patternBottom?: number; accent?: string; accentBottom?: string
}
export const initial: Look = {
  body: 'male',
  hair: 0,
  hairColor: '#482c36',
  eye: 0,
  eyeColor: '#268c9a',
  outfit: 0,
  color: '#ed503c',
  hat: 0,
  decor: 0,
}
export type Box = {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
  rx?: number
  ry?: number
  kind?: 'mud' | 'raft' | 'crawl' | 'climb' | 'step' | 'ice' | 'prop'
  prop?:import('../maps/Fields').Prop
  mountain?:boolean
  terrain?: 'left' | 'right' | 'holes'
  phase?: number
}
export type Course = { field?:import('../maps/Fields').Field; boxes: Box[]; finish: number; water: [number, number]; waters?: [number,number][]; signs?: {d:number;label:string}[]; path: number[]; checks: number[] }
export type Emotion = 'auto'|'smile'|'blush'|'sad'|'cry'|'panic'|'grit'|'calm'
export type Pose = {
  emotion?: Emotion
  // Local wardrobe only. Never infer a live race surface from an expression.
  surfacePreview?: 'clear' | 'sweat' | 'soaked' | 'rain' | 'snow' | 'mud'
  weather?: import('../festival/Contracts').Weather
  soaked?: boolean
  beat?:{key:string;phase:number;window:number;combo:number;label:string;feedback:string}
  remount?:number
  climbing?:{hand:'A'|'D'|'Space';step:number;total:number;progress:number;mountain:boolean}
  x: number
  y: number
  z: number
  yaw: number
  speed: number
  crawl: boolean
  air: boolean
  mud: boolean
  down: boolean
  balance: number
  boost: number
  clink?: number
  damp?:number
  risk?: number
  broken: number
  getup: number
  time: number
  finished: boolean
  out: boolean
}
export type Controls = {
  tap?:string; mouse?:number
  x: number
  z: number
  jump: boolean
  crawl: boolean
  climb: boolean
  rise: boolean
  balance: number
  sprint?: boolean
  boost: boolean
}
// All positions in meters; yaw 0 = +Z. Actor origin at feet. World-space poses [x,y,z,qx,qy,qz,qw] per body.
export const joints = [
  'hips',
  'chest',
  'head',
  'leftUpperArm',
  'leftLowerArm',
  'rightUpperArm',
  'rightLowerArm',
  'leftUpperLeg',
  'leftLowerLeg',
  'rightUpperLeg',
  'rightLowerLeg',
] as const
export type Joint = (typeof joints)[number]
export type Frame = { pose: Pose; rig: Float32Array; bottles: Float32Array }
export type Setup = {rhythm?:boolean; nonce?:number;weather?:import('../festival/Contracts').Weather; mode: Mode; course: Course; eliminate: boolean; spawnX: number }