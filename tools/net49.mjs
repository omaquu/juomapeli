// With node tools/devLocal.mjs 5743. No asset rebuilds or saved profile changes.
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const base=process.env.TEST_SERVER||'http://127.0.0.1:5743'
const b=await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']})
const errors=[],warnings=[],out={errors,warnings}
try{
 const p=await b.newPage({viewport:{width:640,height:640}})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-1100))}if(m.type()==='warning')warnings.push(m.text())})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 await p.goto(base+'/kit.html');await p.waitForFunction(()=>window.actors?.length)
 const {png,rows,gpu}=await p.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'),Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const W=640,gl=r.getContext(),gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');sheet.width=3*W;sheet.height=2*W
  const target=new T.WebGLRenderTarget(W,W),rows=[],marker=new T.MeshBasicMaterial({side:T.DoubleSide})
  const zone=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{female:{value:false}},vertexShader:`
   #include <common>
   #include <morphtarget_pars_vertex>
   #include <skinning_pars_vertex>
   attribute vec4 tailoring;varying vec4 pos;varying vec2 tex;
   void main(){
    pos=tailoring;tex=uv;
    #include <skinbase_vertex>
    #include <begin_vertex>
    #include <morphtarget_vertex>
    #include <skinning_vertex>
    #include <project_vertex>
   }`,fragmentShader:`varying vec4 pos;varying vec2 tex;uniform bool female;
   void main(){
     float row=(1.-tex.y)*1024.;bool back=pos.z<(female?.026:0.);
     bool bib=abs(pos.x)<(female&&!back?.062:.080) && abs(row-(back?314.:female?442.:370.))<(female&&!back?68.:90.);
     float id=tex.x<.013?(pos.w>.01?1.:pos.y<1.17?2.:3.):(tex.x>.032?(bib?4.:5.):6.);
     gl_FragColor=vec4(id/255.,0.,1.,1.);
   }`})
  const tests=[['male',0,0],['female',0,0],['male',2,0],['female',1,0],['female',10,1.35],['male',8,3.14]]
  for(const [k,[body,pattern,yaw]] of tests.entries()){
   const a=new Actor({...initial,hair:151,body,pattern,outfit:4,bottom:0,kitMask:3,color:['#d23324','#147daa','#183762','#1f6314','#b42062','#20348f'][k],accent:'#ffe17d'})
   scene.add(a.root);a.root.rotation.y=yaw;a.root.updateMatrixWorld(true)
   const {skin,upper}=parts(a),skinMat=skin.material,knit=upper.material
   zone.uniforms.female.value=body==='female'
   if(!(upper.layers.mask&2)||knit.transparent||!knit.depthWrite||!upper.customDepthMaterial||!upper.customDistanceMaterial)throw Error('wrong kit passes')
   const cam=new T.PerspectiveCamera(26,1,.05,30)
   function shoot(){const buf=new Uint8Array(W*W*4);r.setRenderTarget(target);r.render(scene,cam);r.readRenderTargetPixels(target,0,0,W,W,buf);r.setRenderTarget(null);return buf}
   for(const tick of [0,12,25]){
    if(tick){for(let j=tick===12?1:13;j<=tick;j++)a.update(1/60,{time:j/60,speed:5.5,air:false,crawl:false,balance:0,down:false,mud:false},'runner')}
    for(const z of [1.5,2.7,9]){
     const cy=body==='female'?1.23:1.28
     cam.position.set(0,cy,z);cam.lookAt(0,cy,0);cam.clearViewOffset()
     if(!tick&&z===1.5){r.render(scene,cam);ctx.drawImage(r.domElement,(k%3)*W,Math.floor(k/3)*W)}
     const raw=shoot();upper.visible=false;const bare=shoot();upper.visible=true
     upper.material=zone;const regions=shoot();upper.material=knit;skin.material=marker
     const samples=[]
     for(const dx of [0,.5,1]){
      cam.setViewOffset(W,W,dx,0,W,W);marker.color.set(0);const dark=shoot();marker.color.set(0xffffff);const light=shoot()
      samples.push(Uint8Array.from({length:W*W},(_,i)=>light[4*i]-dark[4*i]))
     }
     skin.material=skinMat;cam.clearViewOffset()
     const s={body,pattern,tick,z,mesh:0,exact:0,transmitted:0,mean:0,trim:0,trimLeaks:0,bib:0,bibThrough:0,aa:0,shadowTest:0,shadowMismatch:0}
     let err=0,energy=0
     const [lo,mid,hi]=samples
     const depth=upper.customDepthMaterial;let packed
     if(!tick&&z===1.5){
      skin.material=marker;marker.color.set(0xff0000);upper.material=depth;depth.side=T.DoubleSide
      depth.depthPacking=T.BasicDepthPacking;depth.needsUpdate=true;packed=shoot();upper.material=knit;skin.material=skinMat
     }
     for(let i=0;i<lo.length;i++){
      const n=i*4,id=regions[n];if(regions[n+1]||regions[n+2]!==255||id<1||id>5)continue
      if(id<=3){s.trim++;if(lo[i])s.trimLeaks++;continue}
      if(id===4){s.bib++;if(lo[i])s.bibThrough++;continue}
      s.mesh++;s.mean+=lo[i];if(lo[i]>3)s.transmitted++
      if(lo[i]===255&&raw[n]===bare[n]&&raw[n+1]===bare[n+1]&&raw[n+2]===bare[n+2])s.exact++
      if(packed&&(lo[i]===255||lo[i]===0)){s.shadowTest++;const hole=packed[n]===255&&!packed[n+2];if(hole!==(lo[i]===255))s.shadowMismatch++}
      if(regions[n+4]===id&&regions[n+8]===id&&regions[n+1]===regions[n+5]&&regions[n+9]===0){err+=(mid[i]-(lo[i]+hi[i])*.5)**2;energy+=mid[i]**2}
     }
     s.mean=+(s.mean/s.mesh/255).toFixed(3);s.aa=+Math.sqrt(err/energy).toFixed(3);rows.push(s)
    }
   }
   a.dispose()
  }
  return {png:sheet.toDataURL(),gpu,rows}
 })
 Object.assign(out,{gpu,rows});console.log(gpu);console.table(rows)
 writeFileSync('qa/net49.png',Buffer.from(png.split(',')[1],'base64'))
 if(!process.argv.includes('--fixture')){
  await p.setViewportSize({width:1280,height:800});await p.goto(base+'/');await p.waitForFunction(()=>window.game?.frames>4)
  await p.click('#dress');await p.click('#tab3');await p.selectOption('#outfit','4')
  out.live=[]
  for(const pattern of [0,2,10]){
   await p.selectOption('#pattern',String(pattern))
   if(pattern===2)await p.click('#stride')
   await p.waitForFunction(pattern=>game.actors.get(game.net.me.id)?.appearance.pattern===pattern&&game.actors.get(game.net.me.id)?.actor.root.getObjectByName('Verkkopaita')?.customDepthMaterial,pattern)
   await p.waitForTimeout(360);await p.screenshot({path:`qa/net49-live${pattern}.png`})
   out.live.push(await p.evaluate(()=>{const a=game.actors.get(game.net.me.id),u=a.actor.root.getObjectByName('Verkkopaita');return {ink:game.stage.ink,pattern:a.appearance.pattern,run:game.lobby.running,frame:game.frames,shadow:!!game.stage.sunlight.shadow.map,mask:u.layers.mask}}))
  }
  console.log(out.live);await p.click('.closeSave');await p.keyboard.down('w');await p.waitForTimeout(680);await p.keyboard.up('w');await p.screenshot({path:'qa/net49-hub.png'})
 }
 console.log('warnings',warnings.map(s=>s.slice(0,120)))
 assert.deepEqual(errors,[])
 for(const row of rows){
  assert(row.mesh>75&&row.transmitted>row.mesh*.15&&row.mean>.1,JSON.stringify(row))
  if(row.z<9)assert(row.exact>row.mesh*.018,JSON.stringify(row))
  assert.equal(row.trimLeaks,0)
  if(row.pattern===0)assert.equal(row.bibThrough,0)
  else if(row.pattern===1||row.pattern===2)assert(row.bibThrough>row.bib*.2)
  if(row.shadowTest)assert(row.shadowMismatch<row.shadowTest*.01,JSON.stringify(row))
  if(row.z===9)assert(row.aa<.35,JSON.stringify(row))
 }
}finally{writeFileSync('qa/net49.json',JSON.stringify(out,null,2));await b.close()}
