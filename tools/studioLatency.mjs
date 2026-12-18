import {firefox,chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const ff=process.argv.includes('firefox'), name=ff?'firefox':'chromium'
const browser=await (ff?firefox:chromium).launch(ff?{firefoxUserPrefs:{'webgl.force-enabled':true}}:{channel:'chromium',args:['--enable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:1360,height:840}}),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,350))});p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto(process.env.URL||'http://127.0.0.1:5376/');await p.waitForFunction(()=>window.game?.ready,null,{timeout:45000})
 await p.click('#dress');await p.selectOption('#body','female');await p.click('#tab0');await p.click('#chestPair summary');await p.waitForTimeout(800)
 await p.screenshot({path:`qa/studio2-${name}.jpg`})
 const data=await p.evaluate(async()=>{
  const frame=()=>new Promise(r=>requestAnimationFrame(()=>r(performance.now())))
  const actor=()=>game.actors.get(game.net.me.id).actor,root=()=>actor().root,renderer=game.stage.renderer
  const info=()=>({...renderer.info.memory,programs:renderer.info.programs.length,retired:game.retired.size})
  const start=info(),fields={},body=game.renderActors.bind(game);let prep=0
  game.renderActors=(...args)=>{const a=performance.now();body(...args);prep+=performance.now()-a}
  for(const [tab,params] of [[0,['belly','chest','biceps','wrist','motion']],[1,['faceLength','chinSharpness','eyeDepth']],[2,['hairMotion','hair']]]){
   document.getElementById('tab'+tab).click();await frame();await frame()
   for(const k of params){
    const field=document.getElementById(k),steps=[],initial=field.value
    for(const value of (k==='hair'?[151,0,1,199,151]:[40,90,25,100,initial])){
     prep=0;const prev=root(),start=performance.now();field.value=String(value)
     field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}))
     const ms=await frame()-start
     steps.push({value,ms,prep,rebuilt:prev!==root()});await frame();await frame()
    }
    fields[k]=steps
   }
  }
  document.getElementById('tab0').click();await frame();await frame();await frame()
  return {start,end:info(),fields}
 })
 for(const [k,v] of Object.entries(data.fields))console.log(k,'ms',v.map(s=>Math.round(s.ms)),'cpu',v.map(s=>Math.round(s.prep)))
 console.log(data.start,data.end,errors)
 writeFileSync(`qa/studioLatency-${name}.json`,JSON.stringify(data,null,2));assert.deepEqual(errors,[]);assert.equal(data.start.geometries,data.end.geometries);assert.equal(data.start.textures,data.end.textures);assert.equal(data.end.retired,0);assert(data.end.programs<=data.start.programs,'compiled programs grew')
 for(const k of ['motion','hairMotion','faceLength','chinSharpness','eyeDepth'])assert(!data.fields[k].some(s=>s.rebuilt))
}finally{await browser.close()}