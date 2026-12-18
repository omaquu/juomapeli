import {page,browser,snap,errors,stats} from './play.mjs'
import assert from 'node:assert/strict'
try {
 const p=await page(1400,850);p.setDefaultTimeout(7500)
 await p.click('#dress');await snap(p,'studio-default');await p.click('#tab1');await snap(p,'studio-man')
 await p.selectOption('#body','female');await p.selectOption('#makeup','1');await p.locator('#cheeks').press('End');await p.locator('#headSize').press('Home');await p.click('#undo');await snap(p,'studio-woman')
 assert.equal(await p.locator('#makeup option').count(),8)
 await p.click('#tab0');await p.locator('#hips').press('End');await p.locator('#thigh').press('End');await snap(p,'studio-adjusted')
 await p.click('#tab3');await p.selectOption('#outfit','7');await p.click('#matchKit');assert.equal(await p.inputValue('#bottom'),'7');await snap(p,'studio-dress')
 for(const field of ['outfit','bottom','pattern'])assert.equal(await p.locator('#'+field+' option').count(),12)
 await p.click('#tab4');for(const [field,n] of [['footwear',6],['hosiery',10],['neckwear',6]])assert.equal(await p.locator('#'+field+' option').count(),n)
 await p.click('#tab2');assert.equal(await p.locator('#hair option').count(),200);assert.equal(await p.inputValue('#hair'),'151')
 await p.selectOption('#hair','199');await p.click('#starCut');await p.locator('#cutFilter button').nth(3).click();assert.equal(await p.inputValue('#hair'),'199');await p.locator('#cutFilter button').nth(2).click();assert.equal(await p.locator('#hair option').count(),95)
 await p.click('#nextCut');assert.equal(await p.inputValue('#hair'),'105');await p.selectOption('#hat','1');await snap(p,'studio-hair')
 await p.click('#tab5');await p.selectOption('#emotion','cry');await snap(p,'studio-cry');await p.selectOption('#emotion','blush');await snap(p,'studio-blush')
 await p.click('#tab3');await p.selectOption('#outfit','5');await p.selectOption('#bottom','5');await p.selectOption('#pattern','1');await p.fill('#accent','#77ee11');await p.click('#stride');await snap(p,'studio-kit');await p.click('#stride')
 await p.click('#tab4');for(const id of ['footwear','hosiery','neckwear'])await p.selectOption('#'+id,'1')
 await p.click('#tab5');await p.click('#save1');await p.click('#random');await p.click('#load1');await p.selectOption('#surface','snow');await p.waitForTimeout(1900);await snap(p,'studio-snow')
 const look=await p.evaluate(()=>game.net.me.look);assert.equal(look.accent,'#77ee11');assert.equal(look.headSize,0);assert.equal(look.cheeks,1);assert.equal(look.hair,105)
 await p.setViewportSize({width:390,height:844});await p.click('#tab0');await snap(p,'studio-phone');await p.click('#tab1');await snap(p,'studio-phone-face');await p.click('.closeSave');await p.reload();await p.waitForFunction(()=>window.game?.ready)
 assert.deepEqual(await p.evaluate(()=>game.net.me.look),look);await p.setViewportSize({width:1280,height:720});await p.click('#options');await snap(p,'studio-settings');console.log('PASS studio:',look,await stats(p));assert.deepEqual(errors,[])
}finally{await browser.close()}
