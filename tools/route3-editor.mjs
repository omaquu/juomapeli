import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const server=await createServer({cacheDir:'node_modules/.vite5514',server:{host:'127.0.0.1',port:5514,strictPort:true,hmr:false,watch:null},optimizeDeps:{entries:['tools/map3.html']}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'chromium',args:['--enable-gpu']})
 const page=await browser.newPage({viewport:{width:1366,height:810},hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 page.setDefaultTimeout(7500)
 const click=id=>page.click('#'+id),code=()=>page.inputValue('#mcode'),plan=()=>page.evaluate(()=>decode(document.querySelector('#mcode').value))
 const snap=async name=>{await page.waitForTimeout(330);await page.screenshot({path:`qa/route3-${name}.png`})}
 const drag=async(i,offset,j=i)=>{
  const box=await page.locator('#mapCanvas .upper-canvas').boundingBox()
  const [x,y,a,b]=await page.evaluate(([i,j,offset])=>{const m=wall.editor.map,g=m.c.getObjects().filter(o=>o.type==='group');return [g[i].left,g[i].top,g[j].left,m.h*.52+offset*m.unit]},[i,j,offset])
  await page.mouse.move(box.x+x,box.y+y);await page.mouse.down();await page.mouse.move(box.x+a,box.y+b,{steps:10});await page.mouse.up();await page.waitForTimeout(180)
 }
 await page.goto('http://127.0.0.1:5514/tools/map3.html')
 await click('maps');await click('wedit');await snap('default')
 assert.equal(await page.locator('#mbends button').count(),4,'turn controls')
 const base=await code()
 await drag(0,-26,3);assert.equal((await plan()).parts[3].id,1);await click('undoMap');assert.equal(await code(),base)
 await click('mx');await click('wnew');await click('mmove')
 const start=await code()
 await click('mbendL');assert((await plan()).parts[0].offset<=-16);await click('undoMap');assert.equal(await code(),start)
 await click('mbendR');assert((await plan()).parts[0].offset>=16);await click('mstraight');assert.equal(await code(),start)
 await click('mbendS');const s=await plan();assert(s.parts[0].offset*s.parts[1].offset<0)
 const afterS=await code();await click('undoMap');assert.equal(await code(),start);await click('redoMap');assert.equal(await code(),afterS)
 await drag(2,-28);const d=await plan();assert(Math.abs(d.parts[2].offset+28)<=1);await click('undoMap');assert.equal(await code(),afterS);await click('redoMap')
 await click('mpaint');await drag(0,30,4);assert((await plan()).parts[4].offset>15);await click('undoMap')
 await page.selectOption('#mlist','2');await page.getByRole('button',{name:'+ Kallio'}).click();assert.equal((await plan()).parts[3].kind,7)
 await click('mbendR');await click('mfit');await snap('mountain')
 await page.locator('#msections button').first().click();await click('brush-bale');const field=await page.locator('#mfield').boundingBox();await page.touchscreen.tap(field.x+field.width*.36,field.y+field.height*.55);assert.equal((await plan()).dots.length,1);await snap('detail')
 const side=await page.evaluate(()=>{const pad=wall.editor.pad;return [pad.project(23,200),pad.project(23+(pad.node.clientWidth-46)*.6,200)]});assert(Math.abs(side[0].x-side[1].x-(-5))<.11,'section and world offsets must match')
 await click('mback')
 const edited=await code();await click('pinMap');assert.equal(await page.evaluate(()=>sent),edited)
 await page.reload();await click('maps');await click('wresume');assert.equal(await code(),edited)
 await page.setViewportSize({width:390,height:844});await snap('phone');await page.tap('#mbendR');assert.notEqual(await code(),edited);await click('undoMap');assert.equal(await code(),edited)
 await click('testMap');const trial=await page.evaluate(()=>window.trial.map);assert.equal(trial,edited)
 await writeFile('qa/route3-replay.txt',trial)
 const mesh=await page.evaluate(async () => (await import('/tools/route3-world.js')).survey())
 await writeFile('qa/route3-world.png',Buffer.from(mesh.image.split(',')[1],'base64'))
 assert.deepEqual(mesh.misses,[]); console.log('Production 3D matched road edges:',mesh.edges)
 if(process.env.FULL){
   const worker = await page.evaluate(async () => {
    const [{PhysicsClient},{track},{bot},{center}]=await Promise.all([
      import('/src/core/PhysicsClient.ts'),import('/src/world/TrackPlan.ts'),import('/src/modes/Bot.ts'),import('/src/world/CheckpointSystem.ts')])
    const plan=decode(window.trial.map),course=track(plan.seed,plan),cpu=new PhysicsClient()
    let max=0,peak=0
    try{
      cpu.reset({mode:'solo',spawnX:1.08,course,eliminate:true})
      const start=performance.now()
      while(performance.now()-start<55000){
        const q=cpu.frame?.pose
        if(q){
          max=Math.max(max,Math.abs(q.x-center(course,-q.z)));peak=Math.max(peak,q.y)
          if(q.finished||q.out)break
          cpu.input(bot(q,course))
        }
        await new Promise(resolve=>setTimeout(resolve,70))
      }
      return {time:cpu.frame?.pose.time,finished:cpu.frame?.pose.finished,max,peak}
    } finally {cpu.dispose()}
   })
   console.log('Worker', worker);assert(worker.finished&&worker.max<3.7&&worker.peak>=3)
 }
 assert.deepEqual(errors,[]);console.log('PASS mouse + touch, L/R/S, draw, drag/reorder, undo/redo, crag, prop, share, reload and trial',trial)
} finally {await browser?.close();await server.close()}
