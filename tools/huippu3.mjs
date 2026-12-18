import {page,browser,errors} from './play.mjs'
import assert from 'node:assert/strict'
import {encode} from '../src/maps/Blueprint.ts'
try {
 const p=await page(1400,850);p.setDefaultTimeout(20000)
 await p.click('#dress');await p.selectOption('#body','female');await p.click('#tab1')
 for(const name of ['pearlLook','emberLook']){
  await p.click('#'+name);await p.waitForTimeout(500);await p.screenshot({path:`qa/${name}.jpg`})
 }
 await p.click('#undo');await p.click('.closeSave')
 const map=encode({name:'Kalliot',seed:714,parts:[{kind:3,gap:5,id:1,offset:0},{kind:7,gap:6,id:2,offset:0}]})
 for(const mode of (process.argv.length>2?process.argv.slice(2):['bags','paper'])){
  await p.evaluate(({map,mode})=>{const ids=[game.net.me.id];game.net.start({mode,map,ids,seed:714,round:0,eliminate:false,meet:{event:mode,entrants:ids,start:0,cup:false,drink:false,weather:'clear',done:[],totals:[0]}})},{map,mode})
  await p.waitForFunction(()=>game.focus&&!game.warm&&game.player.frame&&document.getElementById('raceCover').hidden)
  await p.keyboard.down('w')
  for(const [t,n] of [['wall',4],['crag',8]]){
   await p.waitForFunction(n=>game.focus.pose.climbing?.total===n,n,{timeout:16000})
   for(let j=0;j<n;j++){
    const k=j===n-1?'Space':j%2?'KeyD':'KeyA'
    await p.waitForFunction(k=>{const v=game.focus.pose.beat;return v?.key===k.replace('Key','')&&!v.feedback&&v.phase>.40&&v.phase<.54},k,{timeout:4500});await p.keyboard.press(k)
    await p.waitForFunction(j=>game.focus.pose.climbing?.step===j+1,j,{timeout:680})
    if(j===0||j===1){await p.waitForTimeout(225);await p.screenshot({path:`qa/huippu-${mode}-${t}-${k}.jpg`})}
   }
   await p.waitForFunction(()=>!game.focus.pose.climbing)
   console.log('passed',mode,t,await p.evaluate(()=>game.focus.pose.z))
  }
  await p.waitForSelector('#results[open]');await p.keyboard.up('w');console.log(await p.innerText('#ranking'));await p.click('#again');await p.waitForFunction(()=>game.hub&&game.focus)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
