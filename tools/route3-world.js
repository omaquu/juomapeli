import * as T from 'three'
import {track} from '../src/world/TrackPlan'
import {ObstacleBuilder} from '../src/world/ObstacleBuilder'
import {layout, decode} from '../src/maps/Blueprint'
export function survey() {
   const plan=decode(window.trial.map), course=track(plan.seed,plan),{items}=layout(plan)
   const obstacle=new ObstacleBuilder(course,[0,108]),preview=wall.editor.preview
   const edges = new Set()
   obstacle.root.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh)return
    const pos=o.geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      const d=-pos.getZ(i)
      if(d!==Math.round(d)||d<0||d>108||Math.abs(pos.getY(i))>.0001)continue
      const dx=pos.getX(i)-course.path[d]
      if(Math.abs(Math.abs(dx)-4.3)<.001)edges.add(d+':'+Math.sign(dx))
    }
   })
   const misses=[]
   for(const a of items.slice(0,4))for(let d=a.start-a.span;d<=a.start;d++)for(const dir of [-1,1])if(!edges.has(d+':'+dir))misses.push([d,dir])
   // Use the live production preview renderer for an orthographic survey.
   const camera=new T.OrthographicCamera(-55,55,26,-26,.1,150)
   camera.position.set(65,90,-52);camera.up.set(-1,0,0);camera.lookAt(0,0,-52)
   const scene=preview.scene;scene.add(obstacle.root);scene.fog=null
   preview.renderer.setSize(1380,650,false);preview.renderer.render(scene,camera)
   return {edges:edges.size,misses,image:preview.renderer.domElement.toDataURL('image/png')}
}
