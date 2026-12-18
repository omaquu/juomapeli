import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium'}), tag=process.argv[2]||'current'
try {
 const page=await browser.newPage({viewport:{width:480,height:630}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.routeWebSocket('**/*',()=>{})
 await page.goto((process.env.TEST_SERVER||'http://127.0.0.1:5658')+'/kit.html');await page.waitForFunction(()=>window.actors)
 const {png,stats}=await page.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'), Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=1440;canvas.height=1890
  const cam=new T.OrthographicCamera(-.52,.52,.6825,-.6825,.1,10)
  const stats=[]
  function measure(m,top){
   const {position:p,uv,tailoring:t,skinWeight:w}=m.geometry.attributes,points=[],sides=[],rear=[],twin=m.geometry.userData.twin
   let count=0,min=Infinity,max=0
   for(let i=0;i<t.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.bindMatrix).multiplyScalar(.0113)
    if(!Number.isFinite(v.x+v.y+v.z)||Math.abs(1-w.getX(i)-w.getY(i)-w.getZ(i)-w.getW(i))>1e-5)throw Error('invalid vertex')
    if(twin[i]!==i||uv.getX(i)>.00001||t.getW(i)>.001)continue
    count++
    if(top && t.getY(i)>1.33)continue
    if(!top && t.getY(i)>.9)continue
    if(top?v.z>.085&&Math.abs(v.x)<.078:v.z>.03)points.push(v.y)
    if(top?v.z<-.015&&Math.abs(v.x)<.08:v.z<-.04)rear.push(v.y)
    if(top?Math.abs(v.z)<.024:Math.abs(v.x)>.12)sides.push(v.y)
    min=Math.min(min,v.y);max=Math.max(max,v.y)
   }
   const avg=arr=>arr.length?+(arr.reduce((s,v)=>s+v,0)/arr.length*1000).toFixed(2):0
   return {front:avg(points),side:avg(sides),back:avg(rear),count,min,max}
  }
  for(let cut=0;cut<12;cut++){
   const pair=[]
   for(const size of [0,1]){
    const l={...initial,body:'female',color:'#22788c',accent:'#fff2c7',bottomColor:'#243762',accentBottom:'#8de2ee',pattern:1,patternBottom:1,outfit:cut,bottom:cut,hair:151,kitMask:3,motion:1,chest:size,chestLeft:2*size,chestRight:2*size,hips:size,seat:size*.8,thigh:.85*size,calf:.45*size}
    const actor=new Actor(l);scene.add(actor.root);actor.root.updateMatrixWorld(true)
    const {upper,lower,skin}=parts(actor);pair.push({upper:measure(upper,true),lower:measure(lower,false)})
    if(skin===upper||skin===lower||!upper.visible||!lower.visible)throw Error('layers')
    if(size)for(let j=0;j<2;j++){
     cam.position.set(j?3:.1,1.04,j?.52:3);cam.lookAt(0,1.04,.04);r.render(scene,cam)
     ctx.drawImage(r.domElement,(cut%3*2+j)*240,Math.floor(cut/3)*465,240,315)
     if(!j){cam.position.set(.35,.78,-3);cam.lookAt(0,.78,0);r.render(scene,cam);ctx.drawImage(r.domElement,0,125,480,300,cut%3*480,315+Math.floor(cut/3)*465,240,150)}
     else {for(let f=0;f<18;f++)actor.update(1/60,{speed:6,balance:0,time:f/60,mud:false,air:false,down:false,crawl:false,broken:0,boost:0,getup:0},'runner');cam.position.set(1,.95,3);cam.lookAt(0,.95,0);r.render(scene,cam);ctx.drawImage(r.domElement,0,100,480,300,cut%3*480+240,315+Math.floor(cut/3)*465,240,150)}
    }
    actor.dispose()
   }
   stats.push({cut,neutral:pair[0],max:pair[1],lift:Math.round((pair[1].upper.front-pair[0].upper.front)*10)/10,cuff:Math.round((pair[1].lower.min-pair[0].lower.min)*1000)})
  }
  return {stats,png:canvas.toDataURL()}
 })
 console.table(stats.map(({cut,neutral,max,lift,cuff})=>({cut,front:max.upper.front,back:max.upper.back,lift,cuff,ankle:Math.round(max.lower.min*1000)})))
 writeFileSync(`qa/panels47-${tag}.png`,Buffer.from(png.split(',')[1],'base64'));writeFileSync(`qa/panels47-${tag}.json`,JSON.stringify(stats,null,2))
 assert.deepEqual(errors,[]);assert(stats.length===12)
 for(const row of stats){
  if([0,1,2,4,5,6,11].includes(row.cut))assert(row.lift>2,'no front response '+row.cut)
  // The new swim band supports the lower contour; unlike a loose jersey it can descend.
  if(row.cut===9)assert(Math.abs(row.lift)>2&&row.max.upper.front>1100&&row.max.upper.front<1300,'swim band')
  if([0,1,2,4,5,6].includes(row.cut))assert(row.cuff>=2,'no cuff response '+row.cut)
 }
} finally {await browser.close()}