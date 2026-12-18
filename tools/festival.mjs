import {page,browser,snap,errors} from './play.mjs'
import assert from 'node:assert/strict'
try{
 const p=await page(1400,850);p.setDefaultTimeout(9500);p.on('dialog',d=>d.accept());await p.click('#board');await snap(p,'all-events')
 const sports=await p.locator('[data-mode]').evaluateAll(bs=>bs.map(b=>b.dataset.mode));console.log('catalog',sports);assert.equal(sports.length,25)
 for(const name of (process.argv.length>2?process.argv.slice(2):sports)){
  if(!await p.isVisible('#events'))await p.click('#board')
  await p.click(`[data-mode=${name}]`)
  const mini=!['solo','beer','bags','paper','coop'].includes(name)
  if(!mini)await p.selectOption('#weather',name==='paper'?'storm':name==='bags'?'rain':'wind')
  if(name==='slow')await p.check('#drink');else await p.uncheck('#drink')
  await p.click('#start');await p.waitForFunction(()=>game.festival.mini?!!game.festival.game:!game.warm&&game.player.frame&&game.focus)
  if(!mini){await p.keyboard.down('w');await p.waitForFunction(()=>game.focus.pose.z< -4);await snap(p,'live-'+name);if(name==='paper'){await p.waitForFunction(()=>game.focus.pose.mud);await snap(p,'storm-mud');assert(await p.evaluate(()=>game.focus.pose.damp>0))};await p.keyboard.up('w')}
  else{await snap(p,'live-'+name);console.log(name,await p.innerText('#aTitle'),await p.innerText('#miniHelp'));if(name==='slow'){
   await p.mouse.move(580,450);await p.waitForTimeout(330);await snap(p,'pour');await p.mouse.move(630,22);await p.waitForSelector('#sip[open]');await p.click('#ackSip');await p.waitForSelector('#results[open]');console.log('Pour',await p.innerText('#ranking'));assert((await p.innerText('#ranking')).includes('Tyhjä'))
  }else if(name==='slots'){
    for(let i=0;i<65&&!await p.isVisible('#results');i++){await p.keyboard.press('Space');await p.waitForTimeout(275)}
    assert(await p.isVisible('#results'));console.log('Slots',await p.innerText('#ranking'))
  }else {await p.keyboard.down('Space');await p.waitForTimeout(210);await p.keyboard.up('Space');await p.waitForTimeout(210)}}
  if(await p.isVisible('#results'))await p.click('#again');else await p.click('#return');await p.waitForFunction(()=>game.hub&&game.focus);await p.waitForTimeout(180)
 }
 assert.deepEqual(errors,[]);console.log('PASS production game menu and launch')
}finally{await browser.close()}