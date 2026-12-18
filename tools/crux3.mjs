// Chromium, actual race HUD, keyboard/pointer and 60 Hz worker. No build.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:5516,strictPort:true,hmr:false,watch:null},cacheDir:'node_modules/.vite5516',optimizeDeps:{entries:['qa/beat.html']}})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chromium'})
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  await page.goto('http://127.0.0.1:5516/qa/beat.html')
  await page.waitForFunction(()=>window.client?.frame)
  page.setDefaultTimeout(7500)
  const wait=(fn,arg)=>page.waitForFunction(fn,arg)
  const evaluate=(fn,arg)=>page.evaluate(fn,arg)
  async function race(kinds,mode,rider=false){
    await evaluate(([k,m,r])=>{reset(k,m,r);window.playing=true},[kinds,mode,rider])
    await wait(()=>client.frame?.pose.time>.13)
  }
  const pos=()=>evaluate(()=>document.querySelector('#gauge i').getBoundingClientRect().x)
  await race([7],'beer')
  assert(await page.locator('#gauge').isVisible(),'persistent beer balance')
  await page.mouse.move(580,360);await page.waitForTimeout(100)
  const start=await pos()
  await page.mouse.move(678,360);await wait(()=>client.frame.pose.balance>.28)
  await wait(()=>/vasemmalle/i.test(document.querySelector('#stats').innerText))
  assert((await pos())-start>25)
  await page.mouse.move(575,360);await wait(()=>Math.abs(client.frame.pose.balance)<.13)
  await page.mouse.move(480,360);await wait(()=>/oikealle/i.test(document.querySelector('#stats').innerText))
  await page.mouse.move(570,360);await wait(()=>Math.abs(client.frame.pose.balance)<.16)
  console.log('PASS continuous balance and both mouse directions')
  await page.keyboard.down('w');await page.keyboard.down('e')
  await wait(()=>client.frame.pose.climbing)
  await page.keyboard.up('e')
  for(const [width,height] of [[1280,720],[2560,1080],[320,640],[640,320],[390,844]]){
    await page.setViewportSize({width,height})
    const layout=await evaluate(()=>{
      const panel=document.querySelector('#raceBeat'), b=panel.getBoundingClientRect()
      const overlap=['#help','#talk','#yield','#prompt','#stats'].filter(id=>{
        const a=document.querySelector(id).getBoundingClientRect()
        return a.width&&a.right>b.left&&a.left<b.right&&a.top<b.bottom&&a.bottom>b.top
      })
      const g=document.querySelector('#gauge').getBoundingClientRect()
      return {overlap,inside:g.width>=190&&g.right<=innerWidth&&b.width>200&&b.left>=0 && b.right<=innerWidth && b.bottom<=innerHeight && b.top>=0 && panel.scrollWidth<=panel.clientWidth+1}
    })
    await page.screenshot({path:`qa/crux3-${width}.png`})
    assert.deepEqual(layout,{overlap:[],inside:true},String(width)+JSON.stringify(layout))
  }
  await page.setViewportSize({width:1280,height:720})
  const ready=async key=>{
    await wait(key=>{const b=client.frame?.pose.beat;return b?.key===key&&!b.feedback&&b.phase>.37&&b.phase<.52&&document.querySelector('#raceBeat').dataset.state==='now'},key)
  }
  await ready('A');await page.keyboard.press('d')
  await wait(()=>client.frame.pose.beat.feedback==='Väärä näppäin')
  await ready('A');await page.keyboard.down('a');await wait(()=>client.frame.pose.climbing.step===1)
  await ready('D');await wait(()=>client.frame.pose.beat.feedback.includes('lipesi'))
  await page.keyboard.up('a');await wait(()=>client.frame.pose.y<.1)
  assert.equal(await evaluate(()=>client.frame.pose.climbing.step),0)
  console.log('PASS held E, wrong key, held A, loss and retry')
  async function climb(sequence){
    await evaluate(()=>{
      window.trace=[];window.peak=0
      client.worker.addEventListener('message',({data:{frame:{pose:p}}})=>{
        peak=Math.max(peak,p.y)
        if(p.climbing?.step && p.beat?.combo && p.beat.feedback)trace[p.climbing.step-1]=p.beat.key
      })
    })
    // React anew to the published grip after a late input instead of
    // assuming the CDP round trip will always fit inside the window.
    for(let i=0;i<sequence.length+12;i++){
      const {step,key}=await (await wait(()=>{
        const p=client.frame.pose,b=p.beat
        if(p.z < -9.1 || p.climbing?.step===p.climbing?.total && p.climbing)return {step:-1}
        if(p.climbing && !b.feedback && b.phase>=.5-b.window && b.phase<.52 && document.querySelector('#raceBeat').dataset.state==='now')
          return {step:p.climbing.step,key:b.key}
      })).jsonValue()
      if(step===-1)break
      assert.equal(key,sequence[step])
      await page.keyboard.press(key==='Space'?'Space':key.toLowerCase())
      if(key==='Space')await page.screenshot({path:`qa/crux3-leap-${sequence.length}.png`})
      await wait(step=>client.frame.pose.climbing?.step!==step||client.frame.pose.beat?.feedback,step)
    }
    await wait(()=>client.frame.pose.finished)
    assert.deepEqual(await evaluate(()=>trace),sequence)
    assert(await evaluate(()=>peak)>(sequence.length===8?3:1.4))
    await page.keyboard.up('w')
    assert(!(await page.locator('#raceBeat').isVisible()))
    const score=await evaluate(async()=>{
      const {Festival}=await import('/src/festival/Festival.ts')
      const p=client.frame.pose, sent=[]
      const event={race:net.race,active:true,mini:false,net,submit:(points,detail)=>sent.push({points,detail})}
      Festival.prototype.raceUpdate.call(event,client.frame,new Map(),hud.course.checks)
      return {time:p.time,broken:p.broken,sent}
    })
    assert.equal(score.sent.length,1)
    assert.equal(score.sent[0].points,10000000-Math.round(100*(score.time+2*score.broken)))
    console.log('PASS keyboard, launch, finish and score',score)
    return score
  }
  assert.equal((await climb([...('ADADADA'),'Space'])).broken,0)
  await race([3],'paper');await page.keyboard.down('w');await page.keyboard.down('f')
  await wait(()=>client.frame.pose.down);await page.keyboard.up('f');await page.keyboard.up('w')
  for(let i=0;i<5;i++)await page.keyboard.press('r')
  await wait(()=>!client.frame.pose.down);await page.keyboard.down('w')
  const score=await climb(['A','D','A','Space']);assert(score.broken>=2)
  await race([2,4],'bags');await page.keyboard.down('w')
  for(const key of ['A','D']){
    await ready(key);await page.keyboard.press(key.toLowerCase())
    await wait(key=>client.frame.pose.beat?.key===key&&client.frame.pose.beat.feedback==='Osui!',key)
  }
  await wait(()=>client.frame.pose.z < -19)
  await page.keyboard.down('c');await ready('Space');await page.keyboard.press('Space')
  await wait(()=>client.frame.pose.crawl&&client.frame.pose.speed>3.5&&client.frame.pose.beat?.feedback==='Osui!')
  await wait(()=>client.frame.pose.z < -28.35);await page.keyboard.up('c')
  await wait(()=>client.frame.pose.finished);await page.keyboard.up('w')
  console.log('PASS groceries, A/D stairs, W+C plus Space slide')
  await race([3],'coop',true);await page.keyboard.down('w');await wait(()=>client.frame.pose.climbing)
  assert(!(await page.locator('#raceBeat').isVisible()));assert(await page.locator('#gauge').isVisible())
  assert.match(await page.locator('#prompt').innerText(),/mittari/)
  assert.deepEqual(errors,[]);console.log('PASS co-op passenger, no page/console errors')
} finally {await browser?.close();await server.close()}
