import {page,browser,errors} from './play.mjs'
import assert from 'node:assert/strict'
try {
 const p=await page(1400,900);await p.click('#dress');await p.selectOption('#body','female');await p.click('#tab3')
 await p.selectOption('#outfit','11');await p.selectOption('#bottom','11');await p.selectOption('#patternBottom','4');await p.click('#tab0');await p.click('#chestPair summary')
 for(const field of ['chest','chestLeft','chestRight'])await p.locator('#'+field).press('End')
 await p.waitForFunction(()=>game.net.me.look.chestRight===2&&game.actors.get(game.net.me.id).actor.root.getObjectByName('Lyhyt T-paita')?.geometry.userData.draftLength===.218)
 await p.waitForTimeout(500);await p.screenshot({path:'qa/crop46-studio.jpg',quality:94});await p.click('#stride')
 await p.waitForFunction(()=>game.actors.get(game.net.me.id).actor.root.getObjectByName('Lyhyt T-paita').userData.cloth?.frames>=40)
 const report=await p.evaluate(async()=>{
  const kit=game.actors.get(game.net.me.id).actor.root.getObjectByName('Lyhyt T-paita'),g=kit.geometry,t=g.attributes.tailoring,uv=g.attributes.uv,v=kit.position.clone(),w=v.clone(),tw=g.userData.twin
  const ids=Array.from({length:t.count},(_,i)=>i).filter(i=>tw[i]!==i&&t.getY(i)<1.32&&t.getW(i)===0&&uv.getX(i)===0)
  let min=10,max=0,peak=0
  for(let f=0;f<80;f++){
   await new Promise(resolve=>requestAnimationFrame(resolve));peak=Math.max(peak,kit.userData.cloth.max)
   for(const i of ids){kit.getVertexPosition(i,v).applyMatrix4(kit.matrixWorld);kit.getVertexPosition(tw[i],w).applyMatrix4(kit.matrixWorld)
    const d=v.distanceTo(w);min=Math.min(d,min);max=Math.max(d,max)}
  }
  return {name:kit.name,frames:kit.userData.cloth.frames,peak,min,max,ids:ids.length,look:[game.net.me.look.chest,game.net.me.look.chestLeft,game.net.me.look.chestRight]}
 })
 console.log(report);assert.deepEqual(report.look,[1,2,2]);assert(report.ids>30&&report.min>.0006&&report.max<.0017&&report.peak>0)
 await p.screenshot({path:'qa/crop46-run.jpg',quality:94});assert.deepEqual(errors,[])
}finally{await browser.close()}
