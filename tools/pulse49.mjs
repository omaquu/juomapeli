import {chromium} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa',{recursive:true})
const b=await chromium.launch({channel:'chromium'}),errors=[]
try {
 const p=await b.newPage({viewport:{width:560,height:940}})
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.routeWebSocket('**/*',()=>{})
 await p.goto((process.env.TEST_SERVER||'http://127.0.0.1:5658')+'/kit.html');await p.waitForFunction(()=>window.actors)
 const {image,stats}=await p.evaluate(async cut=>{
  const {initial}=await import('/src/core/Types.ts'),Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');sheet.width=560*4;sheet.height=940*2
  const cam=new T.OrthographicCamera(-.565,.565,.948,-.948,.1,10)
  scene.background=new T.Color('#8191a3');scene.children.filter(m=>m.isGridHelper).forEach(m=>m.visible=false)
  const stats=[]
  for(const [row,body] of ['female','male'].entries()){
   const a=new Actor({...initial,body,outfit:cut,bottom:cut,kitMask:3,footwear:cut===12?6:3,hosiery:cut===12?10:9,neckwear:cut===12?2:0,motion:1,hair:151,hairColor:'#f189b2',color:'#211c28',accent:'#fa5496',shoeColor:'#211c28',bottomColor:'#211c28',accentBottom:'#fa5496',chest:.25,hips:.5,thigh:.5,pattern:0,patternBottom:0})
   scene.add(a.root);a.root.updateMatrixWorld(true)
   const {skin,lower,upper}=parts(a),t=skin.geometry.attributes.tailoring
   const bands=[]
   for(let h=800;h<970;h+=10){let min=1,mid=0,z=-1;for(let i=0;i<t.count;i++)if(Math.abs(t.getY(i)*1000-h)<5){const x=Math.abs(t.getX(i));min=Math.min(min,x);if(x<.012)mid=Math.max(mid,t.getZ(i));if(x<.04)z=Math.max(z,t.getZ(i))}bands.push([h,...[min,mid,z].map(v=>Math.round(v*1000))])}
   for(const [col,angle] of [0,1.57,3.14159,-.57].entries()){
    if(col===3)for(let f=1;f<=24;f++){
     const frames=upper.userData.cloth?.frames??0, start=performance.now()
     a.update(1/60,{speed:6,balance:0,time:f/60,mud:false,air:f>=20,down:false,crawl:false,broken:0,boost:0,getup:0},'runner')
     while(!(upper.userData.cloth?.frames>frames)){if(performance.now()-start>6000)throw Error('cloth timeout');await new Promise(r=>setTimeout(r,2))}
    }
    cam.position.set(Math.sin(angle)*3,.896,Math.cos(angle)*3);cam.lookAt(0,.896,0);r.render(scene,cam)
    ctx.drawImage(r.domElement,col*560,row*940)
   }
   stats.push({body,bands,upper:upper.name,lower:lower.name,calls:r.info.render.calls,frames:upper.userData.cloth?.frames,finite:[upper,lower].every(m=>m.geometry.attributes.position.array.every(Number.isFinite))});a.dispose()
  }
  return {image:sheet.toDataURL(),stats}
 },Number(process.argv[2]||12))
 assert.deepEqual(errors,[]);const tag='qa/pulse49-'+(process.argv[3]||'fit');writeFileSync(tag+'.png',Buffer.from(image.split(',')[1],'base64'));writeFileSync(tag+'.json',JSON.stringify(stats));console.log(JSON.stringify(stats));assert(stats.every(s=>s.finite&&s.frames>0));if(process.argv[2]==='12')assert(stats.every(s=>s.upper.includes('Pulssi')&&s.lower.includes('Pulssi')))
} finally { await b.close() }