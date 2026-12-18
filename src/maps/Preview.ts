import * as T from 'three'
import {track} from '../world/TrackPlan'
import {ObstacleBuilder} from '../world/ObstacleBuilder'
import {release} from '../core/Dispose'
import {layout,type Plan} from './Blueprint'
// A paused cut from the production course, not a second obstacle catalogue.
export class Preview{
 scene=new T.Scene();renderer:T.WebGLRenderer;camera=new T.PerspectiveCamera(42,1.9,.05,60)
 chunk?:ObstacleBuilder;stamp='';timer=0
 constructor(canvas:HTMLCanvasElement){
  const r=this.renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});r.setSize(520,274,false);r.toneMapping=T.ACESFilmicToneMapping
  this.scene.background=new T.Color('#bfe3e6');this.scene.fog=new T.Fog('#bfe3e6',16,33)
  const light=new T.DirectionalLight('#fff1cd',2.45);light.position.set(-5,9,4)
  this.scene.add(light,new T.HemisphereLight('#d4edff','#e4bc96',1.55))
 }
 show(plan:Plan,index:number){
  clearTimeout(this.timer);this.timer=window.setTimeout(()=>{
   const {items}=layout(plan),{start,end,span,kind}=items[index],c=track(plan.seed,plan),d=(start+end)/2
   const stamp=JSON.stringify([plan,index]);if(this.stamp===stamp)return;this.stamp=stamp
   if(this.chunk)release(this.chunk.root)
   const entry=start-span, x=c.path[start], change=x-c.path[entry]
   c.boxes=c.boxes.filter(b=>-b.z+b.d*.5>entry&&-b.z-b.d*.5<end+8);c.signs=c.signs?.slice(index,index+1);c.waters=c.waters?.filter(([a])=>a>=entry&&a<end+8)
   const b=this.chunk=new ObstacleBuilder(c,[entry,end+8]);this.scene.add(b.root);b.update(0)
   if(kind>=8){
    this.camera.position.set(x+(kind===9?3:-3),5,-d+11);this.camera.lookAt(x,.4,-d)
   }else if(Math.abs(change)>2||kind===7){
    // See the approach from above and the climbing face, not just the descent.
    const mid=x-change*.45, aim=start-Math.min(6,span*.24)
    this.camera.position.set(mid+Math.sign(change||1)*8,13+span*.23,-aim+13)
    this.camera.lookAt(mid,.55,-aim)
   }else{
    this.camera.position.set(x+6,5.25,-d+8.8);this.camera.lookAt(x,.35,-d)
   }
   this.renderer.render(this.scene,this.camera)
  },85)
 }
 clear(){clearTimeout(this.timer);this.stamp='';if(this.chunk)release(this.chunk.root);this.chunk=undefined}
}
