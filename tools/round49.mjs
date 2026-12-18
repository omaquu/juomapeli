// node tools/devLocal.mjs 5741   then   node tools/round49.mjs [tag]
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const tag=process.argv[2]||'after'
const browser=await chromium.launch({channel:'chromium'})
try {
 const page=await browser.newPage({viewport:{width:720,height:800}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.goto((process.env.TEST_SERVER||'http://127.0.0.1:5741')+'/kit.html')
 await page.waitForFunction(()=>window.actors?.length)
 const {png,rows,checks,mesh}=await page.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'), Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const sheet=document.createElement('canvas'), ctx=sheet.getContext('2d')
  sheet.width=1620; sheet.height=1840
  const cam=new T.OrthographicCamera(-.22,.22,.244,-.244,.1,10)
  const make=(l,r=l,chest=1)=>{
   const a=new Actor({...initial,body:'female',color:'#fff5af',accent:'#ffffff',pattern:4,upperTightness:.5,patternBottom:1,outfit:11,bottom:11,bottomColor:'#152856',accentBottom:'#ffdc95',hair:151,kitMask:3,motion:1,chest,chestLeft:l,chestRight:r})
   scene.add(a.root); a.root.updateMatrixWorld(true)
   const {upper,skirt,lower,skin}=parts(a)
   for(const part of [upper,lower,skirt])if(!part?.visible||part.material.transparent||part.skeleton!==skin.skeleton)throw Error('missing opaque kit')
   return a
  }
  const base=make(0,0,0), ref=parts(base).skin.geometry.attributes.tailoring
  base.dispose()
  const rows=[],checks=[],mesh={},samples=new Map(),v=new T.Vector3()
  function edges(m,l,r,frame){
   const idx=m.geometry.index.array, t=m.geometry.attributes.tailoring, band=[], points={}, faces=[]
   for(let i=0;i<ref.count;i++){
    const x=ref.getX(i), y=ref.getY(i), z=ref.getZ(i)
    if(Math.abs(x)>.15||y<1.216||y>1.36||z<.035)continue
    const v=band[i]=m.getVertexPosition(i,new T.Vector3()).applyMatrix4(m.matrixWorld).multiplyScalar(1000)
    points[i]=[x*1000,y*1000,z*1000,t.getX(i)*1000,t.getY(i)*1000,t.getZ(i)*1000,...v.toArray()]
   }
   const adj=new Map(), normals=[], bad=[]
   let min=1,boundary=0
   for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2]
    if(!band[a]||!band[b]||!band[c])continue
    const n=band[b].clone().sub(band[a]).cross(band[c].clone().sub(band[a])).normalize()
    faces.push([a,b,c]);normals.push(n)
    for(const [u,w] of [[a,b],[b,c],[c,a]]){
     const key=Math.min(u,w)*ref.count+Math.max(u,w)
     if(!adj.has(key)){adj.set(key,{n,u,w}); continue}
     const d=adj.get(key).n.dot(n);adj.delete(key)
     if(ref.getY(u)>1.327||ref.getY(u)<1.238)continue
     if(d<0)bad.push([u,w,+d.toFixed(3)])
     min=Math.min(d,min)
    }
   }
   for(const {u,w} of adj.values())if([u,w].every(i=>ref.getY(i)>1.238&&ref.getY(i)<1.327&&Math.abs(ref.getX(i))<.13&&ref.getZ(i)>.064))boundary++
   checks.push({l,r,frame,turns:bad.length,min,boundary,faces:faces.length,worst:bad.sort((a,b)=>a[2]-b[2]).slice(0,4).map(([u,w,d])=>[u,w,d,...points[u].slice(0,3).map(Math.round)])})
   if(frame===0&&l===r)mesh[l]={faces,points,bad}
  }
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
   edges(m,l,rr,0)
   for(const sign of [1,-1])measure(m,l,rr,sign)
   if(l===rr)samples.set(l,t.array.slice())
   else for(let i=0;i<t.count;i++)for(let j=0;j<3;j++)if(t.array[4*i+j]!==samples.get(ref.getX(i)>0?l:rr)[4*i+j])throw Error('opposite drift '+i)
   if(col<4){
    ctx.fillStyle='#153149';ctx.fillRect(col*405,0,405,40);ctx.fillStyle='#fff';ctx.font='bold 20px sans-serif';ctx.textAlign='center';ctx.fillText(`V ${l*100}   /   O ${rr*100}`,col*405+202,27)
    for(let j=0;j<2;j++){
     cam.position.set(j?3:0,1.197,j?.095:3.095);cam.lookAt(0,1.197,.095)
     r.render(scene,cam); ctx.drawImage(r.domElement,col*405,40+j*450,405,450)
    }
   }
   const {upper,skirt,lower}=parts(a)
   for(let frame=1;frame<=36;frame++){
    a.update(1/60,{time:frame/60,speed:7,air:false,down:false,crawl:false,mud:false,balance:0},'runner');a.root.updateMatrixWorld(true)
    const start=performance.now()
    while([upper,skirt,lower].some(m=>(m.userData.cloth?.frames??0)<frame-1)){
     if(performance.now()-start>15000)throw Error('missing cloth reply '+[frame,upper.userData.cloth?.frames,lower.userData.cloth?.frames,skirt.userData.cloth?.frames])
     await new Promise(resolve=>setTimeout(resolve,1))
    }
    edges(m,l,rr,frame)
    if(frame===30&&col<4)for(let j=0;j<2;j++){
     cam.position.set(j?3:0,1.197,j?.15:3.15);cam.lookAt(0,1.197,.15)
     r.render(scene,cam); ctx.drawImage(r.domElement,col*405,940+j*450,405,450)
    }
   }
   a.dispose()
  }
  return {png:sheet.toDataURL(),rows,checks,mesh}
 })
 console.table(checks.filter(c=>c.frame===0||c.frame===30))
 if(process.env.DUMP)writeFileSync(`qa/round49-${tag}-mesh.json`,JSON.stringify(mesh))
 console.table(rows.map(({arc,...x})=>x))
 writeFileSync(`qa/round49-${tag}.png`,Buffer.from(png.split(',')[1],'base64'))
 writeFileSync(`qa/round49-${tag}.json`,JSON.stringify({rows,checks,errors},null,2))
 assert.deepEqual(errors,[])
 for(const c of checks)assert(c.turns===0&&c.boundary===0,'folded or split faces')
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