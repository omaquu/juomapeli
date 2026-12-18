// Real skinned meshes, no pose or camera changes between columns.
import {chromium} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa',{recursive:true})
const b=await chromium.launch({channel:'chromium'}),errors=[]
try {
 const p=await b.newPage({viewport:{width:432,height:510}})
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.routeWebSocket('**/*',()=>{})
 await p.goto((process.env.TEST_SERVER||'http://127.0.0.1:5658')+'/kit.html');await p.waitForFunction(()=>window.actors)
 const image=await p.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'),Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');sheet.width=1304;sheet.height=570
  ctx.fillStyle='#182842';ctx.fillRect(0,0,sheet.width,sheet.height)
  const cam=new T.OrthographicCamera(-.256,.256,.3022,-.3022,.1,10)
  cam.position.set(.66,.886,3);cam.lookAt(0,.886,0)
  scene.background=new T.Color('#d7e4ea')
  for(const [i,n] of [0,.5,1].entries()){
   const a=new Actor({...initial,body:'female',outfit:11,bottom:5,kitMask:3,hosiery:1,motion:0,color:'#277894',accent:'#fffbbc',bottomColor:'#2e3958',legColor:'#263654',chest:.05,hips:.5,thigh:.5,pattern:1,patternBottom:1,upperTightness:n,lowerTightness:n,sockTightness:n})
   scene.add(a.root);a.root.updateMatrixWorld(true);r.render(scene,cam)
   ctx.drawImage(r.domElement,i*436,60);ctx.fillStyle='#fcfaf0';ctx.font='bold 22px Segoe UI';ctx.textAlign='center';ctx.fillText('Kireys  '+100*n,i*436+216,37)
   a.dispose()
  }
  return sheet.toDataURL()
 })
 assert.deepEqual(errors,[]);writeFileSync('qa/fitProof49.png',Buffer.from(image.split(',')[1],'base64'));console.log('PASS 0/50/100')
} finally { await b.close() }
