import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const server=await createServer({cacheDir:'node_modules/.vite5422',server:{host:'127.0.0.1',port:5422,strictPort:true,hmr:false,watch:null}})
await server.listen();await mkdir('qa/trail',{recursive:true})
let browser
try{
 browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1120,height:930}}),errors=[]
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text().slice(0,1200));if(m.type()==='error')errors.push(m.text())})
 page.on('pageerror',e=>{errors.push(e.message);console.log(e)})
 await page.goto('http://127.0.0.1:5422/tools/trail.html');await page.waitForFunction(()=>window.make,null,{timeout:15000})
 for(const [view,season] of [['lake','summer'],['forest','autumn'],['fell','winter'],['meadow','spring']]){
  const info=await page.evaluate(([v,s])=>window.make(v,s),[view,season]);console.log(view,season,info.preview)
  assert.equal(info.props.length,6);assert(info.preview.includes('Saviharjanteet'));assert(info.preview.includes('Kisametsä'))
  await page.locator('#edit').screenshot({path:`qa/trail/${view}-preview.png`})
  if(view==='lake')for(const kind of ['rock','tires'])for(const angle of [0,90,180,270]){
   await page.evaluate(([k,a])=>window.orbit(k,a),[kind,angle]);await page.locator('#main').screenshot({path:`qa/trail/${kind}-${angle}.png`})
  }
  for(const name of view==='lake'?['hero','mud','wide','kit','side','rear','other','end']:['wide']){
   console.log(name,await page.evaluate(n=>window.shot(n),name))
   await page.locator('#main').screenshot({path:`qa/trail/${view}-${name}.png`})
  }
 }
 const live=await page.evaluate(()=>window.live());console.log('Stage',live);assert.equal(live[0],1);assert(live[2]>0)
 await page.locator('#game').screenshot({path:'qa/trail/stage.png'})
 assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
