import * as T from 'three'
import {seeded} from '../core/MathUtils'
import {cel} from '../core/ShaderLibrary'
// Oil-slick wet grass and enamel slope arrows, generated in linear texture space.
export function wetHill(){
 const c=document.createElement('canvas');c.width=1024;c.height=640
 const g=c.getContext('2d')!,r=seeded(9128)
 g.fillStyle='#628f48';g.fillRect(0,0,c.width,c.height)
 for(let i=0;i<3200;i++){
  const x=r()*1024,y=r()*640,w=1+9*r(),h=7+r()**4*90
  g.fillStyle=['#bddb5666','#45673c66','#7edcaa48','#f1fbb56b'][i%4]
  g.beginPath();g.moveTo(x,y);g.lineTo(x-w,y+h);g.lineTo(x+w*.6,y+h*.54);g.fill()
 }
 for(const x of [65,959]){g.fillStyle='#28684a';g.fillRect(x-25,0,50,640);g.fillStyle='#fbffb0';for(let i=0;i<7;i++){
  const y=i*96;g.beginPath();g.moveTo(x,y);g.lineTo(x+23,y+24);g.lineTo(x+23,y+45);g.lineTo(x,y+21);g.lineTo(x-23,y+45);g.lineTo(x-23,y+24);g.fill()}}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return cel(0xffffff,{map,roughness:.39})
}
export function timberBoards(){
 const c=document.createElement('canvas');c.width=1024;c.height=256;const g=c.getContext('2d')!,r=seeded(54)
 g.fillStyle='#b87346';g.fillRect(0,0,c.width,c.height)
 for(let i=0;i<38;i++){
  const y=r()*256;g.strokeStyle=i%2?'#813b2384':'#eba76199';g.lineWidth=r()*4+.5;g.beginPath();g.moveTo(0,y)
  g.bezierCurveTo(256,y+30*(r()-.5),712,y+60*(r()-.5),1024,y);g.stroke()
 }
 for(let i=0;i<=4;i++){const y=i*64;g.fillStyle='#602e27';g.fillRect(0,y,1024,3);g.fillStyle='#f0c683';g.fillRect(0,y+3,1024,2);for(const x of [29,995]){g.beginPath();g.arc(x,y+30,6,0,Math.PI*2);g.fillStyle='#593e37';g.fill()}}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return cel('#fff8e4',{map})
}
