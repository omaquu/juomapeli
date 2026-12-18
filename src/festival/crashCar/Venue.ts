import * as T from 'three'
import {ruts} from './Ruts'
import type {Frame} from './Frames'
import {Batch} from './Surfaces'
import {bowl,wall,WALLS,height,size,type Layout} from './Layout'

const pi=Math.PI,tau=2*pi,box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,16)
const stone=new T.IcosahedronGeometry(.5,0),fir=new T.ConeGeometry(.5,1,7)
export function paint(w:number,h:number,make:(g:CanvasRenderingContext2D)=>void){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h
 make(canvas.getContext('2d')!)
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function dirt(map:Layout,rnd:()=>number){
 const winter=map.season==='winter',wet=['rain','storm'].includes(map.weather)
 return paint(1536,1536,g=>{
  const grad=g.createRadialGradient(768,768,30,768,768,768)
  const tones=winter?['#a6aaaf','#efeee3','#c1ccda','#768893']:wet?['#784c3c','#af7752','#966348','#67483a']:['#ba7549','#de9e62','#cd8551','#935334']
  tones.forEach((v,i)=>grad.addColorStop([0,.52,.85,1][i],v))
  g.fillStyle=grad;g.fillRect(0,0,1536,1536)
  g.translate(768,768)
  const ring=(x:number,y:number,r:number,a:number,d:number,col:string,w:number)=>{
   g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.arc(x,y,r,a,a+d);g.stroke()
  }
  ring(0,0,726,0,tau,'#fff1c999',6);ring(0,0,172,0,tau,'#ffe7bb9c',7)
  g.save();g.rotate(-.16);g.textAlign='center';g.fillStyle='#ffeed2ac';g.font='italic 1000 63px sans-serif'
  g.fillText('ROMU',0,-2);g.fillText('RALLI',0,57);g.restore()
  for(let i=0;i<500;i++){
   const x=rnd()*1100-550,y=rnd()*1100-550,r=80+rnd()*710,a=rnd()*tau,len=rnd()*1.7
   for(const w of [0,36])ring(x,y,r+w,a,len,rnd()<.16?'#33212a29':'#44222310',rnd()*6+2)
  }
  for(let i=0;i<26000;i++){
   g.fillStyle=i%3?'#3a1c2213':'#fffad729';g.fillRect(1536*rnd()-768,1536*rnd()-768,rnd()*9+1,rnd()*4+1)
  }
 })
}
function obstacles(b:Batch,map:Layout){
 for(const {kind,x,z} of map.dots){
  const [w,h,d]=size[kind],y=height(map.radius,x,z)
  const cube=(c:number,dx:number,dy:number,dz:number,a:number,t:number,l:number)=>b.add(box,c,x+dx,y+dy,z+dz,0,0,0,a,t,l)
  b.add(cylinder,0x714734,x,y+.012,z,0,0,0,w*1.25,.04,d*1.5)
  switch(kind){
   case 'bale':
    b.box(0xf1ad35,x,y+h/2,z,w,h,d)
    for(let i=0;i<5;i++)b.box(i%2?0xd59324:0xffcb59,x,y+.18+i*.245,z,w+.02,.115,d+.02)
    for(const a of [-.57,.57])cube(0xb36832,a,h/2,0,.07,h+.01,d+.05)
    break
   case 'tires':
    for(let j=0;j<3;j++){
     b.add(cylinder,j===1?0xaa3031:0x222433,x,y+h*(.5+j)/3,z,0,0,0,w,.396,d)
     b.add(cylinder,0x131320,x,y+h*(j+1)/3,z,0,0,0,w*.6,.02,d*.6)
    }
    break
   case 'log':
    b.add(cylinder,0x713719,x,y+.50,z,0,0,pi/2,h,w,h)
    for(const s of [-1,1])for(let i=0;i<4;i++)b.add(cylinder,i%2?0xde9450:0xffce88,x+s*(w/2+i*.006),y+.5,z,0,0,pi/2,.83-i*.21,.014,.83-i*.21)
    break
   case 'barrel':
    b.add(cylinder,0xd53522,x,y+h/2,z,0,0,0,w,h,d)
    for(const a of [.04,.42,1.08,1.46])b.add(cylinder,a<.1||a>1.3?0x372c32:0xffeed9,x,y+a,z,0,0,0,w+.047,a<.1||a>1.3?.08:.2,d+.047)
    break
   case 'fence':
    for(const s of [-1.4,1.4])cube(0x653021,s,h/2,0,.18,h+.2,d)
    for(const t of [.38,.94])for(let j=0;j<9;j++)cube(j%2?0xffefe0:0xe54632,(j-4)*.4,t,0,.4,.29,d+.018)
    break
   case 'rock':b.add(stone,0x736877,x,y+.53,z,.2,.3,.2,w*1.12,h*1.39,d*1.09);break
  }
 }
}
function backdrop(scene:T.Scene,map:Layout,rnd:()=>number){
 const {radius:r,view,season}=map,winter=season==='winter',fall=season==='autumn',lake=view==='lake'
 const b=new Batch(),p=new Batch()
 const deck=new T.Mesh(new T.RingGeometry(r-.12,r+140,144),new T.MeshBasicMaterial({color:winter?0xe1eafa:lake?0x6daabb:0x86a94c}))
 deck.rotation.x=-pi/2;deck.position.y=lake?-1.5:-.08;scene.add(deck)
 for(let i=0;i<WALLS;i++){
  const {x,z,angle:a,width}=wall(i,r),s=Math.sin(a),c=Math.cos(a)
  const piece=(t:number,y:number,w:number,h:number,d:number,col:number)=>b.add(box,col,x+t*s,y,z+t*c,0,a,0,w,h,d)
  piece(0,.42,width,1.26,.56,i%4<2?0xcb3329:0xfff0cc)
  piece(-.012,1.09,width,.12,.58,0x242531);piece(0,.07,width,.14,.59,0x392730)
  piece(.4,.58,.13,1.57,.15,0x473b3c)
  if(i%6===0){
   const xx=(r+11)*s,zz=(r+11)*c
   b.add(cylinder,0x323340,xx,3.8,zz,0,0,0,.13,9,.13)
   for(const [w,h,dx,dy,col] of [[3,1.85,1.51,7.3,0xffffff],[.53,1.88,.97,7.3,0x204588],[3,.51,1.51,7.3,0x204588]])
    b.add(box,col,xx+c*dx,dy,zz-s*dx,0,a,0,w,h,col===0xffffff?.045:.054)
  }
  if(i%12===2){
   const xx=(r+10)*s,zz=(r+10)*c
   b.add(cylinder,0x324459,xx,5.5,zz,0,0,0,.22,14,.22)
   b.add(box,0x243849,xx,12,zz,0,a,0,4.4,1.93,.36)
   for(let j=-2;j<=2;j++)for(const y of [11.58,12.42])b.add(box,0xffedb5,xx+.83*j*c, y,zz-.83*j*s,0,a,0,.68,.67,.45)
  }
 }
 // Katsomot jäävät seurantakameran säteen ulkopuolelle.
 for(let k=0;k<6;k++){
  const a=(k+.5)*tau/6,c=Math.cos(a),s=Math.sin(a)
  const place=(geo:T.BufferGeometry,col:number,u:number,y:number,d:number,w:number,h:number,l:number)=>
   b.add(geo,col,s*(r+d)+c*u,y,c*(r+d)-s*u,0,a,0,w,h,l)
  for(let row=0;row<4;row++){
   const d=10+row*.95,y=.65+row*.60
   place(box,0x293853,0,y-.81,d,11.8,1.43,1.1)
   place(box,0xc09765,0,y,d,11.8,.18,1.04)
   for(let j=0;j<14;j++){
    const u=(j-6.5)*.8,hat=(j*31+row*7+k*17)%19
    if(hat<3)continue
    const coat=[0xf3cb41,0xf2eee6,0xc94429,0x2386b6,0x25394f,0x1d7f72][hat%6]
    place(stone,coat,u,y+.37,d,.75,.91,.52)
    place(stone,hat%4?0xf9bd89:0x87432c,u,y+.84,d,.42,.49,.42)
    place(box,hat%2?coat:0x3e2734,u,y+1,d,.39,.17,.4)
   }
  }
  for(const u of [-5.55,5.55])place(box,0x3e3338,u,1.54,13.8,.16,7.88,.16)
  place(box,k%2?0xd33c2c:0x2a4475,0,5.48,12.1,12.3,.24,4.2)
  place(box,0xffe6c1,0,5.3,10.05,12.3,.12,.12)
 }
 const limit=view==='forest'?320:view==='meadow'?52:138
 for(let i=0;i<limit;i++){
  const a=rnd()*tau,dist=r+(lake?39:17)+rnd()*27,x=dist*Math.sin(a),z=dist*Math.cos(a)
  const h=4+rnd()*(view==='fell'?4:11),pine=rnd()<.66
  b.add(cylinder,0x553535,x,h*.2-1,z,0,0,0,.32,h*.67,.32)
  const c=fall&&!pine?[0xa8361f,0xf5701c,0xffb12d]:winter?[0x345268,0x8eabb4,0xe5f5ff]:pine?[0x194847,0x226353,0x438456]:[0x498034,0x77ae3a,0xa7cd51]
  for(let j=0;j<3;j++)b.add(pine?fir:stone,c[j],x,h*(.35+.19*j)-1,z,0,a,0,h*(.51-.09*j),h*.53,h*(.51-.09*j))
 }
 for(let i=0;i<28;i++){
  const a=tau*i/28,h=(view==='fell'?40:16)+rnd()*12
  b.add(stone,0x476780,(r+87)*Math.sin(a),-2,(r+87)*Math.cos(a),0,a,0,85,h*2,53)
 }
 obstacles(p,map)
 b.mount(scene,'Katsomorinne',{roughness:1});if(map.dots.length)p.mount(scene,'Esteet',{roughness:.92})
}
export function venue(scene:T.Scene,map:Layout){
 let seed=map.seed
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const dark=map.weather==='storm'||map.weather==='rain',snow=map.weather==='snow'
 const sky=dark?0x839bb1:snow?0xcbd6de:0x8bcee9
 scene.background=new T.Color(sky);scene.fog=new T.Fog(sky,map.radius*1.4,map.radius*2+(dark?39:89))
 const sun=new T.DirectionalLight(dark?0xcce3ff:0xffefcd,dark?1.63:2.24)
 sun.position.set(6,10,5);scene.add(sun,new T.HemisphereLight(0xfffaff,0xd8af95,1.75))
 const {vertices,indices}=bowl(map.radius),geo=new T.BufferGeometry(),uv=[]
 for(let j=0;j<vertices.length;j+=3)uv.push(.5+vertices[j]/(2*map.radius),.5-vertices[j+2]/(2*map.radius))
 geo.setAttribute('position',new T.BufferAttribute(vertices,3));geo.setIndex(new T.BufferAttribute(indices,1))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
 const floor=new T.Mesh(geo,new T.MeshLambertMaterial({map:dirt(map,rnd)}));floor.name='Sorakuoppa';scene.add(floor)
 const tracks=ruts(floor.material,map)
 backdrop(scene,map,rnd)
 const drops=new T.InstancedMesh(new T.BoxGeometry(.033,snow?.05:.41,.033),new T.MeshBasicMaterial({color:snow?0xffffff:0xd9eaff,transparent:true,opacity:snow?.9:.47}),dark||snow?800:0)
 if(drops.count)scene.add(drops)
 const pos=Array.from({length:drops.count},()=>[rnd()*54-27,rnd()*18,rnd()*54-27]),m=new T.Matrix4()
 drops.frustumCulled=false
 return (x:number,z:number,t:number,frame:Frame)=>{
  tracks(frame)
  for(let i=0;i<pos.length;i++){
   const [u,v,w]=pos[i],y=18-((v+t*(snow?2:23))%18)
   drops.setMatrixAt(i,m.makeTranslation(x+u+(snow?Math.sin(t+v):0),y-5,z+w))
  }
  drops.instanceMatrix.needsUpdate=true
 }
}
