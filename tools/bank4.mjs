// URL=http://127.0.0.1:5641/?local node --import tsx tools/bank4.mjs
import {page,browser,errors} from './play.mjs'
import {encode,decode} from '../src/maps/Blueprint.ts'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
try{
 const p=await page(1400,850);p.setDefaultTimeout(20000)
 const snap=async id=>p.screenshot({path:`qa/bank4-${id}.jpg`,quality:94})
 await p.click('#maps');await p.click('#wnew')
 for(const i of [8,9,10]){
  await p.locator('#mpalette button').nth(i).click()
  await p.waitForTimeout(430)
  assert(decode(await p.inputValue('#mcode')).parts.some(part=>part.kind===i))
 }
 await snap('editor')
 const map=encode({name:'Soratie',seed:42,parts:[10,8,9].map((kind,i)=>({kind,id:i+1,gap:6,offset:0}))})
 await p.fill('#mcode',map);await p.click('#mimport');await p.click('#testMap')
 await p.waitForFunction(()=>game.race.mode==='solo'&&game.focus&&!game.warm&&game.player.frame&&document.querySelector('#raceCover').hidden)
 assert.equal(await p.evaluate(()=>game.race.map),map)
 await p.keyboard.down('w')
 await p.evaluate(()=>{
  window.log=[];let held=''
  function record(){
   const q=game.focus.pose,ai=game.ai.frame?.pose
   const k=q.balance<-.25?'KeyF':q.balance>.25?'KeyQ':''
   if(held!==k){
    if(held)window.dispatchEvent(new KeyboardEvent('keyup',{code:held}))
    if(k)window.dispatchEvent(new KeyboardEvent('keydown',{code:k}))
    held=k
   }
   log.push({t:q.time,d:-q.z,x:q.x,y:q.y,b:q.balance,ai:ai&&-ai.z,key:k,hint:document.querySelector('#prompt').innerText,down:q.down})
   if(!q.finished&&!q.down)requestAnimationFrame(record)
  }
  record()
 })
 for(const [d,name] of [[8,'holes'],[12,'rut'],[30,'entry'],[36,'left'],[57,'right'],[72,'end']]){
  await p.waitForFunction(d=>-game.focus.pose.z>=d||game.focus.pose.down,d)
  console.log(name,await p.evaluate(()=>log.at(-1)))
  await snap(name);assert(!(await p.evaluate(()=>game.focus.pose.down)))
 }
 await p.waitForFunction(()=>game.focus.pose.finished)
 await p.keyboard.up('w')
 const log=await p.evaluate(()=>window.log)
 writeFileSync('qa/bank4-live.json',JSON.stringify(log))
 assert(log.some(r=>r.key==='KeyF')&&log.some(r=>r.key==='KeyQ'))
 assert(log.some(r=>r.y<-.1)&&log.some(r=>r.y>.6)&&log.some(r=>r.ai>58))
 assert(log.at(-1).d>=72&&!log.some(r=>r.down));assert.deepEqual(errors,[])
 console.log('PASS editor add, imported course, human and AI workers, dips, banks, Q/F, WebGL',log.length)
}finally{await browser.close()}
