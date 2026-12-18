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
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=1280;canvas.height=1200
  const cam=new T.OrthographicCamera(-.344,.344,.43,-.43,.1,10)
  const make=(master,l,r,outfit=0)=>new Actor({...initial,body:'female',color:'#e63830',accent:'#ffdc95',outfit,bottom:0,hair:151,kitMask:3,motion:0,chest:master,chestLeft:l,chestRight:r})
  const base=make(0,0,0),ref=parts(base).skin.geometry.attributes.tailoring,stats=[]
  const samples=[]
  for(const [col,size] of [1,1.6,1.8,2,1.59,1.61,1.7,1.9].entries()){
   const actor=make(1,size,size);scene.add(actor.root);actor.root.updateMatrixWorld(true)
   const m=parts(actor).skin, t=m.geometry.attributes.tailoring
   for(const side of [1,-1]){
    let low=Infinity,lowWorld=Infinity,sideX=0,top=0,front=0,n=0,full=0
    for(let i=0;i<ref.count;i++){
     const x=ref.getX(i)*side,y=ref.getY(i),z=ref.getZ(i)
     if(x<.018||x>.14||y<1.247||y>1.396||z<.065)continue
     const v=m.getVertexPosition(i,new T.Vector3()).applyMatrix4(m.matrixWorld)
     low=Math.min(low,t.getY(i));lowWorld=Math.min(lowWorld,v.y)
     if(t.getZ(i)>.115)sideX=Math.max(sideX,t.getX(i)*side)
     if(x>.036 && x<.094 && y>1.318 && y<1.36){top+=t.getY(i);full+=t.getZ(i);n++}
     front=Math.max(front,t.getZ(i))
    }
    stats.push({size,side,low:low*1000,lowWorld:lowWorld*1000,width:sideX*1000,upper:top*1000/n,full:full*1000/n,peak:front*1000})
   }
   if(col<4)for(let j=0;j<3;j++){
    let kit
    if(j===2){actor.root.removeFromParent();kit=make(1,size,size,9);scene.add(kit.root)}
    cam.position.set(j===0?3:j===1?.26:1.75,1.31,j===0?.12:3);cam.lookAt(0,1.31,.04);r.render(scene,cam)
    ctx.drawImage(r.domElement,col*320,j*400,320,400);kit?.dispose()
   }
   if(size===1.6||size===2)samples.push(t.array.slice())
   actor.dispose()
  }
  for(const side of [1,-1]){
   const actor=make(1,side===1?2:1.6,side===1?1.6:2),t=parts(actor).skin.geometry.attributes.tailoring
   for(let i=0;i<t.count;i++)for(let j=0;j<3;j++)if(t.array[4*i+j]!==samples[+(side*ref.getX(i)>0)][4*i+j])throw Error('opposite side drift '+i)
   actor.dispose()
  }
  base.dispose();return {stats,png:canvas.toDataURL()}
 })
 console.table(stats.filter(x=>x.side===1));writeFileSync(`qa/fit45-${tag}.png`,Buffer.from(png.split(',')[1],'base64'));writeFileSync(`qa/fit45-${tag}.json`,JSON.stringify(stats,null,2))
 assert.deepEqual(errors,[])
 for(const sign of [1,-1]){
  const rows=stats.filter(x=>x.side===sign&&x.size>=1.6).sort((a,b)=>a.size-b.size),anchor=rows[0],end=rows.at(-1)
  for(const [i,row] of rows.entries()){
   assert(Math.abs(row.low-anchor.low)<.05&&Math.abs(row.lowWorld-anchor.lowWorld)<.3,'drop beyond 160')
   if(i)assert(row.width>rows[i-1].width&&row.upper>rows[i-1].upper,'upper or side stalled')
  }
  assert(end.width>anchor.width+6&&end.upper>anchor.upper+6&&Math.abs(end.peak-anchor.peak)<1)
 }
}finally{await browser.close()}
