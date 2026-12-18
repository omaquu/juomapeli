import { MathUtils as M, type Vector3 } from 'three'
import { section } from './CropFit'
import { tautPanel } from './TautPanel'
import type { Pattern, Pin } from './Pattern'

const { abs, max, min, hypot, sin } = Math
const { smoothstep:ramp, lerp } = M
const bell=(v:number,r:number)=>Math.exp(-((v/r)**2))
// Ordered like Designs. Each pattern has its own support and ease, independent
// of the dye, current pose, or whether the other half of the set is equipped.
const support=[.54,.12,.17,.4,.43,.28,.07,.63,.79,.64,.86,1,.69]
const legSupport=[.45,.12,.24,.55,.88,.62,.09,.43,.53,.73,.64,.54,.73]
export const pressure=(cut:number)=>support[cut]??0
export const legPressure=(cut:number)=>legSupport[cut]??0

// A narrow elastic waistband and the outer thigh support the garment. Never
// move the inseam across the centre line or alter the knee/ankle pivots.
export function compressLower(original:Pattern,pins:Pin[],cut:number,strength=1){
  const tension=legPressure(cut)
  const band=cut===9||cut===12?1.014:cut===5?1.047:1.082
  for(let i=0;i<pins.length;i++){
    const pin=pins[i], raw=original.pins[i]
    if(pin===raw)continue
    const p=pin.pos, x=abs(p.x), y=p.y
    if(y<.17||y>band+.03||x>.31)continue
    const waist=bell(y-band+.014,.021)
    const seat=bell(y-.923,.088)
    const outer=ramp(x,.086,.165)
    const thigh=ramp(y,.51,.73)*(1-ramp(y,.76,.9))
    const calf=cut===1||cut===2||cut===4?bell(y-.36,.082):0
    const delta=max(0,x-abs(raw.pos.x))
    const amount=tension*(.0028+.0035*ramp(delta,.005,.056))
    const load=(amount*(.68*seat+thigh+.42*calf)+.004*waist)*strength
    p.x-=Math.sign(p.x)*outer*load
    p.z-=Math.sign(p.z)*ramp(abs(p.z),.012,.085)*load*.65
  }
}

// Follow the hip, seat and calf in sections. An expanded section consumes
// cloth at the outer seam and back rise. The waistband is the stationary end.
export function trouserFit(pattern:Pattern,cut:number){
  const {pins,female}=pattern
  const stretch=legPressure(cut)
  const end=[.689,.135,.173,.715,.178,.792,.614,.757,.757,.802,.757,.848][cut]
  const long=end<.4, short=cut===9||cut===5
  let width=0,back=0,leg=0,calf=0
  for(const {pos:p} of pins){
    const x=abs(p.x)
    if(x>.29)continue
    if(p.y>.85&&p.y<.995){width=max(width,x);back=max(back,-p.z)}
    else if(p.y>.65&&p.y<.78)leg=max(leg,x)
    else if(p.y>.3&&p.y<.42)calf=max(calf,x)
  }
  const hip=ramp(width,female?.162:.15,female?.239:.2)
  const rear=ramp(back,female?.075:.045,female?.15:.12)
  const thigh=ramp(leg,female?.146:.17,female?.218:.225)
  const shin=ramp(calf,female?.103:.2,female?.143:.237)
  const tension=short?.65:1.08-.32*stretch
  const rise=tension*(.015*hip+.016*thigh+.008*rear+(long?.011*shin:0))
  function shift(p:Vector3){
    if(female && cut===9)return 0 // the briefs follow the pelvis, not thigh rise
    const outer=ramp(abs(p.x),.018,.14),seat=ramp(-p.z,.006,.09)
    const allowed=short?.019:long?.048:.038
    return min(allowed,rise*(.58+.42*outer)+seat*.008*rear)* (1-ramp(p.y,end+.065,end+.145))
  }
  function drape(v:Vector3,p:Vector3,edge:number){
    if (p.y>1.085 || p.y<end-.065)return
    const out=ramp(abs(p.x),.06,.153)
    const near=1-ramp(edge,0,.082)
    if(female && cut===9){
      // Elastic openings sit close to the moving leg; trouser ease here
      // leaves a sightline under the binding when the hip flexes.
      const centre=bell(p.x,.047)*bell(p.y-.937,.08)
      v.z-=centre*(.014*ramp(p.z,.018,.063)-.018*ramp(-p.z,.025,.071))
      const opening=1-ramp(edge,.006,.036)
      v.lerp(p,opening*max(.58,1-.0019/max(.0019,v.distanceTo(p))))
      const saddle=(1-ramp(abs(p.x),.008,.043))*(1-ramp(p.y,.912,.944))
      // Tuck just the short return under the continuous pelvic course.
      const front=ramp(p.z,.001,.038)
      v.y-=.017*saddle*(1-ramp(abs(p.x),0,.024))*ramp(p.y,.887,.905)
      v.z+=.009*saddle*front
      // Keep the outside course clear of the thigh during hip flexion.
      v.z+=.0025*bell(abs(p.x)-.052,.024)*bell(p.y-.91,.03)*front
      return
    }
    const ease=(1-stretch)*out
    const folds=sin(p.y*110+p.z*25+abs(p.x)*16)*.0028*ease*near
    const extra=(.004+rise*.12)*near*ease+folds
    v.x+=Math.sign(p.x)*extra
    v.z+=Math.sign(p.z)*extra*.63
    v.y+=.003*ease*near*sin(p.z*54+abs(p.x)*19)
  }
  return {shift,drape}
}

// Trace the two yoke-to-waist runs over the fitted shape. The surplus arc is
// spent at the hem, never by extending a shirt or moving a tucked waistband.
export function jerseyFit(pattern:Pattern,cut:number,tucked:boolean){
  const {female}=pattern, tension=pressure(cut)
  const left=section(pattern,.057), right=section(pattern,-.057)
  const swim=cut===9, tennis=cut===10
  function arc(at:(y:number)=>number){
    let length=0,prev=at(1.41)
    for(let i=1;i<=70;i++){
      const z=at(1.41-i*.004)
      length+=hypot(.004,z-prev);prev=z
    }
    return M.clamp((length-(female?.316:.287))*(1-.38*tension),0,.068)
  }
  const a=arc(right.outside),b=arc(left.outside)
  const reach=(p:Vector3)=>lerp(a,b,ramp(p.x,-.07,.07))
  // For a separate shirt, shoulder tension takes up length at both ends,
  // unlike the sewn bodies of the dresses. The front takes most of the load.
  const freeTop=female&&!swim&&!tucked
  const panel=(freeTop && cut<=6 || female && (tennis || cut===8 || swim)) ? tautPanel(pattern,cut) : undefined
  const lift=[.107,.088,.096,.088,.114,.11,.086,.084,.064,0,.082][cut] ?? .09
  const take=(side:typeof left)=>ramp(side.outside(1.295),.176,.224)
  // Once forward reach saturates, lateral spread still takes up material.
  let rightWidth=0,leftWidth=0
  if(freeTop)for(const {pos:p} of pattern.pins){
    if(p.z<=.115||p.y<1.17||p.y>1.376||abs(p.x)>.17)continue
    if(p.x<0)rightWidth=max(rightWidth,-p.x)
    else leftWidth=max(leftWidth,p.x)
  }
  const rLoad=take(right)*(.72+.28*ramp(rightWidth,.12,.143))
  const lLoad=take(left)*(.72+.28*ramp(leftWidth,.12,.143))
  const load=(x:number)=>lerp(rLoad,lLoad,ramp(x,-.1,.1))
  function shift(p:Vector3){
    if(female && swim)return 0
    if(p.y>1.246||tucked&&!swim)return 0
    const front=ramp(p.z,female?-.024:0,.085)*(1-ramp(abs(p.x),.12,.205))
    if(!freeTop)return reach(p)*front*(swim?.55:1)*(1-ramp(p.y,1.203,1.245))
    const pull=load(p.x)*.78+.22*ramp(reach(p),0,.05)
    const forward=ramp(p.z,-.072,.081)*(1-.18*ramp(abs(p.x),.08,.16))
    const shared=(lLoad+rLoad)*.5
    return lift*lerp(.21*shared,pull,forward)*(1-ramp(p.y,1.18,1.242))
  }
  function drape(v:Vector3,pin:Pin,edge:number){
    const p=pin.pos, x=abs(p.x),y=p.y
    if(panel && p.z<.025 && x<.19 && y<1.17){
      // Do not flare the back piping out over the skirt.
      const tip=(1-ramp(p.z,0,.025))*(1-ramp(edge,0,.045))
      v.lerp(p,.38*tip)
    }
    if(p.z<.004||x>.19||y<.88||y>1.445)return
    const row=pin.course??y
    const mix=ramp(p.x,-.07,.07)
    const weight=ramp(p.z,.009,.093)*(1-ramp(x,.081,.155))*ramp(row,1.08,1.203)*(1-ramp(row,1.361,1.432))
    if(weight>0){
      // A stretched panel bridges the lower return, instead of sewing it into
      // the inward fold. Keep the vertical coordinate on its own support.
      const bridge=(1-ramp(x,.062,.1))*ramp(p.z,.048,.077)*(1-ramp(row,1.35,1.4))*ramp(row,1.145,1.24)
      const py=v.y
      const outer=lerp(right.outside(py),left.outside(py),mix)
      const clearance=tennis?.006:swim?.007:.011+.012*(1-tension)
      const support=max(p.z+clearance,outer+clearance-.011)
      v.z=lerp(v.z,max(support,v.z),max(bridge,weight*(1-ramp(x,.058,.103))))
      v.x+=Math.sign(p.x)*weight*ramp(x,.05,.106)*.011
      // The outside return rolls away from the back during a high arm swing.
      // Ease it along the local normal, not straight towards the camera.
      if(female && (cut===7 || cut===8)){
        const give=ramp(p.z,.064,.109)*bell(x-.114,.037)*bell(y-1.208,.05)*.63
        v.addScaledVector(pin.normal,.008*give)
        const corner=bell(x-.106,.027)*bell(y-1.199,.027)*ramp(p.z,.055,.103)*(1-ramp(p.z,.139,.174))
        v.x+=Math.sign(p.x)*(.006*give+corner*.004)
        v.y-=corner*.003
      }
    }
    if(tucked||swim)return
    const edgeWeight=1-ramp(edge,0,.075)
    const free=edgeWeight*ramp(p.z,.004,.094)*(1-ramp(y,1.157,1.225))
    v.z+=free*(panel?.001:.003+reach(p)*.18)
    v.y+=free*.0025*sin(p.x*104+p.z*18)
  }
  return {shift,drape,panel}
}