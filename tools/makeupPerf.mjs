import {firefox,chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const ff=process.argv.includes('firefox'), name=ff?'firefox':'chromium',stage=process.env.STAGE||'after'
const browser=await (ff?firefox:chromium).launch(ff?{firefoxUserPrefs:{'webgl.force-enabled':true}}:{channel:'chromium',args:['--enable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,350))});p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-440))}})
 await p.goto(process.env.URL||'http://127.0.0.1:5376/');await p.waitForFunction(()=>window.game?.ready,null,{timeout:35000})
 await p.click('#dress');await p.selectOption('#body','female');await p.click('#tab1');await p.waitForTimeout(1300)
 const data=await p.evaluate(async()=>{
  const frame=()=>new Promise(r=>requestAnimationFrame(()=>r(performance.now())))
  const actor=()=>game.actors.get(game.net.me.id).actor,root=()=>actor().root,face=()=>root().getObjectByName('Kasvot'),renderer=game.stage.renderer
  const info=()=>({...renderer.info.memory,programs:renderer.info.programs.length,draws:renderer.info.render.calls})
  const start=info(),base=root(),map=face().material.map,gl=renderer.getContext(),gpu=gl.getParameter(gl.RENDERER)
  const idle=[],steps=[],body=game.renderActors.bind(game);let prep=0,paint=0,uploads=0
  game.renderActors=(...args)=>{const a=performance.now();body(...args);prep+=performance.now()-a}
  const read=CanvasRenderingContext2D.prototype.getImageData
  CanvasRenderingContext2D.prototype.getImageData=function(...args){const start=performance.now();const d=read.apply(this,args);paint+=performance.now()-start;return d}
  const tex=gl.texImage2D.bind(gl),sub=gl.texSubImage2D.bind(gl)
  gl.texImage2D=(...a)=>{uploads++;return tex(...a)};gl.texSubImage2D=(...a)=>{uploads++;return sub(...a)}
  let a=await frame();for(let j=0;j<20;j++){const b=await frame();idle.push(b-a);a=b}
  for(const id of [1,3,7,5,4,0,1,3,7,5,4,0]){
   const field=document.querySelector('#makeup'),prev=root(),ver=face().material.map.version
   prep=paint=uploads=0;const start=performance.now();field.value=String(id);field.dispatchEvent(new Event('change',{bubbles:true}));const input=performance.now()-start
   const ms=await frame()-start
   steps.push({id,input,ms,prep,paint,uploads,rebuilt:prev!==root(),changed:prev!==root()||face().material.map.version>ver});await frame();await frame()
  }
  return {gpu,idle,steps,start,end:info(),same:base===root()&&map===face().material.map}
 })
 const median=v=>{v.sort((a,b)=>a-b);return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2}
 const result={browser:browser.version(),stage,name,errors,...data,medianIdle:median(data.idle.slice()),medianChange:median(data.steps.map(s=>s.ms)),medianPrepare:median(data.steps.map(s=>s.prep)),uploads:data.steps.map(s=>s.uploads),worst:Math.max(...data.steps.map(s=>s.ms))}
 writeFileSync(`qa/makeup-${stage}-${name}.json`,JSON.stringify(result,null,2));const {idle,steps,...summary}=result;console.log(summary)
 await p.screenshot({path:`qa/makeup-${stage}-${name}.jpg`});assert.deepEqual(errors,[]);assert(data.steps.every(s=>s.changed),'cosmetics not uploaded');assert(data.same&&!data.steps.some(s=>s.rebuilt),'Makeup rebuilt the actor or replaced its face map')
}finally{await browser.close()}
