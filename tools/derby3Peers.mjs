import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const server=await createServer({server:{port:5511,host:'127.0.0.1',strictPort:true,hmr:false,watch:null},cacheDir:'node_modules/.vite5511',optimizeDeps:{include:['three','@dimforge/rapier3d-compat']}})
let browser
const errors=[]
try{
 await server.listen()
 browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const [host,guest]=await Promise.all([0,1].map(async id=>{
  const ctx=await browser.newContext({viewport:{width:1152,height:648}}),p=await ctx.newPage()
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-1200))}})
  await p.goto(`http://127.0.0.1:5511/derby3.html?test&i=${id}`)
  await p.waitForFunction(()=>window.pc)
  await p.evaluate(()=>step(0));return p
 }))
 const offer=await host.evaluate(async()=>local(await pc.createOffer()))
 const answer=await guest.evaluate(async d=>{await pc.setRemoteDescription(d);return local(await pc.createAnswer())},offer)
 await host.evaluate(async d=>pc.setRemoteDescription(d),answer)
 await Promise.all([host,guest].map(p=>p.waitForFunction(()=>window.channel?.readyState==='open')))
 await host.waitForFunction(()=>data.messages>0)
 await host.keyboard.down('w');await guest.keyboard.down('ArrowUp')
 await guest.evaluate(()=>{step(0);window.pump=setInterval(()=>step(.016,false),16)})
 await host.waitForFunction(()=>link.read(1)===1)
 const advance=async count=>host.evaluate(async n=>{
  for(let i=0;i<n&&!data.out.length;i++){
   const last=data.messages,t0=performance.now();step(1/12,false)
   while(data.messages===last){if(performance.now()-t0>5000)throw Error('Ei vastausta');await new Promise(r=>setTimeout(r,3))}
   if(link.read(1)===1)data.maxV=Math.max(data.maxV??0,data.last[20])
  }
  step(0)
  return {tick:data.last[0],frame:readFrame(data.last),packets:data.frames.length,out:data.out,workers:data.workers,v:data.maxV}
 },count)
 async function sync(tick){
  await guest.waitForFunction(t=>link.latest()?.[0]===t,tick)
  return guest.evaluate(()=>{
   for(let i=0;i<10;i++)step(1/60,false);step(0)
   const state=readFrame(link.latest()),cars=scene.children.filter(g=>g.userData.kind)
   return {frame:state,workers:data.workers,out:data.out,hasInputs:data.inputs.some(a=>a.keys===1),
    wheelCount:scene.children.filter(m=>m.name.startsWith('Wheel_')).length,
    hud:document.querySelector('aside').innerText,
    error:Math.max(...cars.map((car,i)=>car.position.distanceTo(state.cars[i])))}
  })
 }
 const drive=await advance(51),live=await sync(drive.tick)
 assert.equal(drive.workers,1);assert.equal(live.workers,0);assert(live.hasInputs);assert(live.error<.01)
 assert(drive.packets>=51&&drive.packets<=53);assert(drive.v>20)
 await guest.screenshot({path:'qa/derby3-fast.jpg',quality:94})
 // Askella yksittäinen julkaisu vieraan 60 Hz:n ruuduiksi ilman ennustusta.
 await guest.evaluate(()=>clearInterval(window.pump))
 const next=await advance(1);await guest.waitForFunction(t=>link.latest()?.[0]===t,next.tick)
 const steps=await guest.evaluate(()=>{
  const car=scene.children.filter(g=>g.userData.kind)[1]
  return Array.from({length:6},()=>{step(1/60,false);return car.position.x})
 })
 assert(new Set(steps).size>=5);assert(Math.abs(steps.at(-1)-next.frame.cars[1].x)<.001)
 await guest.evaluate(()=>{window.pump=setInterval(()=>step(.016,false),16)})
 const hit=await advance(14),rendered=await sync(hit.tick),driver=hit.frame.cars[1]
 assert(driver.hp<100&&driver.score>0&&driver.lost&&driver.wheels.length)
 assert.equal(rendererCount(hit.frame),rendered.wheelCount)
 assert.equal(rendered.frame.cars[1].lost,driver.lost);assert(rendered.error<.01)
 assert(rendered.hud.includes(`${driver.score} p`)&&rendered.hud.includes(`${driver.hp}/100`))
 await guest.screenshot({path:'qa/derby3-impact.jpg',quality:94})
 console.log('WebRTC, vieraan huippu km/h',hit.v*3.6,'väliruudut',steps,'HUD',rendered.hud,'irti',rendered.wheelCount)
 // Sama kamera ja urakartta: vain parallaksisyvyys pois, ei pohjavärin muutosta.
 const relief=await guest.evaluate(()=>{
  const floor=scene.getObjectByName('Sorakuoppa'),m=floor.material,gl=renderer.getContext()
  function pixels(){
   renderer.render(scene,camera)
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,rgb=new Uint8Array(w*h*4)
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgb);return rgb
  }
  const live=pixels(),scale=renderer.properties.get(m).uniforms.rutScale.value,depth=scale.x
  scale.x=0
  const flat=pixels();scale.x=depth
  const again=pixels();let count=0,repeat=0
  for(let n=0;n<live.length;n+=4){if(Math.abs(live[n]-flat[n])>4)count++;if(live[n]!==again[n])repeat++}
  return {count,repeat}
 })
 console.log('Parallaksi, muuttuneet pikselit ja palautus',relief);assert(relief.count>100&&relief.repeat===0)
 await guest.keyboard.up('ArrowUp');await guest.keyboard.down('r');await guest.keyboard.down('Space')
 await host.waitForFunction(()=>link.read(1)===48)
 let r=hit
 for(let n=0;n<10&&r.frame.cars[1].epoch===1;n++)r=await advance(6)
 assert(r.frame.cars[1].epoch>1);const after=await sync(r.tick);assert(after.error<.01)
 assert(r.frame.cars[1].lost&driver.lost);assert(r.frame.cars[1].hp<=driver.hp)
 await guest.screenshot({path:'qa/derby3-reset.jpg',quality:94})
 await guest.keyboard.up('r');await guest.keyboard.up('Space');await guest.keyboard.down('ArrowUp')
 await host.waitForFunction(()=>link.read(1)===1)
 const result=await advance(1100);await guest.waitForFunction(()=>data.out.length)
 const final=await sync(result.tick)
 assert.equal(result.out.length,1);assert.deepEqual(final.out,result.out)
 result.out[0].forEach((row,i)=>{assert.equal(row.points,final.frame.cars[i].score);assert(row.detail.includes(`${row.points} p`))})
 console.log('Palautus',after.hud,'tulokset',result.out[0])
 await Promise.all([host,guest].map(p=>p.evaluate(()=>{clearInterval(window.pump);game.dispose();release(scene);pc.close();renderer.dispose()})))
 assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
function rendererCount(frame){return frame.cars.reduce((sum,c)=>sum+c.wheels.length,0)}
