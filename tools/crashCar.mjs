import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const server=await createServer({server:{port:5425,host:'127.0.0.1',strictPort:true,hmr:false,watch:null},cacheDir:'node_modules/.vite5425',optimizeDeps:{include:['three','@dimforge/rapier3d-compat']}})
let browser
const errors=[]
try{
 await server.listen()
 browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 async function open(query){
  const p=await browser.newPage({viewport:{width:1152,height:648}})
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-1200))}})
  await p.addInitScript(()=>{
   window.tones=0;const start=OscillatorNode.prototype.start
   OscillatorNode.prototype.start=function(...args){window.tones++;return start.apply(this,args)}
  })
  await p.goto('http://127.0.0.1:5425/crashCar.html?test&'+query)
  await p.waitForFunction(()=>window.game,null,{timeout:8000})
  await p.evaluate(()=>step(0))
  return p
 }
 const advance=(p,n)=>p.evaluate(async n=>{
  const wait=async prev=>{const t=performance.now();while(data.messages===prev){if(performance.now()-t>8000)throw Error('Worker ei vastaa');await new Promise(r=>setTimeout(r,3))}}
  if(!data.messages)await wait(0)
  for(let i=0;i<n&&!scores.length&&!data.out.length;i++){
   const prev=data.messages;step(.1,false);await wait(prev)
  }
  step(0)
  return {state:data.last,hp:data.hp,scores,out:data.out,workers:data.workers,tri:renderer.info.render.triangles,calls:renderer.info.render.calls}
 },n)
 const snap=(p,name)=>p.screenshot({path:`qa/crashCar-${name}.jpg`,quality:92})
 const solo=await open('')
 await solo.keyboard.down('w')
 const a=await advance(solo,9);assert.equal(a.workers,1);assert(a.tri>5000);assert(a.calls<130);await snap(solo,'start')
 const before=await solo.evaluate(()=>Array.from(scene.getObjectByName('Chassis').geometry.attributes.position.array))
 const b=await advance(solo,28);assert(b.state[3]<a.state[3]-5);await snap(solo,'drive')
 const hit=await advance(solo,24);assert(hit.hp<1);await snap(solo,'hit')
 const dent=await solo.evaluate(before=>Math.max(...scene.getObjectByName('Chassis').geometry.attributes.position.array.map((x,i)=>Math.abs(x-before[i]))),before)
 assert(dent>.04);assert(await solo.evaluate(()=>window.tones>=2));console.log('dent (m)',dent)
 await solo.keyboard.down('a');const c=await advance(solo,12);assert(c.state[6]>.5);await solo.keyboard.up('a')
 const result=await advance(solo,960);assert.equal(result.scores.length,1);assert(result.scores[0][0]>=0)
 console.log('solo',result.scores,'draw',a.calls,a.tri,'hp',hit.hp)
 await solo.evaluate(()=>{step(.1);game.dispose();release(scene)});await solo.close()
 const [host,guest]=await Promise.all([open('i=0&custom&weather=rain'),open('i=1&custom&weather=rain')])
 await guest.keyboard.down('ArrowUp');await guest.keyboard.down('ArrowRight')
 const mask=await guest.evaluate(()=>{step(.1);return data.inputs.at(-1)})
 assert.equal(mask.keys,9);await host.evaluate(m=>link.accept(names[1],m),mask)
 const initial=await advance(host,35);assert(initial.state[21]<-.5);assert.equal(initial.workers,1)
 const sync=async()=>{
  const frames=await host.evaluate(()=>data.frames.splice(0))
  assert(frames.every(s=>s.state?.length<=21848||s.scores?.length===2))
  const g=await guest.evaluate(s=>{for(const v of s)link.accept(names[0],v);for(let i=0;i<30;i++)step(.016,false);step(0);return {workers:data.workers,hp:data.hp,out:data.out,scores,frames:data.frames,state:link.latest()}},frames)
  assert.equal(g.workers,0);assert(!g.scores.length&&!g.frames.length);assert.equal(g.hp,g.state[24]/100);assert.equal(g.state.length,91);assert.deepEqual(g.out,frames.filter(v=>v.scores).map(v=>v.scores))
  return frames.length
 }
 const packets=await sync();assert(packets>=34&&packets<=54);await snap(guest,'guest')
 await host.keyboard.down('w');await guest.keyboard.up('ArrowRight')
 const throttle=await guest.evaluate(()=>{step(.1);return data.inputs.at(-1)})
 assert.equal(throttle.keys,1);await host.evaluate(m=>link.accept(names[1],m),throttle)
 const end=await advance(host,960);assert.equal(end.out.length,1);assert.equal(end.out[0].length,2);assert.equal(end.scores.length,0)
 await sync();console.log('link',end.out,'packets per 3.5 s',packets)
 await Promise.all([host,guest].map(p=>p.evaluate(()=>{game.dispose();release(scene)})));assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
