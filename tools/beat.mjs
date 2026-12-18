// node tools/beat.mjs — own isolated Vite server and actual Rapier worker.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:5423,strictPort:true,hmr:false,watch:null},cacheDir:'node_modules/.vite5423',optimizeDeps:{entries:['qa/beat.html']}})
let browser
try {
  await server.listen()
  browser=await chromium.launch({channel:'chromium'})
  const page=await browser.newPage({viewport:{width:1280,height:720}}), errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  await page.goto('http://127.0.0.1:5423/qa/beat.html')
  page.setDefaultTimeout(11000)
  await page.waitForFunction(()=>window.client?.frame)
  const sample=()=>page.evaluate(()=>input.read(true))
  await page.keyboard.down('w');assert.equal((await sample()).tap,'W')
  await page.keyboard.down('w');assert(!(await sample()).tap)
  await page.keyboard.up('w');await page.keyboard.press('w');assert.equal((await sample()).tap,'W')
  await page.mouse.move(520,360);await sample();await page.mouse.move(560,360)
  const dx=(await sample()).mouse;assert(dx>0 && dx<=1);assert(!(await sample()).mouse)
  await page.mouse.down();await page.mouse.move(575,362);await page.mouse.up();assert(!(await sample()).mouse)
  await page.keyboard.press('a');await page.evaluate(()=>input.clear());assert(!(await sample()).tap)
  console.log('PASS key edges, mouse displacement and camera drag')
  await page.evaluate(()=>{client.input({...input.read(true),mouse:.35});client.input({...input.read(true),mouse:.25});client.input(input.read(true))})
  await page.waitForTimeout(140)
  const lean=await page.evaluate(()=>client.frame.pose.balance)
  assert(lean>.18 && lean<.32,`one worker mouse delta: ${lean}`)
  await page.evaluate(()=>{window.playing=true})
  await page.keyboard.down('w')
  await page.waitForFunction(()=>client.frame.pose.beat?.key==='W')
  assert(await page.locator('#raceBeat').isVisible(),'visible timing cue')
  await page.waitForFunction(()=>document.querySelector('#raceBeat').dataset.state==='now')
  assert.match(await page.locator('#raceBeat').innerText(),/vapauta W/i)
  assert.doesNotMatch(await page.locator('#raceBeat').innerText(),/Paina nyt!/,'held W needs a fresh edge')
  for(const [width,height] of [[1280,720],[2560,1080],[320,640],[640,320],[390,844]]){
    await page.setViewportSize({width,height})
    const layout=await page.evaluate(()=>{
      const panel=document.querySelector('#raceBeat'), b=panel.getBoundingClientRect()
      const overlap=['#help','#talk','#yield','#prompt','#stats'].filter(id=>{
        const a=document.querySelector(id).getBoundingClientRect()
        return a.width&&a.right>b.left&&a.left<b.right&&a.top<b.bottom&&a.bottom>b.top
      })
      return {overlap,inside:b.left>=0 && b.right<=innerWidth && b.bottom<=innerHeight && b.top>=0 && panel.scrollWidth<=panel.clientWidth+1}
    })
    assert.deepEqual(layout,{overlap:[],inside:true})
    await page.screenshot({path:`qa/beat-${width}.png`})
  }
  await page.setViewportSize({width:1280,height:720})
  await page.keyboard.up('w')
  const beat=async label=>{
    await page.waitForFunction(label=>{
      const b=client.frame?.pose.beat
      return label==='Muta'&&!client.frame.pose.mud || b?.label.startsWith(label)&&!b.feedback&&b.phase>=.41&&b.phase<=.52
    },label)
    const key=await page.evaluate(()=>client.frame.pose.beat?.key.toLowerCase())
    if (!key) return
    await page.keyboard.press(key==='space'?'Space':key)
    await page.waitForFunction(()=>!client.frame.pose.beat || ['Osui!','Ponnistus!'].includes(client.frame.pose.beat.feedback))
    return key
  }
  const taps=[]
  while(await page.evaluate(()=>client.frame.pose.mud)){
    const key=await beat('Muta')
    if (!key) break
    taps.push(key)

    assert(taps.length<6)
  }
  await page.keyboard.down('w')
  for(let i=0;i<4;i++)taps.push(await beat('Seinä'))
  taps.push(await beat('Jää'));taps.push(await beat('Jää'))
  await page.waitForFunction(()=>client.frame.pose.finished)
  await page.keyboard.up('w');assert.match(taps.join(''),/^w{2,5}adaspace[ad]{2}$/)
  assert(!(await page.locator('#raceBeat').isVisible()))
  console.log('PASS viewport sweeps, real keyboard and worker, finish',taps)
  await page.evaluate(()=>reset([0],'coop',true))
  await page.keyboard.down('w')
  await page.waitForFunction(()=>client.frame?.pose.beat?.key==='W')
  assert(!(await page.locator('#raceBeat').isVisible()))
  assert.match(await page.locator('#help').innerText(),/Hiiri/)
  assert.match(await page.locator('#prompt').innerText(),/mittari/)
  for(const [width,height] of [[320,640],[640,320]]){
    await page.setViewportSize({width,height})
    const [prompt,help]=await Promise.all(['#prompt','#help'].map(s=>page.locator(s).boundingBox()))
    assert(!help||prompt.y+prompt.height<=help.y, 'passenger prompt and help overlap')
  }
  await page.setViewportSize({width:1280,height:720})
  await page.keyboard.up('w')
  await page.evaluate(()=>reset([6],'solo'))
  await page.waitForFunction(()=>client.frame?.pose.time>.15)
  await page.keyboard.down('w')
  await page.waitForFunction(()=>client.frame.pose.speed>3)
  await page.mouse.move(715,360)
  await page.waitForFunction(()=>client.frame.pose.balance>.25)
  await page.mouse.move(868,360)
  await page.waitForFunction(()=>client.frame.pose.balance>.65)
  await page.mouse.move(1010,360)
  await page.waitForFunction(()=>client.frame.pose.down)
  await page.keyboard.up('w')
  for(let i=0;i<5;i++)await page.keyboard.press('r')
  await page.waitForFunction(()=>client.frame.pose.remount>.1)
  assert.match(await page.locator('#prompt').innerText(),/selkään/)
  await page.waitForFunction(()=>client.frame.pose.remount===undefined)
  console.log('PASS passenger HUD, mouse fall and keyboard recovery')
  assert.deepEqual(errors,[])
} finally {await browser?.close();await server.close()}
