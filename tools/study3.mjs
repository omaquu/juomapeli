import {page,browser,errors} from './play.mjs'
import assert from 'node:assert/strict'
try {
 const p=await page(1400,850);p.setDefaultTimeout(13000)
 await p.click('#dress');await p.selectOption('#body','female');await p.click('#tab1')
 await p.click('#pearlLook');await p.waitForTimeout(500);await p.screenshot({path:'qa/huippu-helmi.png'})
 const look=await p.evaluate(()=>JSON.stringify(game.net.me.look))
 for(const n of [0,1]){
  await p.click('#tryStudy');await p.waitForSelector('#portraitStudy canvas');await p.waitForTimeout(250)
  if(n)await p.setViewportSize({width:390,height:810})
  await p.locator('#portraitStudy').screenshot({path:`qa/huippu-aava${n}.png`})
  await p.locator('#viewStudy').press('End');await p.waitForTimeout(180);await p.locator('#portraitStudy').screenshot({path:`qa/huippu-profiili${n}.png`})
  await p.click('#portraitStudy button');await p.waitForSelector('#portraitStudy',{state:'detached'})
  assert.equal(look,await p.evaluate(()=>JSON.stringify(game.net.me.look)))
 }
 await p.click('#emberLook');await p.click('#undo');assert.equal(look,await p.evaluate(()=>JSON.stringify(game.net.me.look)))
 await p.click('.closeSave');assert.deepEqual(errors,[]);console.log('PASS model preview, rotation, unload, mobile, presets and undo')
}finally{await browser.close()}
