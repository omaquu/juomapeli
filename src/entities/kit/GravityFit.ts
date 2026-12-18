import { MathUtils } from 'three'
import type { Pin, Pattern } from './Pattern'
import { dropLimit, expansion, extra, gravityLoad, settledSize } from './Bust'

const { smoothstep: ramp, lerp } = MathUtils
const { abs, sin, cos, PI } = Math

// Sample the unmodified front wall (after waist / build changes) in bind metres.
// This small set of triangles is only queried at fitting time, never per frame.
function chestWall(pattern: Pattern, pins: Pin[]) {
  const triangles: number[] = []
  const { faces } = pattern
  for (let i=0;i<faces.length;i+=3) {
    const p=pins[faces[i]].pos
    if (p.y>1.085 && p.z>.019 && Math.max(p.y,pins[faces[i+1]].pos.y,pins[faces[i+2]].pos.y)<=1.245) triangles.push(i)
  }
  return (x:number,y:number, fallback:number) => {
    let front = 0
    for(const i of triangles){
      const a=pins[faces[i]].pos,b=pins[faces[i+1]].pos,c=pins[faces[i+2]].pos
      if (x<Math.min(a.x,b.x,c.x)||x>Math.max(a.x,b.x,c.x)||y<Math.min(a.y,b.y,c.y)||y>Math.max(a.y,b.y,c.y)) continue
      const det=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
      if(Math.abs(det)<1e-10)continue
      const u=((x-a.x)*(c.y-a.y)-(y-a.y)*(c.x-a.x))/det
      const v=((y-a.y)*(b.x-a.x)-(x-a.x)*(b.y-a.y))/det
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)front=Math.max(front,a.z+u*(b.z-a.z)+v*(c.z-a.z))
    }
    return front||fallback
  }
}

// Move the free surface around a pinned fold, not along the forward axis.
// Coordinate t follows the original FBX rows, so it remains monotone even
// where the final profile doubles back. No additional mesh or per-frame solve.
export function gravityFit(pattern:Pattern,pins:Pin[],master:number,left:number,right:number){
  if(!pattern.female)return
  const strengths=[gravityLoad(master,left),gravityLoad(master,right)]
  if(!strengths[0]&&!strengths[1])return
  const wall=chestWall(pattern,pins)
  const rig=pattern.bust
  for(let i=0;i<pins.length;i++){
    const pin=pins[i], raw=pattern.pins[i], {x,y,z}=raw.pos, ax=abs(x)
    if(y<=1.245||y>=1.4||ax>=.139||z<=.05)continue
    const side=x>0?0:1,slot=pin.joints.indexOf(rig[side]),value=side?right:left
    if(slot<0||!pin.weights[slot]||!strengths[side])continue
    const settled=settledSize(value), load=extra(settled), strength=strengths[side]
    const lateral=ramp(ax,.001,.030)*(1-ramp(ax,.08,.139))*ramp(z,.05,.106)
    const blend=lateral*strength*(1-ramp(y,1.353,1.4))
    if(!blend)continue
    const t=(y-1.245)/.058
    const p=pin.pos, baseX=p.x
    const spread=((ax-.061)/.055)**2
    const weight=1-.13*spread
    const reach=(.187+.008*master+.007*load)*(1-.21*spread)
    const drop=(.103+.008*master+.006*load)*weight
    const bottom=1.245-drop, radius=.045*weight
    const low=wall(baseX,bottom,.103)
    const tip=Math.max(reach,low+.058)
    const turn=.49
    let h:number,depth:number
    if(t<turn){
      // Roll forward first. Reversing height right at the fixed course
      // folds the first strip of triangles back through the ribs.
      const s=t/turn
      h=1.245+.026*s-(drop+.023)*s**1.79
      const roll=ramp(s,0,.33)*(1-ramp(s,.33,.8))
      depth=lerp(z,wall(baseX,h,z)+.0016,ramp(s,0,.45))+.028*roll
    }else if(t<1){
      const a=(t-turn)/(1-turn)*PI/2
      h=bottom+radius*(1-cos(a))+.003*(1-ramp(a,0,.23))
      const rear=wall(baseX,h,low)+.0016
      depth=lerp(rear,tip,sin(a)*ramp(a,0,.25))
    }else{
      const u=Math.min(1,(y-1.303)/.097)
      h=lerp(bottom+radius,1.4,u)
      depth=lerp(tip,.091,u*u*(2.45-1.45*u))
    }
    depth-=.013*ramp(t,.34,.47)*(1-ramp(t,.49,.665))
    // Transfer the returning section to the upper spine; free rows keep
    // their authored inertia. Never modify the shared neutral skin weights.
    const held=blend*(1-ramp(t,turn, .88))
    if(held>0){
      const weights=pin.weights.slice(), released=held*weights[slot]
      weights[slot]-=released
      // Do not alternate between spine and shoulder when source weights
      // tie. A discontinuous parent moves entire rows apart in stride.
      let parent=pin.joints.indexOf(pattern.spine)
      if(parent<0){
        parent=slot===0?1:0
        for(let k=0;k<4;k++)if(k!==slot&&weights[k]>weights[parent])parent=k
      }
      weights[parent]+=released
      pin.weights=weights
    }
    pin.course=y
    pin.fold=held
    p.y=lerp(p.y,h,blend)
    p.z=lerp(p.z,depth,blend)
    // All contact and weighting calculations above use the 160 equilibrium.
    // Broaden the shoulders of the profile without moving the supported rim.
    const rounded=strength/ramp(dropLimit,1,2), fill=expansion(value)
    const free=ramp(y,1.278,1.304)*(1-ramp(y,1.355,1.399))
    const outer=ramp(ax,.036,.088)*(1-ramp(ax,.093,.139))
    const panel=ramp(z,.055,.118)*free
    const dome=ramp(y,1.301,1.337)*(1-ramp(y,1.343,1.397))
    // Let the lower arc fan out earlier than the upper courses, then taper
    // toward the armhole. Keep the sleeve and side tape on the flank.
    const lowerArc=ramp(y,1.262,1.28)*(1-ramp(y,1.28,1.31))
    const fan=outer*ramp(z,.055,.118), crown=free*(1-.42*ramp(y,1.312,1.36))
    p.x+=Math.sign(x)*fan*rounded*(crown*.007 + lowerArc*.009)
    const spreadLoad=strength*(2-strength)
    // Round the transverse section in its settled coordinates, before the
    // independent post-limit expansion. Fade out at the fixed return.
    const bend=ramp(y,1.255,1.275)*(1-ramp(y,1.278,1.313))
    const r=(abs(p.x)-(.061+.005*rounded))/.04
    const lift=.029+.014*(1-rounded)
    p.y+=lift*spreadLoad*bend*lateral*r*r/(1+2.85*r*r)
    p.x-=Math.sign(x)*.0065*rounded*bend*ramp(ax,.012,.033)*(1-ramp(ax,.03,.063))
    // Only the free side widens past the stop. Do not feed this allowance
    // back into height or depth, or the supported point starts travelling.
    const sideEase=ramp(ax,.048,.098)*(1-ramp(ax,.098,.139))*ramp(z,.05,.098)
    p.x+=Math.sign(x)*(.007*spreadLoad*sideEase*(crown+lowerArc)+.0155*fill*fan*crown)
    p.y+=lateral*free*(.005*rounded+.017*fill*ramp(y,1.29,1.327))*(1-ramp(y,1.34,1.395))
    const arc=Math.exp(-(((y-1.304)/.017)**2))
    p.z+=rounded*(lateral*(.017*dome+.006*arc)+.008*outer*panel)
    // The top binding can follow the stable material row rather than slipping
    // down the front when the player increases the upper volume.
    pin.flare=fill*lateral
  }
  fairReturn(pattern,pins,strengths)
}

// The source wraps around the flank: at the same X and Y there can be
// three different depths. Fair the *welded* one-ring, never a projected
// grid. Keep the centre line and the fixed rib courses out of the solve.
function fairReturn(pattern:Pattern,pins:Pin[],strengths:number[]) {
  const {faces}=pattern
  const rings=new Map<number,number[]>()
  for(let i=0;i<faces.length;i+=3){
    for(let k=0;k<3;k++){
      const a=faces[i+k], b=faces[i+(k+1)%3]
      const {x,y}=pattern.pins[a].pos
      if(y<=1.245 || y>=1.347 || abs(x)<.001 || abs(x)>.14 || pattern.pins[a].pos.z<.05 || Math.sign(x)*pattern.pins[b].pos.x<-.001)continue
      const ring=rings.get(a)
      if(ring)ring.push(b)
      else rings.set(a,[b])
    }
  }
  const patch=[]
  for(const [a,neighbours] of rings){
    const {x,y,z}=pattern.pins[a].pos, ax=abs(x)
    const gain=ramp(strengths[x>0?0:1],0,.31)
    const rate=(.15+.53*ramp(ax,.075,.097)+.20*(1-ramp(ax,.021,.041)))*(.36+.64*ramp(y,1.248,1.257))
    const k=rate*gain*ramp(ax,.001,.014)*(1-ramp(y,1.31,1.347))*ramp(z,.05,.077)
    const p=pins[a].pos
    patch.push({p,next:p.clone(),k,neighbours})
  }
  for(let step=0;step<18;step++){
    for(const {p,next,k,neighbours} of patch){
      next.setScalar(0)
      for(const b of neighbours)next.add(pins[b].pos)
      next.multiplyScalar(1/neighbours.length).lerp(p,1-k)
    }
    for(const {p,next} of patch)p.copy(next)
  }
}
