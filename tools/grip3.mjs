import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chromium',args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:1280,height:720}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.route('**/favicon.ico',r=>r.fulfill({status:204}));p.on('response',r=>{if(r.status()>=400)console.error(r.url())})
 await p.goto((process.env.DEV||'http://127.0.0.1:5521')+'/actor.html');await p.waitForFunction(()=>window.actors)
 const data=await p.evaluate(async()=>{
  const {Team,standing}=await import('/src/entities/Team.ts'),{initial}=await import('/src/core/Types.ts')
  show({frames:0});for(const a of actors)a.dispose()
  const active=['male','female'].map((body,i)=>new Team(scene,{...initial,body,hair:i?151:0},i?'paper':'bags',undefined,'test'))
  cam.position.set(-2.2,1.56,-3.9);cam.lookAt(0,1.12,0)
  const out=[];let time=0
  for(const step of [-1,0,1,2,3,-1]){
   const climbing=step<0?undefined:{hand:['A','D','A','Space'][step],step,total:4,progress:step/4,mountain:false}
   for(let j=0;j<28;j++){
    time+=1/60
    active.forEach((v,i)=>v.draw(1/60,{pose:{...standing(0),time,x:i?-.6:.6,climbing},bottles:new Float32Array(),rig:new Float32Array()},true))
   }
   renderer.render(scene,cam)
   if(step===1)window.snapA=renderer.domElement.toDataURL();if(step===2)window.snapD=renderer.domElement.toDataURL()
   out.push(active.map(({actor:a,bag})=>{
    const hands=[13,14].map(i=>a.root.worldToLocal(a.rig.joints[i].getWorldPosition(new T.Vector3())).toArray())
    return {hand: hands.map(v=>v[1]),d: hands.map(v=>v[2]),bag:bag.bags[0].position.toArray()}
   }))
  }
  active.forEach(a=>a.dispose());return out
 })
 for(const name of ['snapA','snapD']){const src=await p.evaluate(k=>window[k],name);(await import('node:fs')).writeFileSync(`qa/grip3-${name}.png`,Buffer.from(src.split(',')[1],'base64'))}
 console.log(JSON.stringify(data));assert.deepEqual(errors,[])
 for(const i of [0,1]){
  const [idle,start,left,right,launch,back]=data.map(row=>row[i]);assert(start.bag[1]>1.30 && start.bag[2]<-.04)
  assert(left.hand[0]>left.hand[1]+.12);assert(right.hand[1]>right.hand[0]+.12);assert(launch.hand.every(v=>v>1.41));assert(Math.abs(back.bag[1]-idle.bag[1])<.07)
 }
}finally{await b.close()}