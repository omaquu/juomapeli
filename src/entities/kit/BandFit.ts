import { MathUtils as M, Vector3 } from 'three'
import { displacement } from './squeeze/Backend'
import type { Pattern,Pin } from './Pattern'
import type { Look } from '../../core/Types'

const {abs,sign,hypot,min,max}=Math
const {smoothstep:ramp,clamp}=M
const sleeveEnds=[.15,.452,.428,.079,.095,.169,.248,0,0,0,.045,.117,.456]
const legEnds=[.689,.135,.173,.715,.178,.792,.614,.757,.757,.802,.757,.848,.804]
export const tightness=(v?:number)=>v===undefined||!Number.isFinite(v)?.5:clamp(v,0,1)
export const compressionGain=(v:number)=>v<=.5?2*v:1+.7*(v-.5)
export function controls(look?:Look){
  const mask=look?.kitMask??3
  return {
    upperCut:mask&1?(look?.outfit??0):9,
    sockCut:look?.hosiery??0,
    upperFit:mask&1?tightness(look?.upperTightness):.5,
    lowerFit:mask&2?tightness(look?.lowerTightness):.5,
    sockFit:look?.hosiery===9?0:tightness(look?.sockTightness),
  }
}
export function sockHeight(cut:number,female:boolean){
  if(cut===10)return .435
  if(cut===0||cut===9)return .226
  if(cut===3||cut===7||cut===8)return female?.504:.448
  return cut===4||cut===5?.624:.75
}

// A virtual ring of soft tissue in the bind chart. The signed profile comes
// from the constrained particle solve: negative at contact, positive beyond
// the edge. Sew skin, cloth, normals and shadow geometry from the same result.
function band(distance:number,width:number,pressure:number){
  if(!pressure || abs(distance)>=width*3.5)return 0
  return displacement(distance/width)*pressure
}
function radial(p:Vector3,cx:number,cz:number,d:number){
  if(!d)return
  const x=p.x-cx,z=p.z-cz
  const scale=clamp(d/max(.024,hypot(x,z)),-.154,.115)
  const w=cx===0?1:ramp(abs(p.x),.004,.045)
  p.x+=x*scale*w
  p.z+=z*scale*w
}
type Settings=ReturnType<typeof controls>&{trousers:number}
export function fitBands(pattern:Pattern,pins:Pin[],s:Settings){
  const {female}=pattern, cuff=sleeveEnds[s.upperCut]??0, bottom=s.trousers===12?9:s.trousers
  const leg=legEnds[bottom]??0, sock=sockHeight(s.sockCut,female)
  const waist=bottom<5?1.087:bottom===9?1.014:bottom===5?1.047:1.082
  const armDelta=new Vector3()
  for(let i=0;i<pins.length;i++){
    const pin=pins[i], base=pattern.pins[i]
    if(pin===base)continue
    const p=pin.pos, {x,y,z}=base.pos, ax=abs(x)
    if(y<.127||y>1.525)continue
    if(ax>.17&&y>(female?1.27:1.04)){
      if(!s.upperFit||!cuff)continue
      const distance=female?ax-.138:(ax-.191)*.802+(1.445-y)*.597
      const travel=band(distance-cuff+.012,.028,s.upperFit*(cuff>.3?.004:.0065))
      if(!travel)continue
      const axes=pattern.arms[x<0?1:0]
      const axis=axes[0].closestPointToPointParameter(base.pos,false)>1?axes[1]:axes[0]
      axis.closestPointToPoint(p,true,armDelta).sub(p)
      const radius=armDelta.length()
      if(radius>.012&&radius<.097)p.addScaledVector(armDelta,-travel/radius*(1-ramp(radius,.07,.097)))
      continue
    }
    if(y<.9){
      const dt=band(y-sock+.014,.021,s.sockFit*(sock<.3?.004:.0068))
      const isCuff=bottom<3||bottom===4||bottom===5||bottom===6
      const hem=isCuff?band(y-leg-.024,.024,s.lowerFit*(bottom===4||bottom===5?.005:.003)):0
      if(!dt&&!hem&&s.trousers!==12)continue
      const upper=ramp(y,.45,.75), shin=ramp(y,.1,.48)
      const cx=female?.051+.011*shin+.02*upper:.19-.056*shin-.019*upper
      const cz=female?-.044+.042*ramp(y,.385,.61):-.048+.085*ramp(y,.29,.535)
      const tape=s.trousers===12?band(y-.746,.023,.004*s.lowerFit):0
      radial(p,sign(x)*cx,cz,clamp(dt+hem+tape,-.0085,.005))
    }else if(y<1.157){
      const belt=waist+(bottom===9?.03*ramp(ax,.054,.17):0)
      const d=band(y-belt+.014,.021,s.lowerFit*.0075)
      radial(p,0,female?.007:.026,d)
    }else if(y<1.32&&s.upperFit){
      // Sleeveless tops grip the flanks below the armhole, not the free hem.
      const strap=s.upperCut===12||s.upperCut===9||s.upperCut===7||s.upperCut===8||s.upperCut===10
      const strength=strap?.005:.0025
      const flank=ramp(ax,.045,.105)*(1-ramp(z,.024,.065))
      const d=band(y-1.222,.025,s.upperFit*strength*flank)
      radial(p,0,.02,d)
    }
  }
}

// Shrink the sewing allowance as tension rises, without collapsing a hem
// into its inner return or giving elastic tape a second skin layer.
export function fittedEase(base:number,amount:number,edge:number,part:string,arm:number){
  if(part==='skin'||amount===.5)return base
  const bias=1-2*amount, sock=part==='socks'
  const band=1-ramp(edge,.01,.055)
  const extra=sock?.0019:part==='lower'?.004+.004*band:arm>.025?.013:.0065
  return max(sock?.0022:part==='upper'?.0045:.0026,base+bias*min(extra,base*.43))
}