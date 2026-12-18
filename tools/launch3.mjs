import {page,browser,errors} from './play.mjs'
import assert from 'node:assert/strict'
try{
 const p=await page(1280,720);p.setDefaultTimeout(20000)
 for(const name of (process.argv.length>2?process.argv.slice(2):['solo','bowling'])){
  await p.click('#board');await p.click(`[data-mode=${name}]`)
  const state=await p.evaluate(async()=>{
   document.getElementById('start').click();const cover=document.getElementById('raceCover')
   const first=cover?.getBoundingClientRect().width>0
   await new Promise(r=>requestAnimationFrame(r));return {first,paint:cover?.getBoundingClientRect().width>0,title:cover?.innerText}
  });console.log(name,state);assert(state.first&&state.paint)
  await p.screenshot({path:`qa/launch3-${name}.jpg`});await p.waitForSelector('#raceCover',{state:'hidden'})
  await p.waitForFunction(()=>game.festival.mini?!!game.festival.game:!!game.focus&&!game.warm)
  assert.equal(await p.evaluate(()=>game.net.race.meet.event),name)
  await p.click('#return');await p.waitForFunction(()=>game.hub&&game.focus)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
