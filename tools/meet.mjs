import {page,browser,snap,errors} from './play.mjs'
import assert from 'node:assert/strict'
try{
 const p=await page(1250,760);p.setDefaultTimeout(12500);p.on('dialog',d=>d.accept());await p.click('#board');await p.click('#olympics');await p.check('#drink');await p.click('#start')
 const all=await p.locator('[data-mode]').evaluateAll(ls=>ls.map(b=>b.dataset.mode))
 for(let i=0;i<all.length;i++){
  const name=all[i];await p.waitForFunction(n=>game.net.race.meet?.event===n&&(game.festival.mini?!!game.festival.game:!game.warm&&game.player.frame&&game.focus),name)
  if(i===0){await p.keyboard.down('w');await p.waitForFunction(()=>game.focus.pose.z< -3);await p.keyboard.up('w')}
  if(name==='slow'){
    await p.mouse.move(400,45);await p.waitForSelector('#sip[open]');await snap(p,'sip');await p.click('#skipSip')
  }else await p.click('#yield')
  await p.waitForSelector('#results[open]');console.log(i+1,name,await p.innerText('#ranking'))
  if(i<all.length-1)await p.click('#advance')
 }
 assert((await p.innerText('#ranking')).includes('10 p'));await snap(p,'cup-final');await p.click('#again');await p.waitForFunction(()=>game.hub&&game.focus);await p.click('#maps');await p.click('#wnew');await p.click('#pinMap');await p.click('#wplay');await p.click('#oneEvent');await p.click('[data-mode=bags]');await p.check('#drink');await p.click('#start');await p.waitForFunction(()=>game.race.mode==='bags'&&!game.cover.visible&&!game.warm&&game.focus&&game.player.frame)
 const timeout=await p.evaluate(()=>Math.ceil(1000*game.course.finish/3)+6000)
 await p.keyboard.down('w');await p.waitForSelector('#sip[open]',{timeout});await p.keyboard.up('w');await p.waitForTimeout(150);const before=await p.evaluate(()=>game.player.frame.pose.time);await p.waitForTimeout(400);assert.equal(before,await p.evaluate(()=>game.player.frame.pose.time));await p.click('#ackSip');await p.waitForTimeout(170);await p.keyboard.down('w');await p.waitForSelector('#results[open]',{timeout});await p.keyboard.up('w');console.log('PASS held physics, resumed and finished',await p.innerText('#ranking'));assert.deepEqual(errors,[])
}finally{await browser.close()}