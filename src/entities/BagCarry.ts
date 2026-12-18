import * as T from 'three'
import {harness} from './Harness'
import {grocery} from './Groceries'
import {ink} from '../core/Ink'
import {release} from '../core/Dispose'
import type {AnimeCharacter} from './AnimeCharacter'
import type {Pose} from '../core/Types'
import {cel} from '../core/ShaderLibrary'
import {tone} from '../core/Sound'
export class BagCarry{
 private shoulder=0
 private straps:T.Mesh[]=[]
 private target=new T.Vector3()
 root=new T.Group();bags:T.Group[]=[];roll=0;swing=0;last=0;goods:T.Mesh[]=[]
 constructor(private paper:boolean,private actor:AnimeCharacter){
  for(const s of [-1,1]){const item=grocery(paper);this.root.add(item);this.bags.push(item)
   const strap=harness(-s,paper);this.straps.push(strap);this.root.add(strap)
   for(let j=0;j<6;j++){const fruit=new T.Mesh(new T.SphereGeometry(.037,9,7),cel(j%2?'#de442d':'#c6da37'));fruit.position.set((j%3-1)*.074,-.134-.012*(j%3),j<3?-.054:.054);item.add(fruit);this.goods.push(fruit)}
  }
  ink(this.root);actor.root.add(this.root)
 }
 update(p:Pose,dt:number){
  const lift=!!p.climbing&&!p.down
  this.shoulder=T.MathUtils.clamp(this.shoulder+(lift?4.8:-6.3)*dt,0,1)
  const t=T.MathUtils.smoothstep(this.shoulder,0,1),arc=Math.sin(t*Math.PI)
  this.roll=T.MathUtils.damp(this.roll,p.balance*.48,9,dt);this.swing=T.MathUtils.damp(this.swing,Math.min(p.speed/7,1),12,dt)
  this.bags.forEach((g,i)=>{const s=i?-1:1,beat=s*this.swing*Math.sin(p.time*10.2),y=p.down?.22:p.crawl?.33:1.015+.025*Math.cos(p.time*14)
   g.position.set(s*(p.crawl?.46:.361),y,.065+.067*beat);g.rotation.set(p.crawl||p.down?1.24:.37*beat+.15*this.swing,s*1.35,this.roll+s*.14)
   if(t>0){
    const raised=(p.climbing?.step??0)%2===1?1:-1
    g.position.lerp(this.target.set(s*.207,1.435+.021*raised*s,-.148),t)
    g.position.x+=s*.095*arc;g.position.y+=.12*arc
    g.rotation.set(.36*t+.19*arc,s*(1.35-1.25*t),s*(.14-.09*t)+this.roll*(1-t))
   }
   const strap=this.straps[i];strap.visible=t>.78;strap.scale.y=.94+.06*t
   if(!p.down&&t<.42)this.actor.grip(i,g.position.clone());if(this.paper)g.scale.y=1+.09*(p.damp||0)
  })
  if(p.broken>this.last)tone(135,.22);this.last=p.broken
  this.goods.forEach((fruit,j)=>fruit.visible=(j%6)*2+Math.floor(j/6)>=p.broken)
 }
 dispose(){release(this.root)}
}