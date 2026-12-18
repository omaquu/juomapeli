import {page,browser,errors} from './play.mjs'
import assert from 'node:assert/strict'
try {
 const p=await page(1400,900);await p.click('#dress')
 for(const body of ['female','male']){
  await p.selectOption('#body',body);await p.click('#tab2');await p.selectOption('#hair','5');await p.locator('#hairMotion').press('Home');await p.click('#tab1')
  async function measure(k,key){
   await p.locator('#'+k).press(key)
   await p.waitForFunction(([k,v])=>game.net.me.look[k]===v,[k,key==='Home'?-1:1]);await p.waitForTimeout(140)
   return p.evaluate(()=>{
    const group=game.actors.get(game.net.me.id).actor.root.getObjectByName('Hiukset'), mesh=group.children[1], head=group.parent
    const pos=mesh.geometry.attributes.position, v=head.position.clone();head.updateWorldMatrix(true,true)
    let x=0,local=0,count=0
    for(let i=0;i<pos.count;i++){
     v.fromBufferAttribute(pos,i)
     if(v.z>.025&&Math.abs(v.x)>.045&&Math.abs(v.x)<.115&&v.y>-.025&&v.y<.03){local+=Math.abs(v.x);count++}
     x=Math.max(x,Math.abs(v.x))
    }
    const hairScale=mesh.getWorldScale(v).x, faceScale=head.getObjectByName('Kasvot').getWorldScale(v).x
    return {id:group.uuid,width:x*hairScale,ratio:hairScale/faceScale,temple:local/count,geo:mesh.geometry.uuid}
   })
  }
  const small=await measure('headSize','Home'),large=await measure('headSize','End'),back=await measure('headSize','Home')
  const narrow=await measure('faceWidth','Home'),wide=await measure('faceWidth','End'),repeat=await measure('faceWidth','Home')
  console.log(body,small.width,large.width,small.ratio,large.ratio,narrow.temple,wide.temple)
  assert.equal(small.id,wide.id);assert.equal(small.geo,large.geo);assert(Math.abs(small.width-back.width)<1e-7)
  assert(Math.abs(large.width/small.width-11/9)<.00001&&small.ratio===1&&large.ratio===1)
  assert.notEqual(narrow.geo,wide.geo);assert.equal(narrow.temple,repeat.temple);assert(wide.temple>narrow.temple)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
