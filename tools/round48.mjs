// node tools/devLocal.mjs 5721   then   node tools/round48.mjs [tag]
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const tag=process.argv[2]||'after'
const browser=await chromium.launch({channel:'chromium'})
try {
 const page=await browser.newPage({viewport:{width:720,height:800}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.goto((process.env.TEST_SERVER||'http://127.0.0.1:5721')+'/kit.html')
 await page.waitForFunction(()=>window.actors?.length)
 const {png,rows}=await page.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'), Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const sheet=document.createElement('canvas'), ctx=sheet.getContext('2d')
  sheet.width=1620; sheet.height=940
  const cam=new T.OrthographicCamera(-.27,.27,.3,-.3,.1,10)
  const make=(l,r=l,chest=1)=>{
   const a=new Actor({...initial,body:'female',color:'#e63830',accent:'#ffdc95',pattern:10,patternBottom:1,outfit:11,bottom:11,bottomColor:'#152856',accentBottom:'#ffdc95',hair:151,kitMask:3,motion:0,chest,chestLeft:l,chestRight:r})
   scene.add(a.root); a.root.updateMatrixWorld(true)
   const {upper,skirt,lower,skin}=parts(a)
   for(const part of [upper,lower,skirt])if(!part?.visible||part.material.transparent||part.skeleton!==skin.skeleton)throw Error('missing opaque kit')
   return a
  }
  const base=make(0,0,0), ref=parts(base).skin.geometry.attributes.tailoring
  base.dispose()
  const rows=[],samples=new Map(),v=new T.Vector3()
  function measure(m,l,r,sign){
   const t=m.geometry.attributes.tailoring,idx=m.geometry.index.array,band=[]
   let low=Infinity,world=Infinity,peak=0,width=0,ribs=0
   for(let i=0;i<ref.count;i++){
    const x=ref.getX(i)*sign,y=ref.getY(i),z=ref.getZ(i)
    if(x<0||x>.145||y<1.125||y>1.396||z<.05)continue
    if(y<=1.245)ribs=Math.max(ribs,Math.hypot(t.getX(i)-ref.getX(i),t.getY(i)-y,t.getZ(i)-z))
    if(y<1.247)continue
    m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld)
    band[i]={x:v.x*sign*1000,y:v.y*1000,z:v.z*1000}
    low=Math.min(low,t.getY(i)*1000);world=Math.min(world,v.y*1000);peak=Math.max(peak,t.getZ(i)*1000)
    if(t.getZ(i)>.115)width=Math.max(width,t.getX(i)*sign*1000)
   }
   // Intersect the actual posed edges at each millimetre of the front projection.
   const arc=Array(151).fill(Infinity)
   for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
    const a=band[idx[i+k]], b=band[idx[i+(k+1)%3]]
    if(!a||!b||a.x>=b.x)continue
    for(let x=Math.max(0,Math.ceil(a.x));x<=Math.min(150,b.x);x++)arc[x]=Math.min(arc[x],a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x))
   }
   const bottom=arc.indexOf(Math.min(...arc)),rise=dx=>+(arc[bottom+dx]-world).toFixed(2)
   const flat=arc.filter(y=>y<=world+2).length
   rows.push({l,r,sign,low,world,peak,width,ribs,bottom,flat,inner:rise(-27),outer:rise(27),arc:arc.map(y=>+(y-world).toFixed(2))})
  }
  for(const [col,[l,rr]] of [[1,1],[1.6,1.6],[2,2],[2,1],[1,2]].entries()){
   const a=make(l,rr),m=parts(a).skin,t=m.geometry.attributes.tailoring
   for(const sign of [1,-1])measure(m,l,rr,sign)
   if(l===rr)samples.set(l,t.array.slice())
   else for(let i=0;i<t.count;i++)for(let j=0;j<3;j++)if(t.array[4*i+j]!==samples.get(ref.getX(i)>0?l:rr)[4*i+j])throw Error('opposite drift '+i)
   if(col<4){
    ctx.fillStyle='#153149';ctx.fillRect(col*405,0,405,40);ctx.fillStyle='#fff';ctx.font='bold 20px sans-serif';ctx.textAlign='center';ctx.fillText(`V ${l*100}   /   O ${rr*100}`,col*405+202,27)
    for(let j=0;j<2;j++){
     cam.position.set(j?3:0,1.21,j?.05:3.05);cam.lookAt(0,1.21,.05)
     r.render(scene,cam); ctx.drawImage(r.domElement,col*405,40+j*450,405,450)
    }
   }
   a.dispose()
  }
  return {png:sheet.toDataURL(),rows}
 })
 console.table(rows.map(({arc,...x})=>x))
 writeFileSync(`qa/round48-${tag}.png`,Buffer.from(png.split(',')[1],'base64'))
 writeFileSync(`qa/round48-${tag}.json`,JSON.stringify({rows,errors},null,2))
 assert.deepEqual(errors,[])
 for(const row of rows){
  assert.equal(row.ribs,0,'rib drift')
  assert(row.flat<=36 && row.inner>4 && row.outer>4,'flat lower edge')
  const size=row.sign===1?row.l:row.r
  const anchor=rows.find(x=>x.sign===row.sign && x.l===1.6 && x.r===1.6)
  if(size===2){
   assert(Math.abs(row.low-anchor.low)<.05 && Math.abs(row.world-anchor.world)<.3,'drop beyond 160')
   assert(row.width>anchor.width && Math.abs(row.peak-anchor.peak)<1,'side expansion changed the profile')
  }
 }
}finally{await browser.close()}
