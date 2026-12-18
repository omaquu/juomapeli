import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium'}), tag=process.argv[2]||'after'
try {
 const page=await browser.newPage({viewport:{width:520,height:610}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.goto((process.env.TEST_SERVER||'http://127.0.0.1:5658')+'/kit.html');await page.waitForFunction(()=>window.actors)
 const {png,stats}=await page.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'), Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=1440;canvas.height=844
  const cam=new T.OrthographicCamera(-.28,.28,.33,-.33,.1,10)
  const make=(master,size,outfit=0,belly=0)=>new Actor({...initial,body:'female',color:'#e63830',accent:'#ffdc95',outfit,bottom:0,hair:151,kitMask:3,motion:0,chest:master,chestLeft:size,chestRight:size,belly})
  const base=make(0,0),geo=parts(base).skin.geometry,ref=geo.attributes.tailoring,idx=geo.index.array
  // Trace the same vertical material sections on the actual triangle mesh. Compare
  // their shaped XYZ to the fixed, underlying torso at that lateral position.
  function section(x,lo,hi){
   const samples=[]
   for(let j=0;j<idx.length;j+=3){
    const tri=[idx[j],idx[j+1],idx[j+2]]
    if(tri.some(i=>ref.getZ(i)<.035))continue
    for(let k=0;k<3;k++){
     const a=tri[k],b=tri[(k+1)%3],xa=ref.getX(a),xb=ref.getX(b)
     if(!(xa<=x&&x<xb))continue
     const t=(x-xa)/(xb-xa),y=ref.getY(a)*(1-t)+ref.getY(b)*t
     if(y>=lo&&y<hi)samples.push({a,b,t,y})
    }
   }
   return samples.sort((a,b)=>a.y-b.y)
  }
  function profile(m,x){
   const t=m.geometry.attributes.tailoring,V=T.Vector3
   const point=({a,b,t:s})=>new V().fromBufferAttribute(t,a).lerp(new V().fromBufferAttribute(t,b),s)
   const path=section(x,1.244,1.37).map(point),apex=path.reduce((a,b)=>a.z>b.z?a:b)
   let total=0,contact=0,minGap=1,low=10
   for(let i=1;i<=path.indexOf(apex);i++){
    const a=path[i-1],b=path[i],n=Math.ceil(a.distanceTo(b)*1000),ds=a.distanceTo(b)/n
    for(let j=0;j<n;j++){
     const p=a.clone().lerp(b,(j+.5)/n)
     low=Math.min(low,p.y);total+=ds
     if(p.y>1.244)continue
     const rows=section(p.x,1.06,1.245).map(point),k=rows.findIndex(r=>r.y>=p.y)
     if(k<=0)continue
     const u=rows[k-1],v=rows[k],gap=p.z-(u.z+(v.z-u.z)*(p.y-u.y)/(v.y-u.y))
     minGap=Math.min(gap,minGap);if(gap>=-.001 && gap<.005)contact+=ds
    }
   }
   const near=path.filter(v=>v.z>apex.z-.01).map(v=>v.y)
   return {x,contact:+(contact/total*100).toFixed(2),minGap:minGap===1?null:+(minGap*1000).toFixed(2),height:Math.round(apex.y*1000),depth:Math.round(apex.z*1000),low:Math.round(low*1000),round:Math.round(1000*(Math.max(...near)-Math.min(...near)))}
  }
  const stats=[]
  for(const [col,[master,size]] of [[1,1],[1,1.5],[1,2],[0,2]].entries()){
   const actor=make(master,size);scene.add(actor.root);actor.root.updateMatrixWorld(true)
   for(const x of [.05,.061,.071,-.05,-.061,-.071])stats.push({master,size,...profile(parts(actor).skin,x)})
   for(let j=0;j<2;j++){
    cam.position.set(j?1:3,1.219,j?2.75:.095);cam.lookAt(0,1.219,.04);r.render(scene,cam)
    ctx.drawImage(r.domElement,col*360,j*422,360,422)
   }
   actor.dispose()
  }
  base.dispose();return {stats,png:canvas.toDataURL()}
 })
 console.table(stats);writeFileSync(`qa/drape44-${tag}.png`,Buffer.from(png.split(',')[1],'base64'));writeFileSync(`qa/drape44-${tag}.json`,JSON.stringify(stats,null,2))
 assert.deepEqual(errors,[])
 const max=stats.filter(s=>s.size===2&&s.master===1)
 const mean=max.reduce((s,v)=>s+v.contact,0)/max.length
 console.log('Mean lower arc within 5 mm of torso:',mean,'%')
 // The 4.4 contact target was superseded by the 160 drop limit. Keep the
 // historical measurement available for comparisons against a 4.4 server.
 if(process.argv.includes('--legacy44'))assert(Math.abs(mean-45)<3)
 for(const row of max){
   if(process.argv.includes('--legacy44'))assert(row.height<1245)
   else assert(row.low>1180 && row.low<1190,'expected 160 equilibrium')
   assert(row.round>40&&row.minGap!==null&&row.minGap>=-1)
 }
} finally {await browser.close()}
