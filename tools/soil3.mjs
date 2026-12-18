import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const out='qa/soil3'
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,cacheDir:'node_modules/.vite5515',server:{host:'127.0.0.1',port:5515,strictPort:true,watch:null,hmr:false}})
await server.listen()
let browser
try {
 browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']})
 const page=await browser.newPage({viewport:{width:1024,height:576}}),errors=[],warnings=[]
 page.on('console',m=>{if(['warning','error'].includes(m.type())){console.log(m.text());(m.type()==='warning'?warnings:errors).push(m.text())}})
 page.on('pageerror',m=>{console.log(m);errors.push(String(m))})
 await page.goto('http://127.0.0.1:5515/tools/soil3.html')
 await page.waitForFunction(()=>window.testReady,null,{timeout:15000})
 await page.keyboard.down('w')
 const live=await page.evaluate(()=>real());console.log(live)
 await page.keyboard.up('w')
 const report=await page.evaluate(()=>run())
 console.log(report)
 for(const name of ['sand','mud','clay','hill','wall','crag','slope','bend']){
   await page.evaluate(n=>shot(n),name)
   await page.screenshot({path:`${out}/${name}.png`})
 }
 const stats=await page.evaluate(()=>testMemory());console.log(stats)
 const lake=await page.evaluate(()=>lake());console.log(lake)
 await page.screenshot({path:`${out}/lake.png`})
 assert(live.sand>=5&&live.mud>=3&&live.d>20&&lake.error<.0005)
 assert(report.sand>1000&&report.mud>1000&&report.parallax>200&&report.mudParallax>200&&report.wind>100)
 assert(report.grass>4000&&report.grips===192&&report.handles===32&&report.bendVertices>20&&report.maxError<.0005)
 assert(report.replay===0&&report.skip===0&&report.isolated)
 assert(stats.disposed.every(v=>v.textures===stats.disposed[0].textures&&v.geometries===stats.disposed[0].geometries))
 assert.deepEqual(errors,[])
 assert(warnings.every(w=>w.includes('warning X4000: use of potentially uninitialized variable (f_ApplyFXAA)')))
 await writeFile(`${out}/metrics.json`,JSON.stringify({report,stats,live,lake,errors,warnings},null,2))
} finally {await browser?.close();await server.close()}
