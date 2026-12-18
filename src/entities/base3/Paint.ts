import * as T from 'three'

type Pen = CanvasRenderingContext2D
export function random(seed:number){ return ()=> (seed=Math.imul(seed,1664525)+0x3c6ef35f>>>0)/4294967296 }
export function canvas(n:number, span:number){
  const c=document.createElement('canvas'); c.width=c.height=n
  const p=c.getContext('2d')!
  p.translate(n/2,n/2);p.scale(n/span,-n/span)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return {p,map}
}
function cloud(p:Pen, color:string, x:number,y:number,w:number,h:number,angle=0){
  p.save();p.translate(x,y);p.rotate(angle);p.scale(w,h)
  const g=p.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00')
  p.fillStyle=g;p.fillRect(-1,-1,2,2);p.restore()
}
function paint(p:Pen,c:string,path:string,stroke=0){
  if(stroke){ p.lineWidth=stroke;p.strokeStyle=c;p.stroke(new Path2D(path)) }
  else { p.fillStyle=c;p.fill(new Path2D(path)) }
}
function dot(p:Pen,color:string,x:number,y:number,r:number){p.fillStyle=color;p.beginPath();p.arc(x,y,r,0,2*Math.PI);p.fill()}

export const upper='M21 -6 C26 4 35 7.6 43 7.5 Q50 7 55 2'
function side(p:Pen,rand:()=>number,sign:number){
  p.save();p.scale(sign,1)
  // Reflected red along thin skin; cooler halftones under the cheekbone.
  cloud(p,'#c45b6662',50,-32,41,26,.17)
  cloud(p,'#f46b785d',52,-26,34,17,.19)
  cloud(p,'#fff5de88',46,-20,17,5,.23)
  cloud(p,'#a9596040',67,-60,40,28,.69)
  cloud(p,'#9b61596e',77,16,24,80)
  cloud(p,'#73403f65',56,50,24,64,.55)
  cloud(p,'#70434960',18,1,16,27,-.28)
  cloud(p,'#8341398b',41,5,36,19,.14)
  cloud(p,'#9b404aa5',48,-3,25,17,.15)
  cloud(p,'#8645507e',34,-9,24,9)
  cloud(p,'#ffe9d7b0',41,-12,16,3,-.13)
  cloud(p,'#ffb19596',34,11,15,7,.28)
  cloud(p,'#64324ba0',55,5,17,9,.42)
  cloud(p,'#893a52c8',22,-6,7,5)
  cloud(p,'#71373fd6',9,-48,6.7,3.8,.12)
  cloud(p,'#5e3031c5',8,-48,4.2,1.9,.12)
  cloud(p,'#ff94767c',10,-41,10,7)
  cloud(p,'#9b4e4963',10,-28,7,22,.03)
  paint(p,'#73374191','M20 -2 Q34 19 52 11 Q36 17 20 -2')
  paint(p,'#6f373e30','M24 -12 Q44 -21 54 -8 Q43 -20 24 -12')
  paint(p,'#efb1a6','M21 -7 C32 -9 48 -13 56 1 L55 3 C49 -10 36 -7 21 -7')
  paint(p,'#7f4549','M22 -7 C33 -9 50 -14 57 2 C51 -7 41 -9 22 -7')
  paint(p,'#ffe4d5','M28 -8 Q38 -8 48 -8 Q40 -9.4 28 -8')
  paint(p,'#5c2733',upper+' Q58 1 62 6 C55 3 55 10 42 10 Q28 11 21 -6')
  paint(p,'#2d1723',upper+' Q59 1 64 6 C57 3 55 8 44 9.5 C37 11 27 7 21 -6')
  // Brow hairs grow upward at the nose and turn along the arch.
  cloud(p,'#7d463d66',36,24,29,6,.22)
  paint(p,'#663b3540','M16 19 Q16 23 22 25 Q42 30 49 28 Q55 27 64 20 Q53 26 48 26 C37 26 22 18 16 19')
  for(let i=0;i<213;i++){
    const u=rand(),x=15+46*u,y=18.6+7.5*Math.sin(2.46*u)-Math.max(0,u-.74)*11+rand()*4*(1-u)
    const dx=1.6+5*Math.sin(Math.PI*u),dy=4-7*u
    paint(p,rand()<.8?'#4b2824a6':'#a375526e',`M${x} ${y} q${dx*.35} ${dy*.6+1} ${dx} ${dy}`,rand()*.4+.09)
  }
  for(let i=0;i<42;i++){
    const x=6+rand()*58,y=-26+rand()*17-Math.sin(x*.057)*5
    cloud(p,'#9a4c373c',x,y,.35+rand()*.9,.4+rand()*.69)
  }
  p.restore()
}
export function complexion(){
  const {p,map}=canvas(1536,256), rand=random(3931)
  p.fillStyle='#ffdac9';p.fillRect(-128,-128,256,256)
  cloud(p,'#b5725bdf',0,80,120,56)
  cloud(p,'#ffc6b2ac',0,-32,42,38)
  cloud(p,'#faf1dcca',0,-10,8,35)
  cloud(p,'#e56e658d',0,-42,15,11)
  cloud(p,'#fffce2c0',0,-39,5,3)
  cloud(p,'#953a3a73',0,-51,14,6)
  cloud(p,'#bd645b94',0,-70,38,19)
  cloud(p,'#a64f4997',0,-85,20,7)
  cloud(p,'#fff3daba',0,-98,21,14)
  for(const s of [-1,1])side(p,rand,s)
  const lip='M-26 -70 C-17 -69 -10 -60 -4 -62 Q0 -64 4 -62 C10 -60 17 -69 26 -70 Q19 -72 15 -78 C10 -84 -11 -84 -16 -78 Q-20 -73 -26 -70'
  p.save();p.filter='blur(6px)';paint(p,'#c05356',lip);p.restore();paint(p,'#ca696897',lip)
  cloud(p,'#9c273589',0,-68,24,6.5)
  cloud(p,'#ff9288e1',0,-79,19,4)
  paint(p,'#6b1627ab','M-26 -70 Q-17 -70 -6 -71 Q0 -72 6 -71 L26 -70 Q17 -73 0 -75 Q-18 -72 -26 -70')
  for(const s of [-1,1])cloud(p,'#792737dc',25*s,-70,4,3)
  for(let i=0;i<45;i++)cloud(p,'#ffe5cf9f',rand()*18-12,-79+rand()*2,.12+rand()*.6,.2+rand()*.65)
  cloud(p,'#fff6d985',-5,-78,6,.8);cloud(p,'#fff3d895',-4,-62,4,1)
  cloud(p,'#642f32db',-55,-38,1.45,1.45)
  return map
}

export function cornea(side:number){
  const {p,map}=canvas(512,52),rand=random(2983)
  p.fillStyle='#e4c9c4';p.fillRect(-26,-26,52,52);cloud(p,'#fffcf6',2*side,-4,18,14)
  p.translate(.6*side,-.84)
  const g=p.createLinearGradient(0,8,0,-8)
  for(const [i,c] of ['#120f20','#1e2133','#405262','#64949b','#bdd5c2'].entries())g.addColorStop(i*.25,c)
  dot(p,'#231927',0,0,9.45);p.fillStyle=g;p.beginPath();p.arc(0,0,8.48,0,Math.PI*2);p.fill()
  for(let i=0;i<280;i++){
    p.rotate(rand()*.18);const x=4+rand();paint(p,rand()<.5?'#1511216a':'#d7eed84b',`M${x} 0 l${rand()*2.9} .1`,.06+rand()*.18)
  }
  p.setTransform(512/52,0,0,-512/52,256+.6*side*512/52,256+.84*512/52)
  cloud(p,'#af815ca9',0,-3,6,4);dot(p,'#120e1c',0,0,4.94)
  cloud(p,'#190e25f2',0,7,26,9);cloud(p,'#8dc1f351',0,3,7,3)
  cloud(p,'#faffffdd',-3.7,2.2,3,2.9);dot(p,'#fffefa',-3.7,2.2,1.3);dot(p,'#f2fcff',-1.6,2.7,.45)
  dot(p,'#fffff8',4.5,-4.25,.56);cloud(p,'#b1dbd3',2,-6.5,2,.75)
  return map
}