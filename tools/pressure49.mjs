import {page,browser,errors,snap,stats} from './play.mjs'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa',{recursive:true})
try{
 const p=await page(1440,940), keys=['upperTightness','lowerTightness','sockTightness']
 const look=()=>p.evaluate(keys=>keys.map(k=>game.net.me.look[k]),keys)
 const change=async(k,button,v)=>{
  const slider=p.locator('#'+k)
  await slider.press(button);await p.waitForFunction(([k,v])=>game.net.me.look[k]===v,[k,v],{timeout:4500})
 }
 const choose=async(k,v)=>{await p.selectOption('#'+k,String(v));await p.waitForFunction(([k,v])=>game.net.me.look[k]===v,[k,v])}
 const report={old:await look()};assert.deepEqual(report.old,[.5,.5,.5])
 await p.click('#dress');await choose('body','female');await p.click('#shape200');await p.click('#tab3')
 const outfitFields=()=>p.evaluate(()=>{const l=game.net.me.look;return [l.outfit,l.bottom,l.footwear,l.hosiery,l.neckwear,l.hair,l.hairColor]})
 const prev=await outfitFields();await p.click('#pulseKit');await p.waitForFunction(()=>game.net.me.look.footwear===6)
 assert.deepEqual(await outfitFields(),[12,12,6,10,2,...prev.slice(5)]);await p.waitForTimeout(480);await snap(p,'pressure49-pulse');await p.click('#undo');assert.deepEqual(await outfitFields(),prev)
 await choose('outfit',11);await choose('pattern',4);await choose('bottom',11);await choose('patternBottom',2)
 await p.fill('#color','#faf6dd');await p.locator('#color').dispatchEvent('change');await p.fill('#accent','#f4e3a9');await p.locator('#accent').dispatchEvent('change')
 await change(keys[0],'End',1);await change(keys[1],'Home',0);await snap(p,'pressure49-checks')
 await p.click('#undo');assert.deepEqual(await look(),[1,.5,.5]);await change(keys[1],'End',1)
 await p.click('#tab4');await choose('hosiery',9);assert(await p.isDisabled('#sockTightness'));await choose('hosiery',4);await change(keys[2],'End',1)
 await p.click('#tab3');await choose('bottom',5);await choose('outfit',5);await snap(p,'pressure49-tee')
 await p.click('#tab5');await p.click('#save1');await p.click('#tab3');await change(keys[0],'Home',0)
 await p.click('#tab5');await p.click('#load1');assert.deepEqual(await look(),[1,1,1]);report.loaded=await look()
 await p.click('#tab3');await p.click('#wear0');assert(await p.isDisabled('#upperTightness'));await p.click('#wear0');assert(!await p.isDisabled('#upperTightness'))
 for(const cut of [4,8,9]){
  await choose('outfit',cut);await choose('bottom',cut);await choose('pattern',0);await choose('patternBottom',0)
  await p.fill('#color','#176280');await p.locator('#color').dispatchEvent('change');await p.fill('#bottomColor','#176280');await p.locator('#bottomColor').dispatchEvent('change')
  await p.waitForTimeout(360);await snap(p,'pressure49-fit'+cut);await p.click('#stride');await p.waitForTimeout(600);await snap(p,'pressure49-live'+cut);await p.click('#stride')
 }
 await change(keys[1],'Home',0);await p.keyboard.press('Escape');await p.waitForFunction(()=>game.input.active)
 assert.deepEqual(await look(),[1,0,1]);await p.reload();await p.waitForFunction(()=>window.game?.frames>5);report.reloaded=await look();assert.deepEqual(report.reloaded,[1,0,1])
 if(process.argv.includes('--peer')){
  const guest=await page(1040,750);await p.click('#online');await p.click('#host');await p.waitForFunction(()=>game.net.code);const code=await p.evaluate(()=>game.net.code);await p.click('#friends .close')
  await guest.click('#online');await guest.fill('#nickname','Meri');await guest.fill('#code',code);await guest.click('#join');await guest.waitForFunction(()=>game.net.online&&game.net.people.size===2)
  const remote=()=>guest.evaluate(keys=>{const person=[...game.net.people.values()].find(o=>o.id!==game.net.me.id);return keys.map(k=>person.look[k])},keys)
  assert.deepEqual(await remote(),[1,0,1]);await p.click('#dress');await p.click('#tab3');await change(keys[0],'Home',0)
  await guest.waitForFunction(()=>[...game.net.people.values()].some(o=>o.id!==game.net.me.id&&o.look.upperTightness===0),null,{timeout:5000})
  report.peer=await remote();assert.deepEqual(report.peer,[0,0,1]);await guest.close()
 }
 const env=await stats(p);Object.assign(report,{gpu:env.renderer,fps:env.fps,errors});console.log(report);assert.deepEqual(errors,[]);writeFileSync('qa/pressure49-ui.json',JSON.stringify(report,null,2))
} finally {await browser.close()}
