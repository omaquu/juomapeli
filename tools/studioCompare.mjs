import {page,browser,errors} from './play.mjs'
import assert from 'node:assert/strict'
try {
 const p=await page(1360,840)
 await p.click('#dress')
 for(const body of ['female','male']){
  await p.selectOption('#body',body);await p.click('#resetStyle');await p.click('#tab1')
  await p.selectOption('#makeup',body==='male'?'0':'1')
  await p.click('#tab5');await p.selectOption('#emotion','calm');await p.click('#tab1')
  for(const [idx,length,tip] of [[0,-100,0],[1,0,0],[2,100,0],[3,0,-100],[4,0,100]]){
   await p.evaluate(([len,tip])=>{
    for(const [k,v] of [['faceLength',len],['chinSharpness',tip]]){
     const input=document.getElementById(k);input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}))
    }
   },[length,tip]);await p.waitForTimeout(150)
   await p.waitForFunction(()=>game.actors.get(game.net.me.id).actor.root.getObjectByName('Kasvot').userData.expression==='calm')
   await p.screenshot({path:`qa/sculpt-${body}-${idx}.png`,clip:{x:240,y:body==='female'?153:99,width:450,height:510}})
  }
  await p.click('#tab2');await p.selectOption('#hat','1');await p.click('#tab1');await p.locator('#headSize').press('End');await p.waitForTimeout(180)
  await p.screenshot({path:`qa/sculpt-${body}-cap.jpg`})
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
