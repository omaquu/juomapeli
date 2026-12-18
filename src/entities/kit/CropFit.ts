import { MathUtils, type Vector3 } from 'three'
import type { Pattern, Pin } from './Pattern'

const { smoothstep: ramp, lerp } = MathUtils
const { abs, min, max, hypot } = Math
const start=1.41
// Fabric available below the shoulder yoke, in metres along the front, not Y.
export const draftLength=.218
const bell=(x:number,r:number)=>Math.exp(-((x/r)**2))

// Each cut exerts its own pressure. The size sliders and underlying
// cached pattern stay unchanged. Preserve the supported bottom and armholes.
export function compressTee(original:Pattern,pins:Pin[],support=1) {
  for(let i=0;i<pins.length;i++){
    const pin=pins[i], raw=original.pins[i], {x,y,z}=raw.pos, ax=abs(x)
    if(y<1.265||y>=1.4||ax>=.142||z<=.05||pin===raw)continue
    const p=pin.pos, band=ramp(y,1.27,1.304)*(1-ramp(y,1.34,1.4))
    const pressure=support*band*ramp(z,.055,.126)*(1-ramp(ax,.108,.142))*ramp(ax,.003,.049)
    const load=ramp(p.z-z,-.01,.047)
    p.x-=Math.sign(x)*pressure*(.003+.009*load)
    p.z-=pressure*(.004+.007*load)
    p.y+=pressure*(.003+.008*load)
  }
}

// Intersect the actual compressed triangles along a vertical section. Wrapping
// is done just once at fitting time. A taut front bridges inward-facing folds.
export function section(pattern:Pattern,x:number){
  const {pins,faces}=pattern, hits:{y:number;z:number}[]=[]
  for(let i=0;i<faces.length;i+=3){
    const a=pins[faces[i]].pos
    if(a.z<.009||a.y<1.08||a.y>1.47)continue
    for(let k=0;k<3;k++){
      const p=pins[faces[i+k]].pos,q=pins[faces[i+(k+1)%3]].pos
      if(p.x>x||x>=q.x)continue
      const t=(x-p.x)/(q.x-p.x),y=lerp(p.y,q.y,t),z=lerp(p.z,q.z,t)
      if(y>1.09&&y<1.45&&z>.025)hits.push({y,z})
    }
  }
  hits.sort((a,b)=>b.y-a.y)
  const hull:typeof hits=[]
  for(const p of hits){
    if(hull.length && p.y===hull.at(-1)!.y)continue
    while(hull.length>=2){
      const a=hull.at(-2)!,b=hull.at(-1)!
      if((b.z-a.z)*(b.y-p.y)>(p.z-b.z)*(a.y-b.y))break
      hull.pop()
    }
    hull.push(p)
  }
  const at=(y:number)=>{
    for(let j=1;j<hull.length;j++){
      const a=hull[j-1],b=hull[j]
      if(y>=b.y)return lerp(a.z,b.z,max(0,(a.y-y)/(a.y-b.y)))
    }
    return hull.at(-1)?.z??.1
  }
  // Walk the outside of the fabric, including the turnover onto the lower arc.
  const load=ramp(at(1.3),.155,.197)
  const outside=(y:number)=>at(y)+.009+(.001+.012*load)*(1-ramp(y,1.30,1.41))
  let length=0
  for(let i=0;i<70;i++){
    const y=start-i*.004,ds=hypot(.004,outside(y)-outside(y-.004))
    if(length+ds>=draftLength)return {hem:y-.004*(draftLength-length)/ds,outside}
    length+=ds
  }
  return {hem:start-draftLength,outside}
}

export function cropFit(pattern:Pattern){
  const left=section(pattern,.057),right=section(pattern,-.057)
  function span(x:number,z:number){
    return max(ramp(z,-.014,.197),ramp(z,.026,.072)*(1-ramp(abs(x),.064,.155)))
  }
  const mix=(x:number)=>ramp(x,-.066,.066)
  // The free back hem shares a fraction of the front panel tension.
  const rear = 1.167 + .012*ramp((right.hem+left.hem)*.5,1.236,1.262)
  function height(x:number,z:number){
    const hem=lerp(right.hem,left.hem,mix(x))
    const edge=hem+.002*bell(x,.032)-.011*ramp(abs(x),.06,.146)
    return lerp(rear,edge,span(x,z))
  }
  function distance(pin:Pin){
    const {x,y,z}=pin.pos
    const hem=height(x,z)
    // Clip the rear-facing portion before it turns back into the front panel.
    // Use neutral material coordinates, not the folded surface's changing depth.
    const side=ramp(abs(x),.066,.093)*ramp(z,.025,.105)
    return min(y-hem,(pin.course??y)-lerp(1.165,1.279,side))
  }
  function drape(v:Vector3,p:Vector3,e:number){
    const {x,y,z}=p
    if(y>=1.435||y<1.15||z<.005||abs(x)>.157)return
    const w=span(x,z)*(1-ramp(y,1.334,1.404))
    const rim=1-ramp(e,0,.032)
    const bridge=lerp(right.outside(y),left.outside(y),mix(x))
    const taut=(1-ramp(abs(x),.066,.114))*ramp(z,.018,.055)*(1-ramp(y,1.412,1.435))
    const target=max(z+.006,bridge-.001*bell(x,.023))
    v.z=lerp(v.z,target,taut)+rim*w*(.001+.001*Math.cos(x*147))
    v.x=lerp(v.x,x,taut)
    const side=ramp(abs(x),.063,.092)*(1-ramp(y,1.31,1.36))
    const arc=ramp(v.z,-.016,.225)
    const smoothEdge=lerp(rear,lerp(right.hem,left.hem,mix(x))+.002*bell(x,.032),arc)
    // Keep side piping proud of the compressed surface through the arm swing.
    const tension=side*ramp(z,.015,.075)*(1-ramp(z,.157,.205))*(1-ramp(e,.015,.058))
    // Smooth the transition between the flank and the front panel instead of
    // carrying the inward turn of an armhole triangle into the piping.
    const lateral=abs(v.x)+tension*.006
    const rounded=.124+.014*ramp(v.z,.058,.143)
    const seam=side*ramp(v.z,.044,.081)*(1-ramp(v.z,.128,.18))*(1-ramp(e,.012,.05))
    v.x=Math.sign(x)*lerp(lateral,lerp(rounded,max(lateral,rounded),.3),seam)
    v.y=lerp(v.y,y,max(taut,rim*w))
    v.y=lerp(v.y,smoothEdge+e,(1-ramp(e,.012,.06))*side)
  }
  // A tensioned centre panel is carried by both sides, not by the unweighted
  // sternum. Interpolate through the centre to prevent a notch on each step.
  const anchor=pattern.spine
  function bridgeWeights(pin:Pin){
    const {x,y,z}=pin.pos
    if(abs(x)>.061||y>=1.36||z<.074||y<1.17)return pin
    const w=(1-ramp(abs(x),.032,.061))*(1-ramp(y,1.30,1.36))*ramp(z,.074,.115)
    if(w===0)return pin
    const mixSide=ramp(x,-.045,.045), carry=.76
    const map=new Map<number,number>()
    pin.joints.forEach((j,i)=>map.set(j,(map.get(j)??0)+(1-w)*pin.weights[i]))
    for(const [j,amount] of [[pattern.bust[0],carry*mixSide],[pattern.bust[1],carry*(1-mixSide)],[anchor,1-carry]])
      map.set(j,(map.get(j)??0)+amount*w)
    const top=[...map].sort((a,b)=>b[1]-a[1]).slice(0,4)
    while(top.length<4)top.push([0,0])
    const sum=top.reduce((s,p)=>s+p[1],0)
    return {joints:top.map(v=>v[0]),weights:top.map(v=>v[1]/sum)}
  }
  return {distance,drape,bridgeWeights}
}