import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium'}),tag=process.argv[2]||'latest'
try{
 const page=await browser.newPage({viewport:{width:520,height:610}}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await page.routeWebSocket('**/*',()=>{})
 await page.goto((process.env.TEST_SERVER||'http://127.0.0.1:5658')+'/kit.html');await page.waitForFunction(()=>window.actors)
 const {png,stats,arms,sweat}=await page.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'),Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');sheet.width=1560;sheet.height=1830
  const cam=new T.OrthographicCamera(-.365,.365,.428,-.428,.1,10)
  const stats=[],arms=[],sweat=[]
  function measure(m){
   const {position:p,uv,tailoring:t}=m.geometry.attributes,front=[],back=[],side=[],twin=m.geometry.userData.twin
   for(let i=0;i<t.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.bindMatrix).multiplyScalar(.0113)
    if(!Number.isFinite(v.x+v.y+v.z))throw Error('non-finite point')
    if(twin[i]!==i||uv.getX(i)>.00001||t.getW(i)>.001||t.getY(i)>1.33)continue
    if(Math.abs(v.x)<.039)(v.z>0?front:back).push(v)
    if(Math.abs(v.z)<.024)side.push(v)
   }
   const avg=(arr,k='y')=>Math.round(arr.reduce((s,v)=>s+v[k],0)/arr.length*1000)
   return {front:avg(front),back:avg(back),side:avg(side),depth:avg(front,'z')}
  }
  function view(a,i,j,angle,cy=1.175){
   cam.position.set(Math.sin(angle)*3,cy,Math.cos(angle)*3+.06);cam.lookAt(0,cy,.06);r.render(scene,cam)
   ctx.drawImage(r.domElement,i*312,j*366,312,366)
  }
  for(const [col,cut] of [4,0,5,6,11,1,2,3,7,8,10].entries())for(const val of [0,1,2]){
   const a=new Actor({...initial,hair:151,body:'female',color:'#ca3329',accent:'#ffdc95',pattern:cut===11?10:0,bottomColor:'#182754',patternBottom:1,kitMask:3,motion:0,chest:Math.min(1,val),chestLeft:val,chestRight:val,outfit:cut,bottom:cut===10?10:11});scene.add(a.root);a.root.updateMatrixWorld(true)
   const {skin,upper,lower}=parts(a)
   stats.push({cut,val,...measure(upper),tucked:upper.geometry.userData.tucked})
   if(col<5){
    if(val===1)view(a,col,0,.03)
    if(val===2){view(a,col,1,.03);view(a,col,2,1.52);view(a,col,3,2.94)}
   }
   if(val===2&&col===0){
    const gl=r.getContext(),frames=[]
    for(const [i,surfacePreview] of ['clear','sweat','soaked'].entries()){
     a.surface({surfacePreview},.016);view(a,i,4,.02)
     const pix=new Uint8Array(520*610*4);gl.readPixels(0,0,520,610,gl.RGBA,gl.UNSIGNED_BYTE,pix);frames.push(pix)
     let peak=0,hot=0,high=0
     for(let j=0;j<pix.length;j+=4){const d=pix[j+2]-frames[0][j+2];peak=Math.max(d,peak);if(d>30)hot++;if(d>55)high++}
     sweat.push({surfacePreview,peak,hot,high})
    }
    const shader=r.properties.get(lower.material).uniforms
    if(shader)stats.at(-1).lining=lower.material.userData.lining
   }
   a.dispose()
  }
  for(const body of ['female','male'])for(const wrist of [-1,0,1]){
   const a=new Actor({...initial,body,wrist,outfit:0,bottom:0,motion:0});scene.add(a.root);a.root.updateMatrixWorld(true)
   const {skin}=parts(a),s=skin.skeleton,t=skin.geometry.attributes.tailoring,idx=skin.geometry.index.array,V=T.Vector3
   for(const side of [0,1]){
    function pivot(j){return new V().setFromMatrixPosition(s.boneInverses[s.bones.indexOf(a.rig.joints[j])].clone().invert()).multiplyScalar(body==='female'?.0113:1.84)}
    const start=pivot(4+side*2),end=pivot(13+side),axis=end.clone().sub(start).normalize(),u=new V(),v=new V()
    const widths=[0,.18,.3,.5,.75,.94,1.12].map(h=>{
     const o=start.clone().lerp(end,h);let lo=10,hi=-10
     for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){
      u.fromBufferAttribute(t,idx[i+k]).sub(o);v.fromBufferAttribute(t,idx[i+(k+1)%3]).sub(o)
      const x=u.dot(axis),y=v.dot(axis);if((x<0)===(y<0))continue
      u.lerp(v,x/(x-y));if(u.length()>.093)continue
      lo=Math.min(lo,u.z);hi=Math.max(hi,u.z)
     }
     return +((hi-lo)*1000).toFixed(2)
    });arms.push({body,wrist,side,widths})
   }
   if(wrist===1)view(a,body==='female'?3:4,4,.05,1.19)
   a.dispose()
  }
  return {stats,arms,sweat,png:sheet.toDataURL()}
 })
 writeFileSync(`qa/fit48-${tag}.png`,Buffer.from(png.split(',')[1],'base64'));writeFileSync(`qa/fit48-${tag}.json`,JSON.stringify({stats,arms,sweat,errors},null,2))
 console.table(stats.filter(s=>s.cut===4||s.val===2));console.log(arms.filter(s=>!s.side).map(s=>s.widths),sweat)
 assert.deepEqual(errors,[])
 for(const cut of [0,1,2,3,4,5,6,11]){
  const [base,mid,max]=stats.filter(r=>r.cut===cut)
  assert(max.back>base.back+3&&max.front-base.front>max.back-base.back,`hem balance ${cut}`)
  if(cut===4)assert(mid.front>1120&&max.front>mid.front+8&&max.depth>138,'mesh clearance')
 }
 for(const row of arms.filter(s=>s.wrist===1)){
  const [base]=arms.filter(s=>s.wrist===0&&s.side===row.side&&s.body===row.body),d=row.widths.map((w,i)=>w-base.widths[i]);assert(d[1]>d[3]&&d[3]>d[5]&&d[5]>0&&Math.abs(d[6])<.1,JSON.stringify(row))
 }
 assert(sweat[1].high>30,'specular spots');assert(stats.find(r=>r.cut===4&&r.val===2).lining)
}finally{await browser.close()}