// Run with node tools/devLocal.mjs 5462 in another terminal.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
  const page=await browser.newPage({viewport:{width:1000,height:820}}), errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto((process.env.TEST_SERVER||'http://127.0.0.1:5462')+'/kit.html')
  await page.waitForFunction(()=>window.actors)
  await page.evaluate(async()=>{
    const {initial}=await import('/src/core/Types.ts')
    // Freeze only this fixture's clock. In live mode step the actual wiggle clock too.
    let ms=Date.now();Date.now=()=>ms
    window.sample=(hz,motion,live=false)=>{
      Object.assign(initial,{motion,chest:0,chestLeft:0,chestRight:0})
      show({both:true,frames:0,close:true})
      const a=actors[1], {skin:base,upper}=parts(a), spine=a.root.getObjectByName('spine003')
      const q0=spine.getWorldQuaternion(new T.Quaternion()), v=new T.Vector3()
      const sides=['L','R'].map((s,k)=>{
        const bone=a.root.getObjectByName('tits_'+s)
        if(bone.parent!==spine)throw Error('reparented joint')
        const j=base.skeleton.bones.indexOf(bone), {tailoring:t,skinWeight:w,skinIndex:b}=upper.geometry.attributes
        let best=Infinity,index,weight,count=0
        for(let i=0;i<t.count;++i)for(let l=0;l<4;l++)if(b.getComponent(i,l)===j&&w.getComponent(i,l)>.5){
          count++
          const d=v.fromBufferAttribute(t,i).distanceTo(new T.Vector3(k?-.067:.067,1.30,.166))
          if(d<best){best=d;index=i;weight=w.getComponent(i,l)}
        }
        if(!count||upper.skeleton!==base.skeleton)throw Error('no shared weights')
        return {bone,rest:bone.position.clone(),index,weight,count}
      })
      const pose={speed:8,air:false,crawl:false,down:false,mud:false,balance:0,time:0},dt=1/hz
      const peak={run:[0,0,0],turn:[0,0,0],jump:[0,0,0],brake:[0,0,0]},motionSamples=[]
      let divergence=0,settled=0,gap=0
      const point=i=>upper.getVertexPosition(i,new T.Vector3()).applyMatrix4(upper.matrixWorld)
      for(let i=0;i<5*hz;i++){
        const t=i/hz,air=t>=3&&t<3.6
        if(live)ms+=dt*1000
        pose.speed=t<4?8:0;pose.air=air;pose.time=t
        a.root.position.y=air?5*(t-3)*(3.6-t):0
        a.root.rotation.y=.62+Math.min(1,Math.max(0,t-2))*1.6
        a.update(dt,pose,'runner');a.root.updateMatrixWorld(true)
        const inv=q0.clone().multiply(spine.getWorldQuaternion(new T.Quaternion()).invert())
        const travel=sides.map(({bone,rest})=>bone.position.clone().sub(rest).multiplyScalar(spine.getWorldScale(v).x*1000).applyQuaternion(q0))
        const current=sides.map(({index})=>point(index)), save=sides.map(({bone})=>bone.position.clone()), influence=upper.morphTargetInfluences.slice()
        sides.forEach(({bone,rest})=>bone.position.copy(rest));upper.morphTargetInfluences.fill(0);spine.updateMatrixWorld(true)
        const deltas=sides.map(({index},k)=>current[k].sub(point(index)).applyQuaternion(inv).multiplyScalar(1000))
        sides.forEach(({bone},k)=>bone.position.copy(save[k]));upper.morphTargetInfluences.splice(0,influence.length,...influence);spine.updateMatrixWorld(true)
        if(t<1)continue
        const key=t<2?'run':t<3?'turn':t<4?'jump':'brake'
        if(t<2)motionSamples.push(deltas[0].y)
        for(const d of travel){
          d.toArray().forEach((value,k)=>peak[key][k]=Math.max(peak[key][k],Math.abs(value)))
          if(t>4.9)settled=Math.max(settled,d.length())
        }
        divergence=Math.max(divergence,travel[0].distanceTo(travel[1]))
        gap=Math.max(gap,...deltas.map(d=>d.length()))
      }
      a.root.position.y+=2; tickKit(a.rig.model,pose,dt)
      if(sides.some(({bone,rest})=>bone.position.distanceTo(rest)>1e-8))throw Error('teleport')
      return {hz,motion,live,peak,divergence,settled,peakShirt:gap,range:[Math.min(...motionSamples),Math.max(...motionSamples)],weights:sides.map(({weight,count})=>[weight,count])}
    }
  })
  const report=[]
  for(const args of [[60,1],[30,1],[144,1],[60,1,true],[60,0],[60,.65]]){
    const result=await page.evaluate(args=>sample(...args),args)
    report.push(result);console.log(JSON.stringify(result))
    const {peak:p,motion:m,settled,divergence,range,peakShirt}=result
    if(!m){assert.equal(peakShirt,0);assert.equal(divergence,0);continue}
    assert(p.run[1]>7*m && p.run.every(mm=>mm>1*m),'weighted XYZ stride')
    assert(p.turn[0]>3*m&&p.jump[1]>8*m&&p.brake[2]>3*m,'turn, jump or brake')
    assert(divergence>1*m&&settled<.5&&peakShirt<28*m&&range[1]-range[0]>15*m,'damping/limits')
  }
  writeFileSync('qa/bust2-motion.json',JSON.stringify(report,null,2))
  for(const [name,yaw,frame] of [['front',0,0],['profile',1.31,0],['rise',.76,75],['fall',.76,82]]){
    const metrics=await page.evaluate(async({yaw,frame})=>{
      const {initial}=await import('/src/core/Types.ts'), Actor=actors[0].constructor
      actors.splice(0).forEach(a=>a.dispose())
      const metrics=[0,1].map(i=>{
        const trim=i?1:-1
        const a=new Actor({...initial,body:'female',hair:1,hairColor:'#924534',color:'#2276ac',outfit:0,
          bottom:4,bottomColor:'#22375c',motion:frame?i:0,chest:frame?0:yaw?trim:0,
          chestLeft:frame?0:trim,chestRight:frame?0:yaw?trim:-trim})
        scene.add(a.root);actors.push(a);a.root.position.x=(i-.5)*.775;a.root.rotation.y=yaw
        for(let k=0;k<Math.max(1,frame);k++)a.update(1/60,{speed:frame?8:0,air:false,crawl:false,down:false,mud:false,balance:0,time:k/60},'runner')
        a.root.updateMatrixWorld(true)
        const {skin:base,upper}=parts(a),t=base.geometry.attributes.tailoring
        if(!base.visible||base.material.transparent||upper.material.transparent)throw Error('opaque kit')
        return [1,-1].map(s=>{
          let z=0
          for(let k=0;k<t.count;k++)if(t.getX(k)*s>.042&&t.getY(k)>1.24&&t.getY(k)<1.36)z=Math.max(z,t.getZ(k))
          return z*1000
        })
      })
      const cam=new T.OrthographicCamera(-.775,.775,.6355,-.6355,.1,10)
      cam.position.set(0,frame?1.18:1.215,4);r.render(scene,cam)
      if(r.getContext().getError())throw Error('WebGL')
      return metrics
    },{yaw,frame})
    console.log(name,metrics)
    if(!frame){
      const [[a,b],[c,d]]=metrics
      if(yaw)assert(c-a>65&&d-b>65,'master range')
      else assert(c-a>25&&b-d>25&&Math.abs(a-d)<1&&Math.abs(b-c)<1,'balanced sides')
    }
    await page.screenshot({path:`qa/bust2-${name}.png`})
  }
  assert.deepEqual(errors,[])
} finally {await browser.close()}