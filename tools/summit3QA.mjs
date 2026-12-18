// node tools/devLocal.mjs 5513, then node tools/summit3QA.mjs
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu']})
const p=await browser.newPage({viewport:{width:1180,height:700}})
const errors=[]
p.on('response',r=>{if(r.status()>=400)console.error(r.status(),r.url())})
p.on('pageerror',e=>{errors.push(e.message);console.log(e)})
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const snap=async label=>{await p.evaluate(()=>draw());await p.screenshot({path:`qa/summit3${label}.jpg`,quality:91})}
const advance=n=>p.evaluate(n=>{for(let i=0;i<n;i++)tick(.05,false);return report.title},n)
const press=async(key,n)=>{await p.keyboard.press(key);return advance(n)}
const finish=async()=>{
  const scores=await p.evaluate(()=>{tick(.1);tick(.1);return report.scores})
  assert.equal(scores.length,1);console.log(scores[0]);return scores[0]
}
const kit=async()=>{
  const labels=await p.evaluate(()=>{
    const nodes=[];scene.traverse(o=>{if(o.userData.kitPart&&o.visible)nodes.push(o.userData.kitPart)})
    return nodes
  });assert(labels.includes('upper')&&labels.includes('lower'))
}
const pump=async(n=1)=>p.evaluate(async n=>{
  for(let i=0;i<n;i++){
    if(report.snaps.at(-1).done)break
    const count=report.snaps.length
    tick(.1,false)
    while(report.snaps.length===count)await new Promise(r=>setTimeout(r,1))
  }
  tick(0,false);return report.snaps.at(-1)
},n)
try{
  await p.goto('http://127.0.0.1:5513/summit3.html?manual')
  await p.waitForFunction(()=>window.report)
  await kit();await snap('first')
  console.log('GPU',await p.evaluate(()=>[draw(),renderer.getContext().getParameter(renderer.getContext().getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)]))
  await p.keyboard.down('a');assert.match(await advance(17),/^D/);await p.keyboard.up('a')
  assert.match(await press('a',1),/lipesi/);await advance(14)
  let missed=false,leaps=0
  for(let i=0;i<36;i++){
    const t=await p.evaluate(()=>report.title)
    if(t==='Hyppää'){
      if(!missed){await snap('gap');await press('Space',19);await advance(14);missed=true;continue}
      assert.match(await press('Space',9),/Tartu nyt/)
      if(!leaps)await snap('flight')
      const hand=await p.evaluate(()=>report.title[0].toLowerCase())
      await press(hand,9);leaps++
    }else if(t==='Huipulle!'){await advance(20);break}
    else{assert.match(t,/^[AD]/);await press(t[0].toLowerCase(),8)}
  }
  assert.equal(leaps,4);assert.match((await finish()).detail,/Huipulla.*2 lipsahdusta/);await snap('peak')
  await p.evaluate(()=>start('summit','male'));await kit();await press('a',9);await snap('male')
  await p.setViewportSize({width:390,height:844});await snap('mobile');await p.setViewportSize({width:1180,height:700})
  const reset=async body=>{
    await p.evaluate(body=>start('hoist',body),body);await kit()
    await p.waitForFunction(()=>report.snaps.length>0);await p.evaluate(()=>draw())
  }
  await reset('male');await snap('second');await p.keyboard.down('w');await p.keyboard.down('d')
  let hit=await pump(28);await snap('hit');assert(hit.wallHits>0&&hit.broken>0)
  hit=await pump(580);console.log({hit});assert(hit.climberHits>0&&hit.wallHits>0)
  await p.keyboard.up('w');await p.keyboard.up('d');const bad=await finish()
  await reset('female')
  await p.keyboard.down('w');let s=await pump(5);await p.keyboard.up('w')
  await p.keyboard.down('s');const lower=await pump(6);await p.keyboard.up('s');assert(lower.y<s.y)
  await p.keyboard.down('Space');await pump(5);await p.keyboard.up('Space');await p.keyboard.down('w')
  let old=0,key=''
  for(let i=0;i<160&&!s.done;i++){
    const err=s.x*4+(s.x-old)*17+s.wind*.235
    const aim=Math.abs(err)>1.65?err>0?'a':'d':''
    if(aim!==key){if(key)await p.keyboard.up(key);key=aim;if(key)await p.keyboard.down(key)}
    old=s.x;s=await pump()
    if(i===22)await snap('neighbor')
    if(i===62)await snap('height')
  }
  console.log({s});assert(s.success);const good=await finish();assert(good.points>bad.points)
  await snap('win');assert.equal(await p.evaluate(()=>report.workers),2)
  assert.deepEqual(errors,[]);console.log('PASS')
}finally{await browser.close()}
