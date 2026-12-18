import * as T from 'three'
import {paint} from './landscape/Build'
import {cel} from '../core/AnimeShader'
import {layout,catalog,type Plan} from '../maps/Blueprint'
// World-space targets on the score board and door, reachable by raycasting.
export class Signposts{
 wall=new T.Group();arcade=new T.Group();map=new T.CanvasTexture(document.createElement('canvas'))
 constructor(root:T.Group){
  this.map.image.width=820;this.map.image.height=156;this.map.colorSpace=T.SRGBColorSpace;this.map.anisotropy=4
  const plaque=(g:T.Group,map:T.Texture,w:number,h:number)=>{
   const wood=new T.Mesh(new T.BoxGeometry(w+.062,h+.068,.041),cel('#643c28'));g.add(wood)
   const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));panel.position.z=.024;g.add(panel);root.add(g)
  }
  plaque(this.wall,this.map,2,.38);this.wall.position.set(-2.65,.427,-2.262)
  const sign=paint(768,180,g=>{g.fillStyle='#182f45';g.fillRect(0,0,768,180);g.strokeStyle='#ffbc50';g.lineWidth=7;g.strokeRect(12,12,744,156);g.fillStyle='#ffdc92';g.font='900 83px Arial';g.textAlign='center';g.fillText('PELIHUONE',384,120)})
  plaque(this.arcade,sign,1.12,.26);this.arcade.rotation.y=Math.PI;this.arcade.position.set(-.17,1.7,4.14)
 }
 update(plan:Plan){const c=(this.map.image as HTMLCanvasElement).getContext('2d')!
  const type=plan.use??'track',summary=type==='hunt'?(plan.controls?.length??0)+' rastia':type==='track'?layout(plan).finish+' m':(type==='derby'?'Romuralli':'Koriralli')
  c.fillStyle='#f9edc9';c.fillRect(0,0,820,156);c.fillStyle='#123750';c.font='900 56px Arial';c.fillText('RATAKARTAT',25,66);c.font='bold 34px Arial';c.fillText(plan.name+' · '+summary,26,123,390)
  if(type!=='track'){
   const r=plan.radius??32;c.strokeStyle='#087570';c.lineWidth=4;c.beginPath();c.arc(630,78,67,0,Math.PI*2);c.stroke()
   for(const v of [...plan.dots??[],...plan.controls??[]]){c.fillStyle='kind' in v?'#1f4061':'#ed5628';c.beginPath();c.arc(630+v.x/r*64,78+v.z/r*64,5,0,Math.PI*2);c.fill()}
   this.map.needsUpdate=true;return
  }
  const w=340/plan.parts.length;plan.parts.forEach((v,i)=>{c.fillStyle=catalog[v.kind].color;c.fillRect(454+i*w,49+v.offset*5,w-1,57)});this.map.needsUpdate=true
 }
 pick(ray:T.Raycaster){return ray.intersectObject(this.wall,true).length?'maps':ray.intersectObject(this.arcade,true).length?'arcade':''}
}