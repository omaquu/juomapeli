import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium'}), tag=process.argv[2]||'after'
try {
 const page=await browser.newPage({viewport:{width:520,height:650}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.goto((process.env.TEST_SERVER||'http://127.0.0.1:5658')+'/kit.html');await page.waitForFunction(()=>window.actors)
 const {png,stats}=await page.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'), Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=1440;canvas.height=1350
  const cam=new T.OrthographicCamera(-.39,.39,.4875,-.4875,.1,10)
  const make=(l,r,outfit=11)=>new Actor({...initial,body:'female',color:'#bc2935',accent:'#ffcf7e',bottomColor:'#263967',pattern:1,patternBottom:4,outfit,bottom:11,hair:151,kitMask:3,motion:1,chest:Math.min(1,Math.max(l,r)),chestLeft:l,chestRight:r})
  const stats=[]
  function measure(m){
   const {position:p,uv,tailoring:t}=m.geometry.attributes,points=[],sides=[],rear=[],twin=m.geometry.userData.twin
   for(let i=0;i<t.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.bindMatrix).multiplyScalar(.0113)
    if(!Number.isFinite(v.x+v.y+v.z))throw Error('non-finite point')
    if(twin[i]!==i||uv.getX(i)>.00001||t.getW(i)>.001||t.getY(i)>1.335)continue
    if(v.z>.095&&Math.abs(v.x)<.09)points.push(v)
    if(v.z<-.035&&Math.abs(v.x)<.08)rear.push(v)
    if(Math.abs(v.z)<.024)sides.push(v)
   }
   const avg=arr=>+((arr.reduce((s,v)=>s+v.y,0)/arr.length)*1000).toFixed(2)
   // Measure the sewn outer surface at both yoke lines, independently of metadata.
   const lengths=[-.057,.057].map(x=>{
    const hits=[],idx=m.geometry.index.array,v=new T.Vector3(),w=new T.Vector3()
    for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
     const a=idx[i+k],b=idx[i+(k+1)%3];if(twin[a]!==a||twin[b]!==b)continue
     v.fromBufferAttribute(p,a).applyMatrix4(m.bindMatrix).multiplyScalar(.0113);w.fromBufferAttribute(p,b).applyMatrix4(m.bindMatrix).multiplyScalar(.0113)
     if(v.x<=x&&x<w.x){const q=v.clone().lerp(w,(x-v.x)/(w.x-v.x));if(q.z>.045&&q.y<1.435)hits.push(q)}
    }
    hits.sort((a,b)=>a.y-b.y);let sum=0
    for(let j=1;j<hits.length;j++){
     const a=hits[j-1],b=hits[j];if(a.y>=1.410)break
     sum+=a.distanceTo(b)*Math.min(1,(1.41-a.y)/(b.y-a.y||1e-8))
    }
    return Math.round(sum*1000)
   })
   return {front:avg(points),side:avg(sides),back:avg(rear),center:avg(points.filter(p=>Math.abs(p.x)<.032)),n:points.length,mmL:lengths[1],mmR:lengths[0]}
  }
  for(const [col,[l,rr]] of [[0,0],[1,1],[1.6,1.6],[2,2],[2,1],[1,2]].entries()){
   const ctrl=make(l,rr,5),actor=make(l,rr);scene.add(actor.root);actor.root.updateMatrixWorld(true)
   const {upper,skin}=parts(actor),ref=parts(ctrl).skin.geometry.attributes.tailoring,shaped=skin.geometry.attributes.tailoring
   let compression=0,medial=0,drift=0
   for(let i=0;i<ref.count;i++){
    const x=Math.abs(ref.getX(i)),y=ref.getY(i),z=ref.getZ(i)
    if(y>1.24&&y<1.38&&z>.12){compression=Math.max(compression,z-shaped.getZ(i));medial=Math.max(medial,x-Math.abs(shaped.getX(i)))}
    // A changed sleeve cut intentionally moves its own elastic contact.
    // Guard the entire lower body and the back of the torso, not the cuffs.
    if(y<1.16||(z<0 && x<.16))drift=Math.max(drift,Math.abs(shaped.getZ(i)-z))
   }
   stats.push({l,r:rr,...measure(upper),compression:compression*1000,medial:medial*1000,drift,arc:upper.geometry.userData.draftLength})
   if(col<4)for(let j=0;j<3;j++){
    if(j===2)for(let k=1;k<=28;k++)actor.update(1/60,{speed:6,balance:0,time:k/60,mud:false,air:false,down:false,crawl:false,broken:0,boost:0,getup:0},'runner')
    cam.position.set(j===0?.12:j===1?2.95:-1.6,1.25,j===0?3:j===1?.7:2.9);cam.lookAt(0,1.25,.04);r.render(scene,cam)
    ctx.drawImage(r.domElement,col*360,j*450,360,450)
   }
   ctrl.dispose();actor.dispose()
  }
  return {stats,png:canvas.toDataURL()}
 })
 console.table(stats);writeFileSync(`qa/crop46-${tag}.png`,Buffer.from(png.split(',')[1],'base64'));writeFileSync(`qa/crop46-${tag}.json`,JSON.stringify(stats,null,2))
 assert.deepEqual(errors,[])
 const [zero,mid,high,max,l,r]=stats
 assert(stats.every(s=>Math.abs(s.mmL-218)<=2&&Math.abs(s.mmR-218)<=2),'measured panel length')
 assert(max.compression>6&&max.medial>5,'shirt pressure');assert(max.front>zero.front+25,'front consumption');assert(max.front>max.side+25)
 // The free back now takes some, but less than half, of the rise.
 assert(Math.abs(l.front-r.front)<5&&max.back-zero.back>4&&max.back-zero.back<(max.front-zero.front)*.5);assert(stats.every(s=>s.drift===0&&s.arc===max.arc&&s.n>10))
} finally {await browser.close()}