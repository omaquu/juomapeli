import { MathUtils as M, type Vector3 } from 'three'
import type { Pin, Pattern } from './Pattern'
const {abs, max, min, sin, cos, hypot} = Math
const {smoothstep:ramp, lerp}=M

// A support plane for each heading, sampled on the two halves separately.
// This is the outer textile, not a second copy of the anatomical return.
// Build only at sewing time. The same hem still drives the spring worker.
const N=15, rows=49, lo=1.02, step=.009
const headings=Array.from({length:N},(_,i)=>{
  const a=i*Math.PI/(2*(N-1));return {x:sin(a),z:cos(a)}
})
export function tautPanel(pattern:Pattern,cut:number){
  const loose=cut===1||cut===6
  const mesh=cut===4, swim=cut===9, fitted=cut===10||cut===8||swim
  const allowance=loose?.032:swim?.013:cut===8?.016:fitted?.014:mesh?.02:.021
  const data=new Float32Array(2*N*rows)
  const stride=rows*N
  for(const pin of pattern.pins){
    const {x,y,z}=pin.pos, rest=pin.chart??pin.pos
    if(y<lo-.02||y>1.443||z<.002||abs(rest.x)>.14||abs(x)>.18)continue
    const r=M.clamp(Math.round((y-lo)/step),0,rows-1)
    const base=(x<0?stride:0)+r*N
    for(let i=0;i<N;i++){
      const d=headings[i]
      data[base+i]=max(data[base+i],abs(x)*d.x+z*d.z)
    }
  }
  for(const sign of [0,stride])for(let i=0;i<N;i++){
    const start=sign+i
    const slope=lerp(swim?1.24:fitted?.67:loose?.46:.39,swim?.54:.28,headings[i].x)
    for(let j=start+(rows-2)*N;j>=start;j-=N)data[j]=max(data[j],data[j+N]-step*slope)
    for(let j=start+N;j<start+stride;j+=N)data[j]=max(data[j],data[j-N]-step*1.25)
    let last=data[start]
    for(let j=start+N;j<start+stride-N;j+=N){
      const v=data[j];data[j]=.5*v+.25*(last+data[j+N]);last=v
    }
  }
  // Only the swim band follows the lower turn of the shaped front. Its
  // side and back anchors stay put, as do the shoulder attachments.
  const drop=(base:number)=>ramp(data[base+Math.round((1.265-lo)/step)*N],.155,.217)
  const rightDrop=drop(stride),leftDrop=drop(0)
  return (v:Vector3,pin:Pin,e:number)=>{
    const p=pin.pos,q=pin.chart??p
    if(q.y<1.005||q.y>=1.43||q.z<-.023||abs(q.x)>.152)return
    const cover=ramp(q.z,.004,.046)*(1-ramp(q.y,1.347,1.433))*(1-ramp(abs(q.x),.134,.152))*ramp(q.y,fitted?1.094:1.005,fitted?1.17:1.102)
    if(!cover)return
    // Distribute rows in the material's chart, not by the shaped Y that
    // can reverse several times at the fold. Hold the centre of the bib flat.
    const side=ramp(q.x,-.045,.045)
    const load=swim?max(rightDrop,leftDrop):0
    const stretch=.086*load*(1-ramp(q.y,1.218,1.365))*(1-ramp(abs(q.x),.085,.15))
    const py=lerp(p.y,q.y,1-ramp(q.y,1.333,1.408))-stretch
    const u=M.clamp((py-lo)/step,0,rows-1.001),idx=Math.floor(u)*N
    const sx=abs(q.x),sz=max(.001,q.z)
    const front=1-ramp(sx,.055,.119)
    // A continuous azimuth along the return prevents a transverse crease
    // where the material chart meets the original side panels.
    const dx=lerp(sx,sx*.96,front),dz=lerp(lerp(sz,.106,ramp(sz,.04,.088)),.205,front)
    const inv=1/hypot(dx,dz),nx=dx*inv,nz=dz*inv
    const gap=allowance+.005*ramp(py,1.12,1.235)*(1-ramp(py,1.31,1.385))
    let reach=1
    for(let i=0;i<N;i++){
      const d=headings[i],j=idx+i,f=u%1
      const a=lerp(data[stride+j],data[stride+j+N],f),b=lerp(data[j],data[j+N],f)
      const support=lerp(a,b,side)+gap
      reach=min(reach,support/max(.001,nx*d.x+nz*d.z))
    }
    const ripple=(loose?.003:.00085)*(1-ramp(e,.015,.075))*sin(95*q.x+18*q.z)
    const lateral=ramp(sx,.046,.09)*(1-ramp(q.z,.052,.098))
    const flank=lerp(nx*reach,max(abs(v.x),nx*reach),lateral)
    v.x=lerp(v.x,Math.sign(q.x)*flank,cover)
    v.y=lerp(v.y,py+ripple,cover)
    v.z=lerp(v.z,nz*reach,cover)
    if(swim){
      const arc=ramp(q.y,1.227,1.281)*(1-ramp(q.y,1.337,1.389))
      v.z-=cover*arc*.015*min(leftDrop,rightDrop)*(1-ramp(sx,0,.048))
      // Turn the elastic under the lower arc so the rear sightline closes
      // even when one side has more material than the other.
      const turn=load*cover*(1-ramp(sx,.072,.118))*(1-ramp(q.y,1.218,1.233))
      v.z-=turn*max(0,v.z-p.z-.012)*.83
    }
  }
}

// The panel has been redistributed vertically, so its original vertex joint
// weights no longer track the support underneath. Spread load to the hem.
export function panelJoints(pattern:Pattern,pin:Pin,v:Vector3){
  const {x,y,z}=v
  if(z<.061||y<1.089||y>1.396)return pin
  const blend=ramp(z,.061,.16)*ramp(y,1.089,1.175)*(1-ramp(y,1.325,1.396))
  if(blend<.002)return pin
  const side=ramp(x,-.048,.048)
  const carry=.92*ramp(y,1.096,1.235)*(1-ramp(y,1.311,1.395))
  const weights=new Map<number,number>()
  pin.joints.forEach((j,i)=>{if(pin.weights[i])weights.set(j,(weights.get(j)??0)+(1-blend)*pin.weights[i])})
  for(const [bone,weight] of [[pattern.bust[0],side*carry],[pattern.bust[1],(1-side)*carry],[pattern.spine,1-carry]]){
    weights.set(bone,(weights.get(bone)??0)+blend*weight)
  }
  const top=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4)
  const total=top.reduce((s,v)=>s+v[1],0)
  while(top.length<4)top.push([0,0])
  return {joints:top.map(v=>v[0]), weights:top.map(v=>v[1]/total)}
}