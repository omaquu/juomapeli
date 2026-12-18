import {page,browser,snap,errors} from './play.mjs'
import assert from 'node:assert/strict'
try{
 const a=await page(1152,720),b=await page(1024,680)
 for(const p of [a,b]){p.setDefaultTimeout(15500);p.on('dialog',d=>d.accept())}
 await a.click('#online');await a.click('#host');await a.waitForFunction(()=>game.net.code);const code=await a.evaluate(()=>game.net.code);await a.click('#friends .close');await b.click('#online');await b.fill('#nickname','Kari');await b.fill('#code',code);await b.click('#join');await b.waitForFunction(()=>game.net.online);await b.click('#friends .close');await a.waitForFunction(()=>game.actors.size===2)
 for(const name of (process.argv.length>2?process.argv.slice(2):['crate','derby'])){
   await a.click('#board');await a.click(`[data-mode=${name}]`);await a.click('#start')
   await Promise.all([a,b].map(p=>p.waitForFunction(()=>game.festival.game&&game.festival.link&&game.festival.active)))
   await b.waitForFunction(()=>game.festival.link.latest()?.length>0);await b.keyboard.down('w')
   await a.waitForFunction(()=>game.festival.link.read(1)>0);await a.keyboard.down('w')
   const first=await b.evaluate(()=>game.festival.link.latest());await b.waitForFunction(old=>game.festival.link.latest().some((x,i)=>x!==old[i]),first)
   await Promise.all([a,b].map((p,i)=>snap(p,name+'-peer'+i)));console.log(name,first.length,'floats and live input')
   if(!process.env.FULL)await a.click('#yield')
   await Promise.all([a,b].map(p=>p.waitForSelector('#results[open]',{timeout:185000})))
   const marks=await Promise.all([a,b].map(p=>p.evaluate(()=>[...game.festival.marks.values()])))
   assert.deepEqual(...marks);assert.equal(marks[0].length,2);console.log('PASS',marks[0]);await a.keyboard.up('w');await b.keyboard.up('w');await a.click('#again');await b.waitForFunction(()=>game.hub)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
