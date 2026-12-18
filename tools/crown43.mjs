import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium'}), tag=process.argv[2]||'after'
try {
 const p=await browser.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto((process.env.TEST_SERVER||'http://127.0.0.1:5656')+'/portrait.html');await p.waitForFunction(()=>window.draw)
 const snapshot=await p.evaluate(()=>{
  draw({cases:[5,8,24,30,40,52,81,74,53,75,84,86].map(index=>({index,yaw:-.89,color:'#b8accb'})),size:320,columns:4});return sheet.toDataURL()
 })
 writeFileSync(`qa/crown43-${tag}.png`,Buffer.from(snapshot.split(',')[1],'base64'))
 const stats=await p.evaluate(async()=>{
  const T=await import('/node_modules/three/build/three.module.js'),{hair,hairNames}=await import('/src/entities/Hair.ts'),{face}=await import('/src/entities/FaceGenerator.ts'),{initial}=await import('/src/core/Types.ts')
  const out=[]
  for(const body of ['female','male']){
   const f=body==='female',head=new T.Group(),look={...initial,body,hairMotion:1},paint=face(head,look)
   const origin=new T.Vector3(0,f?.02:.005,f?-.025:-.021),rays=[]
   const skull=head.getObjectByName('Kasvot');skull.material.side=T.DoubleSide
   for(const elev of [12,25,38,53,68,82])for(let i=0;i<16;i++){
    const a=(i+.17)*Math.PI/8,t=elev*Math.PI/180
    if(elev<38&&Math.cos(a)>.42)continue
    const r=new T.Raycaster(origin,new T.Vector3(Math.sin(a)*Math.cos(t),Math.sin(t),Math.cos(a)*Math.cos(t)))
    rays.push([r,r.intersectObject(skull)[0].distance])
   }
   const report={body,count:0,tests:0,hits:0,sunk:0,styles:0,motion:0,worst:0,example:[],silk:true}
   for(let id=0;id<hairNames.length;id++){
    look.hair=id; const tick=hair(head,look),group=head.getObjectByName('Hiukset'),[lining,m]=group.children
    if(!lining.geometry.attributes.silkRest&&f)report.silk=false
    let misses=0
    for(const frame of [0,9]){
     if(!frame)tick(0,0,0);else for(let i=1;i<=frame;i++)tick(i/60,1/60,1)
     for(const [r,d] of rays){
      report.tests++
      const a=r.intersectObject(m).at(-1)?.distance
      if(!a)continue
      report.hits++
      const diff=(a-d)*1000
      if(diff<0){if(!frame)report.sunk++;else report.motion++;misses++;report.worst=Math.min(diff,report.worst)}
     }
    }
    if(misses)report.styles++
    if(misses||[5,8,24,52,81].includes(id))report.example.push([id,misses])
    for(const o of group.children){o.geometry.dispose();o.material.dispose()}
    head.remove(group);report.count++
   }
   out.push(report)
  }
  return out
 })
 console.log(JSON.stringify(stats),errors);writeFileSync(`qa/crown43-${tag}.json`,JSON.stringify(stats,null,2));assert.deepEqual(errors,[])
 for(const row of stats){assert.equal(row.count,200);assert(row.hits>25000);assert(row.sunk===0 && row.motion===0 && row.silk,JSON.stringify(row))}
}finally{await browser.close()}
