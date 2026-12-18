import {chromium,firefox} from 'playwright'
import assert from 'node:assert/strict'
const ff=process.argv.includes('firefox'),browser=await (ff?firefox:chromium).launch(ff?{firefoxUserPrefs:{'webgl.force-enabled':true}}:{channel:'chromium',args:['--enable-gpu']})
try {
 const p=await browser.newPage({viewport:{width:1360,height:840}}),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,200))})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto(process.env.URL||'http://127.0.0.1:5376/');await p.waitForFunction(()=>window.game?.ready,null,{timeout:45000});await p.click('#dress')
 async function sample(k,key){
  await p.locator('#'+k).press(key)
  await p.waitForFunction(([k,v])=>game.net.me.look[k]===v,[k,key==='End'?1:-1])
  return p.evaluate(async()=>{
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   const face=game.actors.get(game.net.me.id).actor.root.getObjectByName('Kasvot'),g=face.geometry,pos=g.attributes.position
   let y=10,w=0,n=0
   for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),h=pos.getY(i),z=pos.getZ(i)
    if(!Number.isFinite(x+h+z))throw Error('nonfinite position')
    if(z>.042&&Math.abs(x)<.023)y=Math.min(y,h)
    if(z>.043&&h<-.092){w+=Math.abs(x);n++}
   }
   return {id:face.uuid,map:face.material.map.uuid,y,w:w/n,n,scale:face.parent.scale.x}
  })
 }
 for(const body of ['male','female']){
  await p.selectOption('#body',body);await p.click('#resetStyle');await p.click('#tab0')
  assert.equal(await p.locator('#biceps,#wrist,#chestLeft,#chestRight').count(),4)
  if(body==='female')await p.click('#chestPair summary')
  for(const key of body==='female'?['chestLeft','chestRight','biceps','wrist']:['biceps','wrist']){
   await p.locator('#'+key).press('End');await p.waitForFunction(k=>game.net.me.look[k]===(k.startsWith('chest')?2:1),key)
  }
  await p.click('#tab1');await p.waitForTimeout(500)
  const a=await sample('faceLength','Home'),b=await sample('faceLength','End'),c=await sample('chinSharpness','Home'),d=await sample('chinSharpness','End'),e=await sample('chinSharpness','Home')
  console.log(body,a,b,c,d);assert.equal(a.id,d.id);assert.equal(a.map,d.map);assert(a.y>b.y+.016);assert(c.w>d.w);assert.equal(c.y,e.y);assert.equal(c.w,e.w)
  const f=await sample('headSize','Home'),h=await sample('headSize','End');assert(h.scale>f.scale*1.2);assert.equal(h.id,a.id)
  await p.selectOption('#makeup','3');await p.waitForTimeout(350);await p.screenshot({path:`qa/faceFit2-${body}-${ff?'ff':'cr'}.jpg`})
 }
 await p.reload();await p.waitForFunction(()=>window.game?.ready,null,{timeout:45000});assert.deepEqual(await p.evaluate(()=>['wrist','biceps','faceLength','chinSharpness','chestLeft','chestRight','makeup'].map(k=>game.net.me.look[k])),[1,1,1,-1,2,2,3]);assert.deepEqual(errors,[])
}finally{await browser.close()}