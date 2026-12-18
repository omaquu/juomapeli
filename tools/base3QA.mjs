import {createServer} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const port=5518
const vite=await createServer({cacheDir:'node_modules/.vite5518',server:{port,host:'127.0.0.1',strictPort:true,hmr:false,watch:null}})
await vite.listen()
let browser
try{
  browser=await chromium.launch({channel:'chromium',args:['--enable-gpu']})
  const page=await browser.newPage({viewport:{width:980,height:940}})
  const errors=[],req=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text()); if(m.type()!=='debug')console.log(m.text().slice(-800))})
  page.on('request',q=>{if(q.url().includes('.glb'))req.push(q.url())})
  await page.goto('http://127.0.0.1:5518/base3.html');await page.waitForFunction(()=>window.study!==undefined,null,{timeout:15000})
  const out='qa/base3/'; await mkdir(out,{recursive:true})
  const shot=async n=>page.screenshot({path:out+n+'.png'})
  const metrics=await page.evaluate(()=>{
    const {head,T,r}=study, parts={}
    head.traverse(m=>{if(!m.isMesh)return
      const g=m.geometry, p=g.attributes.position
      if(!Object.values(g.attributes).every(a=>a.array.every(Number.isFinite)))throw Error('Ei-luku geometriassa')
      const box=new T.Box3().setFromObject(m),ctr=box.getCenter(new T.Vector3())
      let chin=1;for(let i=0;i<p.count;i++)if(p.getZ(i)>0)chin=Math.min(chin,p.getY(i))
      parts[m.name]={center:ctr.toArray(),chin,max:box.max.toArray(),vertices:p.count}
    })
    const {calls,triangles}=r.info.render
    return {parts,calls,triangles,gl:r.getContext().getError()}
  })
  console.log(metrics)
  const {parts:{Head,Eye_L,Eye_R}}=metrics
  assert(Math.abs(Head.max[1]-Head.chin-.25)<1e-6)
  assert(Eye_L.center.every((v,i)=>Math.abs(v+Eye_R.center[i])<1e-6));assert.equal(metrics.gl,0)
  assert(metrics.calls<=8 && metrics.triangles<150000)
  assert.equal(Head.vertices,23489);assert.equal(Eye_L.vertices,2583);assert.equal(Eye_R.vertices,2583)
  assert.deepEqual(Object.keys(metrics.parts).sort(),['Head','Eye_L','Eye_R','Ripset','Huurre','Kulta','Sininen'].sort())
  assert.equal(req.length,1);assert(req[0].endsWith('/portrait3/Aava.glb'))
  await shot('Aava')
  // Clean cover frame: same head and scene, no UI or retouching.
  await page.evaluate(()=>{study.head.rotation.z=.078;study.render()})
  await page.screenshot({path:out+'portrait.png',clip:{x:80,y:0,width:820,height:940},style:'nav,header{display:none}'})
  await page.evaluate(()=>{study.head.rotation.z=0;study.render()})
  const click=id=>page.click('#'+id)
  await click('front');await shot('front');await click('close');await shot('detail')
  await click('side');await shot('right');await click('side');await shot('left');await click('light');await shot('light')
  await click('front');await page.mouse.move(640,500);await page.mouse.down();await page.mouse.move(380,485,{steps:6});await page.mouse.up()
  assert((await page.evaluate(()=>study.yaw))>1.3);await shot('profile')
  await page.mouse.down();await page.mouse.move(114,500,{steps:6});await page.mouse.up();await shot('back')
  await click('front');await page.setViewportSize({width:390,height:844});await page.waitForTimeout(100);await shot('phone')
  assert.deepEqual(errors,[]);await writeFile(out+'metrics.json',JSON.stringify({metrics,errors,req},null,2))
} finally {await browser?.close();await vite.close()}