import { clamp, mix } from '../../core/MathUtils'
import { limit, route, type Pin } from './Rules'

const smooth=(t:number)=>t*t*(3-2*t)
const lerp=(a:Pin,b:Pin,t:number)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)})
type Motion='rest'|'pull'|'flight'|'catch'|'fall'|'top'
export class Ascent {
  readonly path
  step=0
  wait=5
  time=0
  slips=0
  motion:Motion='rest'
  phase=0
  done=false
  success=false
  private duration=0
  private start={x:0,y:0}
  private buffered=''

  constructor(seed:number){this.path=route(seed)}
  get last(){return this.path.length-1}
  get next(){return this.path[Math.min(this.step+1,this.last)]}
  get ready(){return this.motion==='flight'&&this.phase>=.30&&this.phase<=.78}
  get action(){return this.next.jump&&this.motion!=='flight'?'Space':this.next.hand?'KeyD':'KeyA'}
  get cue(){
    switch(this.motion){
      case 'flight':return this.ready?'Tartu nyt!':'Kurota…'
      case 'pull':return 'Nouse'
      case 'catch':return 'Piti!'
      case 'fall':return 'Ote lipesi!'
      case 'top':return 'Huipulle!'
      default:return this.next.jump?'Hyppää':this.next.hand?'D · oikea käsi':'A · vasen käsi'
    }
  }
  private switchTo(m:Motion,duration=0){this.phase=0;this.motion=m;this.duration=duration}
  private drop(){
    this.start=this.position()
    this.slips++
    this.step=Math.max(0,this.step-1)
    this.switchTo('fall',.62)
    this.buffered=''
  }
  private act(key:string){
    if(this.motion==='flight'){
      if(key===this.action&&this.ready){this.start=this.position();this.switchTo('catch',.18)}
      else if(key!=='Space'&&this.phase>.1)this.drop()
    }else if(this.motion==='rest'){
      if(key!==this.action)this.drop()
      else if(key==='Space')this.switchTo('flight',.78)
      else this.switchTo('pull',.32)
    }else if(this.motion==='pull'&&this.duration-this.phase<.13)this.buffered=key
  }
  advance(dt:number,taps:Set<string>){
    if(this.done)return
    const keys=['KeyA','KeyD','Space'].filter(k=>taps.has(k))
    if(keys.length)this.wait=0
    if(this.wait>0){this.wait=Math.max(0,this.wait-dt);return}
    if(keys.length)this.act(keys.length>1?'invalid':keys[0])
    if(this.motion!=='top')this.time=Math.min(limit,this.time+dt)
    this.phase+=dt
    if(this.motion!=='rest'&&this.phase>=this.duration){
      if(this.motion==='flight')this.drop()
      else if(this.motion==='top')this.done=this.success=true
      else {
        if(this.motion!=='fall')this.step++
        if(this.step===this.last)this.switchTo('top',.84)
        else this.switchTo('rest')
        const key=this.buffered;this.buffered='';if(key)this.act(key)
      }
    }
    if(this.time>=limit&&this.step<this.last)this.done=true
  }
  get t(){return this.duration?clamp(this.phase/this.duration,0,1):0}
  position(){
    const from=this.path[this.step], p=smooth(this.t)
    if(this.motion==='top')return {x:from.x,y:from.y+1.79*(1-(1-this.t)**2)}
    if(this.motion==='flight'){
      const u=this.phase
      return {x:mix(from.x,this.next.x,smooth(clamp(u/.5,0,1))),y:from.y+5.25*u-4.9*u*u}
    }
    if(this.motion==='fall')return lerp(this.start,from,p)
    if(this.motion==='catch')return lerp(this.start,this.next,p)
    return lerp(from,this.next,this.motion==='pull'?p:0)
  }
  pose(){
    const {x,y}=this.position(), t=this.t, p=smooth(t), arc=Math.sin(t*Math.PI)
    const from=this.path[this.step], to=this.next
    const moving=this.motion==='pull', fall=this.motion==='fall', leap=this.motion==='flight', caught=this.motion==='catch', top=this.motion==='top'
    const air=fall?Math.cos(1.57*t):leap?Math.min(1,this.phase*6):caught?1-p:0
    const hands=from.hands.map((v,i)=>lerp(v,to.hands[i],moving?smooth(Math.min(1,t*1.35)):caught?1:0))
    const feet=from.feet.map((v,i)=>lerp(v,to.feet[i],moving?smooth(Math.max(0,(t-.15)/.85)):caught?1:0))
    return {x,y:y-.035-(fall?.14*arc:0),z:.4+.22*air-(top?.99*smooth(clamp((t-.36)/.64,0,1)):0),hands,feet,air,fall,top}
  }
  result(){
    const height=this.success?this.path[this.last].y+1.79:this.path[this.step].y
    const points=this.success?Math.max(1500,3000+Math.round((limit-this.time)*25)-this.slips*100):this.step*40
    return {points,detail:`${this.success?'Huipulla':'Aika loppui'} · ${height.toFixed(1)} m · ${this.time.toFixed(2)} s · ${this.slips} lipsahdusta · ${points} p`}
  }
}
