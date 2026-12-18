import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']})
const p=await browser.newPage({viewport:{width:1120,height:630}})
const errors=[]
p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-2400))}})
p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
const long=process.argv.includes('long')
try {
 await p.goto((process.env.RAIN_URL??'http://127.0.0.1:5355')+'/rain.html'+(long?'?long':''))
 await p.waitForFunction(()=>window.testRain!==undefined,null,{timeout:15000})
 const shot=async(name,type,t=2)=>{
   const s=await p.evaluate(args=>testRain(...args),[name,type,t]);console.log(name,type,s)
   assert.equal(s.error,0);assert.equal(s.wet,['storm','rain'].includes(type))
   await p.screenshot({path:`qa/rain-${long?'long-':''}${name}-${type}.jpg`,quality:94});return s
 }
 await shot('mud','clear')
 const normal=await shot('gravel','rain'),heavy=await shot('gravel','storm')
 assert.ok(heavy.drops>normal.drops)
 if(!long){
  const contact=await p.evaluate(()=>checkDrops());console.log(contact)
  assert.deepEqual(contact.before.slice(0,3),contact.after.slice(0,3));assert.deepEqual(contact.before,contact.rewind);assert.ok(contact.before[3]<0&&contact.after[3]>0)
  await shot('sky','storm');await shot('grass','wind');await shot('lake','clear');await shot('mud','rain')
  const delta=await p.evaluate(()=>{
   function view(hide,t=2){testRain('gravel','storm',t,hide);return rainPixels()}
   const a=view('');const diff=b=>{let count=0;for(let i=0;i<a.length/2;i+=4)if(Math.abs(a[i]-b[i])>3)count++;return count}
   return {impacts:diff(view('Pisaroiden osumat')),pools:diff(view('Sadevesi soralla')),streaks:diff(view('Sadeviirut')),motion:diff(view('',2.12)),rewind:diff(view('')),hub:testRain('mud','storm',3,'hub')}
  });console.log(delta);assert.ok(delta.impacts>0&&delta.pools>500&&delta.streaks>0&&delta.motion>0);assert.equal(delta.rewind,0);assert.equal(delta.hub.wet||delta.hub.spray,false)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
