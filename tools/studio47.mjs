import {page,browser,errors,snap,stats} from './play.mjs'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
try {
 const p=await page(1400,900)
 const look=()=>p.evaluate(()=>game.net.me.look)
 const select=async(id,value)=>{
  await p.selectOption('#'+id,''+value)
  await p.waitForFunction(([k,v])=>String(game.net.me.look[k])===String(v),[id,value])
 }
 const preset=async n=>{
  await p.click('#shape'+n)
  await p.waitForFunction(n=>{const a=game.net.me.look;return a.chest===1&&a.chestLeft===n/100&&a.chestRight===n/100},n)
 }
 const clothes=()=>p.evaluate(()=>{
  const parts=[]
  game.actors.get(game.net.me.id).actor.root.traverse(m=>{const c=m.userData.cloth;if(c)parts.push({name:m.name,kind:m.userData.kitPart,frames:c.frames,max:c.max})})
  return parts
 })
 await p.click('#dress'); await select('body','female')
 await p.click('#tab3');await select('outfit',0);await select('bottom',0);await p.click('#tab0')
 await preset(100);await snap(p,'studio47-100');await preset(200)
 await p.click('#undo');assert.equal((await look()).chestRight,1)
 await preset(200);await p.click('#shapeLegs');await p.waitForTimeout(360)
 const a=await look(),keys=['hips','seat','thigh','calf','chest','chestLeft','chestRight','outfit','bottom']
 const presetValues=Object.fromEntries(keys.map(k=>[k,a[k]]))
 assert.deepEqual([a.hips,a.thigh,a.calf,a.chestLeft,a.chestRight],[1,.85,.35,2,2])
 await snap(p,'studio47-200');await p.click('#tab5');await p.click('#save1');await p.click('#tab0')
 for (const id of ['hips','thigh','calf']){
  await p.locator('#'+id).press('Home');await p.waitForFunction(id=>game.net.me.look[id]===-1,id)
 }
 await p.click('#tab5');await p.click('#load1');await p.waitForTimeout(450)
 const b=await look();for(const k of keys)assert.equal(a[k],b[k],k)
 const samples=[]
 for(const cut of [0,10,9,11]){
  await p.click('#tab3');await select('outfit',cut);await select('bottom',cut);await p.click('#tab5')
  await p.selectOption('#surface','clear');await snap(p,'studio47-dry'+cut)
  if(cut===9){
   for(const surface of ['sweat','soaked','clear']){
    await p.selectOption('#surface',surface);await snap(p,'studio47-'+surface)
    const values=await p.evaluate(()=>{
     let value
     game.actors.get(game.net.me.id).actor.root.traverse(m=>{
      if(m.userData.kitPart!=='skin')return
      const u=game.stage.renderer.properties.get(m.material).uniforms
      value=[u.uCoat.value.x,u.uSweat.value]
     });return value
    })
    assert.deepEqual(values,[+(surface==='soaked'),+(surface==='sweat')])
   }
  }
  await p.selectOption('#surface','soaked');await p.click('#stride');await p.waitForTimeout(1250)
  await snap(p,'studio47-run'+cut);const parts=await clothes();console.log(cut,parts)
  for(const kind of (cut===10||cut===11)?['upper','lower','skirt']:['upper','lower'])assert(parts.some(s=>s.kind===kind&&s.frames>2&&s.max>0),`inactive ${kind} cloth ${cut}`)
  samples.push({cut,parts});await p.click('#stride')
 }
 const env=await stats(p);console.log({presetValues,env,errors});assert.deepEqual(errors,[])
 writeFileSync('qa/studio47-report.json',JSON.stringify({presetValues,env,samples,errors},null,2))
} finally {await browser.close()}