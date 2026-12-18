import {browser,page,snap,errors} from './play.mjs'
import assert from 'node:assert/strict'
try{
 const a=await page(1120,730),b=await page(1120,730);for(const p of [a,b])p.setDefaultTimeout(14000)
 await a.click('#online');await a.click('#host');await a.waitForFunction(()=>game.net.code);const code=await a.evaluate(()=>game.net.code);await a.click('#friends .close');await b.click('#online');await b.fill('#nickname','Kari');await b.fill('#code',code);await b.click('#join');await b.waitForFunction(()=>game.net.online);await b.click('#friends .close');await a.waitForFunction(()=>game.actors.size===2)
 await a.click('#board');await a.click('[data-mode=slow]');await a.click('#start')
 for(const [active,idle] of [[a,b],[b,a]]){
  await active.waitForFunction(()=>game.festival.game&&game.festival.active);await idle.waitForFunction(()=>game.festival.mini&&!game.festival.active);await active.mouse.move(540,36);await Promise.all([a,b].map(p=>p.waitForSelector('#results[open]')))
  const scores=await Promise.all([a,b].map(p=>p.evaluate(()=>[...game.festival.marks.values()])));assert.deepEqual(...scores);console.log('shared marks',scores[0]);if(active===a)await a.click('#advance')
 }
 await snap(a,'turns');assert((await a.innerText('#ranking')).includes('Kari'));assert((await b.innerText('#ranking')).includes('Sisu'));await a.click('#again');await b.waitForFunction(()=>game.hub);assert.deepEqual(errors,[])
}finally{await browser.close()}
