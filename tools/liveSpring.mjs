import {page,browser,errors} from './play.mjs'
import assert from 'node:assert/strict'
try {
 const p=await page(1250,800)
 await p.click('#dress'); await p.selectOption('#body','female'); await p.click('#stride');await p.waitForTimeout(600)
 const data=await p.evaluate(async()=>{
  const frame=()=>new Promise(r=>requestAnimationFrame(r)),main=()=>game.actors.get(game.net.me.id).actor.root
  const root=main(),bone=s=>root.getObjectByName('tits_'+s),locks=root.getObjectByName('Hiukset').children.find(o=>o.name.startsWith('samor_'))
  const result=[]
  for(const enabled of [false,true,false]){
   for(const [tab,k] of [[0,'motion'],[2,'hairMotion']]){
    document.querySelector('#tab'+tab).click();const field=document.getElementById(k);field.value=enabled?'100':'0'
    for(const ev of ['input','change'])field.dispatchEvent(new Event(ev,{bubbles:true}))
   }
   for(let i=0;i<15;i++)await frame()
   const hair=locks.geometry.attributes.position.array.slice(),points=['L','R'].map(s=>bone(s).position.clone())
   let flex=0;const offset=[0,0]
   for(let j=0;j<90;j++){
    await frame()
    const pos=locks.geometry.attributes.position.array
    for(let i=0;i<pos.length;i+=3)flex=Math.max(flex,Math.hypot(pos[i]-hair[i],pos[i+1]-hair[i+1],pos[i+2]-hair[i+2]))
    for(const [i,s] of ['L','R'].entries()){
     const b=bone(s),parent=b.parent
     const ref=parent.localToWorld(points[i].clone())
     offset[i]=Math.max(offset[i],ref.distanceTo(parent.localToWorld(b.position.clone())))
    }
   }
   result.push({same:root===main(),enabled,flex,offset})
  }
  return result
 })
 console.log('Head-local hair (m), spine-relative L/R (m)',data);assert.deepEqual(errors,[])
 for(const row of data){assert(row.same);assert(row.enabled?row.flex>.004:row.flex===0);for(const d of row.offset)assert(row.enabled?d>.001:d<1e-6)}
} finally {await browser.close()}
