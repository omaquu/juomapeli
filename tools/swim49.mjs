// Real game kit and cloth workers; only the last coverage pass uses marker colours.
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium'}),tag=process.argv[2]||'check'
try {
 const page=await browser.newPage({viewport:{width:520,height:720}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.routeWebSocket('**/*',()=>{})
 await page.goto((process.env.TEST_SERVER||'http://127.0.0.1:5742')+'/kit.html');await page.waitForFunction(()=>window.actors)
 for(const outfit of [9,8]) {
 const {png,results}=await page.evaluate(async({outfit,quick})=>{
  const {initial}=await import('/src/core/Types.ts'),Actor=window.Actor??=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const cases=[[-1,-1,-1],[0,0,0],[1,2,2],[1,2,0],[1,2,2,0],[1,2,2,1]]
  if(quick)cases.length=3
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');sheet.width=390*6;sheet.height=540*cases.length
  const cam=new T.OrthographicCamera(-.335,.335,.464,-.464,.1,10),results=[]
  function draw(row,col,angle,y=1.145,z=.04){
   cam.position.set(Math.sin(angle)*3,y,Math.cos(angle)*3+z);cam.lookAt(0,y,z);r.render(scene,cam)
   ctx.drawImage(r.domElement,col*390,row*540,390,540)
  }
  for(const [row,[chest,chestLeft,chestRight,upperTightness=.5]] of cases.entries()){
   const a=new Actor({...initial,hair:151,body:'female',color:outfit===9?'#015f8c':'#321938',accent:outfit===9?'#ffebc4':'#e780b7',pattern:0,patternBottom:0,kitMask:3,motion:1,chest,chestLeft,chestRight,outfit,bottom:outfit,upperTightness,lowerTightness:upperTightness,hips:chest,thigh:chest*.85});scene.add(a.root);a.root.updateMatrixWorld(true)
   const {skin,upper,lower}=parts(a)
   draw(row,0,.03);draw(row,1,1.32);draw(row,2,2.95)
   for(const i of [0,1])a.rig.reach(i,new T.Vector3((i?-1:1)*.49,1.98,.01),new T.Vector3(0,0,-1))
   draw(row,3,.52)
   for(let f=1;f<=31;f++){
    const prev=upper.userData.cloth?.frames??0
    a.update(1/60,{speed:6,balance:0,time:f/60,mud:false,air:f>=20,down:false,crawl:false,broken:0,boost:0,getup:0},'runner')
    const start=performance.now()
    while(!(upper.userData.cloth?.frames>prev)){
     if(performance.now()-start>8000)throw Error(`cloth timeout ${outfit}:${row}:${f} ${prev}`)
     await new Promise(resolve=>setTimeout(resolve,1))
    }
    if(f===15)draw(row,4,-.64,1.105,.09)
    if(f===31)draw(row,5,quick?2.14:.88,1.085,.09)
   }
   results.push({outfit,chest,chestLeft,chestRight,upperTightness,frames:upper.userData.cloth.frames,finite:[upper,lower].every(m=>m.geometry.attributes.position.array.every(Number.isFinite)),opaque:!upper.material.transparent&&!lower.material.transparent})
   a.dispose()
  }
  return {png:sheet.toDataURL(),results}
 },{outfit,quick:process.argv.includes('quick')})
 writeFileSync(`qa/swim49-${tag}-${outfit}.png`,Buffer.from(png.split(',')[1],'base64'));console.table(results)
 assert.deepEqual(errors,[]);assert(results.every(s=>s.frames>=31&&s.finite&&s.opaque))
 }
} finally {await browser.close()}
