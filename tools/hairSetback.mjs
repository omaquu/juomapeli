import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'chromium'})
try {
 const p=await browser.newPage({viewport:{width:1350,height:900}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto(process.env.URL||'http://127.0.0.1:5652/portrait.html');await p.waitForFunction(()=>window.draw)
 const {png, ...report}=await p.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js'),{hair}=await import('/src/entities/Hair.ts'),{face}=await import('/src/entities/FaceGenerator.ts'),{initial}=await import('/src/core/Types.ts')
  const scene=new T.Scene(),head=new T.Group(),sun=new T.DirectionalLight('#fff0ce',2.2)
  sun.position.set(-4,6,3);scene.background=new T.Color('#b6d6df');scene.add(head,sun,new T.HemisphereLight('#fffafe','#ffebdb',1.45))
  const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(450,450)
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');sheet.width=1350;sheet.height=900
  const cam=new T.OrthographicCamera(-.18,.18,.18,-.18,.01,4)
  const look={...initial,body:'female',hair:151,hairColor:'#b8accb',eyeColor:'#ca427d',hairMotion:1}
  const paint=face(head,look), update=hair(head,look,r), group=head.getObjectByName('Hiukset')
  const p=group.children[1].geometry.attributes.position,rest=p.array.slice()
  let temple=0,nape=0,tail=0,peak=0
  const draw=(angle,slot)=>{cam.position.set(Math.sin(angle),.015,Math.cos(angle)-.05);cam.lookAt(0,.015,-.05);r.render(scene,cam);ctx.drawImage(r.domElement,(slot%3)*450,Math.floor(slot/3)*450)}
  for(let f=0;f<=120;f++){
   const t=f/60;update(t,1/60,f?1:0);paint({speed:0},t)
   let back=0
   for(let i=0;i<rest.length;i+=3){const x=Math.abs(rest[i]),y=rest[i+1],z=rest[i+2],d=1000*Math.hypot(p.array[i]-rest[i],p.array[i+1]-y,p.array[i+2]-z)
    if(x>.068&&x<.105&&y<.025&&y>-.036&&z>-.035&&z<.038)temple=Math.max(temple,d)
    if(x<.088&&y<-.008&&y>-.078&&z<-.06&&z>-.137)back=Math.max(back,d)
    if(y<-.13)tail=Math.max(tail,d)
   }
   if(!f){draw(1.47,0);draw(-1.47,1);draw(3.14,2)}
   if(back>nape){nape=back;peak=f}
   if(f===80){draw(1.47,3);draw(-1.47,4);draw(3.14,5)}
  }
  look.hairMotion=0;update(3,1/60,0)
  return {temple,nape,tail,peak,reset:rest.every((x,i)=>p.array[i]===x),png:sheet.toDataURL()}
 })
 console.log(report,errors);assert.deepEqual(errors,[]);assert(report.reset&&report.tail>20)
 if(process.argv[2]!=='before')assert(report.temple<1&&report.nape<2)
 writeFileSync('qa/hairSetback-'+(process.argv[2]??'after')+'.png',Buffer.from(png.split(',')[1],'base64'))
} finally {await browser.close()}
