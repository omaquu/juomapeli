import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']})
const page=await browser.newPage({viewport:{width:1180,height:740}}),errors=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());if(errors.length<3)console.error(m.text().slice(-1800))}})
try{
 await page.goto((process.env.EXPOSE_URL??'http://127.0.0.1:5416')+'/tools/expose.html')
 await page.waitForFunction(()=>window.shots!==undefined,null,{timeout:30000})
 const stats={}
 for(const name of ['dry','soaked','rain','flow','clear','dust','snow','side','back','mud','crawl','moving','wash','actorsOnly','race','dispose','cleanup']){
  const result=stats[name]=await page.evaluate(n=>window.shots[n](),name)
  if(result)console.log(name,result)
  assert.equal(errors.length,0)
  if(!['cleanup','dispose','actorsOnly'].includes(name))await page.screenshot({path:`qa/expose-${name}.png`})
 }
 const {dry,soaked,rain,flow,clear,dust,snow,mud,crawl,race,dispose,cleanup}=stats
 assert.ok(soaked.own>2000&&soaked.other===0&&rain.wet>5000&&flow.motion>100)
 assert.ok(clear.dry===0&&snow.snow>dust.dust&&dust.dust>0&&mud.mud>500&&crawl.more>500)
 assert.deepEqual(clear,{...dry.baseline,dry:0})
 assert.deepEqual(stats.actorsOnly,dry.lighting)
 assert.ok(race.visible>200&&race.motion>200&&race.rewind===0&&race.hidden)
 assert.deepEqual(dispose,race.before)
 assert.deepEqual(cleanup,dry.lighting);assert.equal(cleanup.error,0)
}finally{await browser.close()}
