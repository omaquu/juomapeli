import type {Box,Course} from '../core/Types'
import {seeded,clamp} from '../core/MathUtils'
import {layout,catalog,recipe,routePath,type Plan} from '../maps/Blueprint'
import type {Field,Prop} from '../maps/Fields'
import {center} from './CheckpointSystem'

// Y is measured from the sand. The visible models share these extents with Rapier.
const sizes:Record<Prop,[number,number,number]>={
 rock:[1.22,.96,1.05],tires:[1.18,.74,1.18],log:[2,.52,.52],
 bale:[1.35,.86,.92],barrel:[.72,.97,.72],fence:[2.12,.91,.32],
}
const dm=(n:number)=>Math.round(n*10)/10
const straight=(n:number)=>n===6

// Keep the editor data untouched. The resolved field tells preview and race where
// an unsafe marker actually ended up. Zero and automatic retries are course-only.
function place(c:Course,plan:Plan,items:ReturnType<typeof layout>['items']){
 const {view,season,weather}=plan
 const field:Field=c.field={use:'track',view,season,weather}
 if(plan.use && plan.use!=='track')return
 const hazards=items.filter(i=>!straight(i.kind))
 if(plan.checks){
  const checks=new Set<number>()
  for(const distance of plan.checks){
   let d=dm(clamp(distance,.5,c.finish-.5))
   // Don't put a recovering runner inside a tunnel, on a moving platform,
   // or within the two metres needed to accelerate into a crossing.
   const hazard=hazards.find(i=>d>=i.start-(i.kind===5?2:.5)&&d<=i.end+.5)
   if(hazard)d=d<hazard.end?hazard.start-2:hazard.end+.6
   checks.add(d)
  }
  field.checks=[...checks].sort((a,b)=>a-b)
  c.checks=[...new Set([...c.checks,...checks])].sort((a,b)=>a-b)
 }
 if(!plan.dots)return
 field.dots=[]
 const placed:Box[]=[]
 for(const dot of plan.dots){
  const [w,h,depth]=sizes[dot.kind], r=depth/2
  // Search nearest tenth-metre along the track, preferring the approach.
  // Reserve a flat landing before/after mandatory actions. No teleportation
  // to the other end of the course if an overpainted region is already full.
  for(let i=0;i<=320;i++){
   const d=dm(-dot.z+(i%2?-1:1)*Math.ceil(i/2)/10)
   if(d<3+r||d>c.finish-1.6-r)continue
   // Props may stand in the level part of the pit, never astride a ramp.
   const clay=hazards.find(p=>p.kind===0&&d>=p.start+1.4+r&&d<=p.end-1.4-r)
   if(hazards.some(p=>p!==clay&&d>p.start-r-(p.kind===5?5:1.55)&&d<p.end+r+(p.kind===5?2:1)))continue
   const bend=Math.max(Math.abs(center(c,d-r)-center(c,d)),Math.abs(center(c,d+r)-center(c,d)))
   const bound=Math.floor(((clay?3.46:3.86)-w/2-bend)*10)/10
   const lateral=dm(clamp(dot.x,-bound,bound)), x=center(c,d)+lateral
   if(c.checks.some(q=>Math.abs(d-q)<r+.66&&Math.abs(center(c,q)-x)<w/2+.63))continue
   if(items.some(p=>Math.abs(d-p.start+1)<r+.25&&Math.abs(c.path[p.start-1]-3.4-x)<w/2+.2))continue
   // A ragdoll may fall sideways into a gap too narrow for the standing
   // collider (0.52 m). Leave room for both the body and its contact skin.
   if(placed.some(p=>Math.abs(p.z+d)<r+p.d/2+.72&&Math.abs(p.x-x)<w/2+p.w/2+.72))continue
   // A nearby cluster must leave a shared passing lane, not just individual gaps.
   const cluster=placed.filter(p=>Math.abs(p.z+d)<4.8)
   if(![-2.8,-2,-1,0,1,2,2.8].some(u=>Math.abs(lateral-u)>w/2+.6&&cluster.every(p=>Math.abs(p.x-center(c,-p.z)-u)>p.w/2+.6)))continue
   placed.push({kind:'prop',prop:dot.kind,x,y:h/2-(clay?pitDepth:0),z:-d,w,h,d:depth})
   field.dots.push({kind:dot.kind,x:lateral,z:-d})
   break
  }
 }
 c.boxes.push(...placed)
}

const pitDepth=.18
export function track(seed:number,plan:Plan=recipe(seed)):Course{
 const r=seeded(plan.seed),{items,finish}=layout(plan)
 const path=routePath({items,finish}),boxes:Box[]=[],checks=[0],waters:[number,number][]=[],signs:{d:number;label:string}[]=[]
 const floor=(a:number,b:number,start=0,end=start,kind?:Box['kind'],h=.42)=>{
  const rx=Math.atan2(end-start,b-a)
  const first=path[Math.max(0,Math.floor(a))],last=path[Math.ceil(b)]
  boxes.push({x:(first+last)/2,y:(start+end-h*Math.cos(rx))/2,z:-(a+b)/2-h*Math.sin(rx)/2,w:8.6+Math.abs(last-first),h,d:Math.hypot(b-a,end-start),rx,kind})
 }
 let prev=-6
 for(const [i,p] of items.entries()){
  const a=p.start,b=p.end
  floor(prev,a);checks.push(a-2);signs.push({d:a-1,label:String(i+1).padStart(2,'0')+'  '+catalog[p.kind].label})
  switch(p.kind){
   case 0:
    floor(a,a+1.4,0,-pitDepth,'mud');floor(a+1.4,b-1.4,-pitDepth,-pitDepth,'mud');floor(b-1.4,b,-pitDepth,0,'mud');break
   case 1:floor(a,a+5,0,1.1,'ice');floor(a+5,b,1.1,0,'ice');break
   case 2:for(let j=0;j<5;j++)floor(a+j*.68,a+(j+1)*.68,.22*(j+1),undefined,'step',1.45)
    floor(a+3.4,a+5,1.1,1.1,undefined,1.5);floor(a+5,b,1.1,0,undefined,.55);break
   case 3:floor(a,a+3,1.4,1.4,'climb',1.82);floor(a+3,b,1.4,0,undefined,.55);break
   case 7:
    floor(a,a+3,3,3,'climb',3.42)
    boxes[boxes.length-1].mountain=true
    floor(a+3,b,3,0,undefined,.55);break
   case 4:floor(a,b);boxes.push({x:path[a],y:1.15,z:-a-2,w:8.7,h:.24,d:4,kind:'crawl'});break
   case 5:waters.push([a,b]);for(const n of [a+3,a+8])boxes.push({x:path[n]+(r()-.5)*.8,y:-.04,z:-n,w:5.1,h:.28,d:3.4,phase:r()*6.28,kind:'raft'});break
   case 8:case 9:case 10:
    floor(a,b)
    boxes[boxes.length-1].terrain=p.kind===8?'left':p.kind===9?'right':'holes'
    break
   default:floor(a,b)
  }
  prev=b
 }
 floor(prev,finish+9)
 const course:Course={path,boxes,water:waters[0]??[-99,-99],waters,signs,checks,finish}
 place(course,plan,items)
 return course
}
