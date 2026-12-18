// Colour only skin strictly inside the intended cover, including the side
// panels. The manufactured neckline, hems and moving straps are judged in
// the normal-colour contact sheet. No change to production shaders.
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium'})
try {
 const p=await browser.newPage({viewport:{width:400,height:560}}),errors=[]
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.routeWebSocket('**/*',()=>{})
 await p.route('**/kit.html',async route=>{
  const response=await route.fetch()
  await route.fulfill({response,body:(await response.text()).replace(/antialias:\s*true/,'antialias:false')})
 })
 await p.goto((process.env.TEST_SERVER||'http://127.0.0.1:5742')+'/kit.html');await p.waitForFunction(()=>window.actors)
 const data=await p.evaluate(async(quick)=>{
  const {initial}=await import('/src/core/Types.ts'),Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const cam=new T.OrthographicCamera(-.32,.32,.448,-.448,.1,10)
  scene.background=new T.Color(0);scene.children.filter(m=>m.isGridHelper).forEach(m=>m.visible=false)
  const paint=new T.MeshBasicMaterial({color:0xff00ff,toneMapped:false}),shell=new T.MeshBasicMaterial({color:0,side:T.DoubleSide})
  const gl=r.getContext(),pixels=new Uint8Array(400*560*4),results=[]
  const cases=[[-1,-1,-1],[0,0,0],[1,2,2],[1,2,0],[1,2,2,0],[1,2,2,1]]
  for(const outfit of [9,8,12])for(const [chest,chestLeft,chestRight,upperTightness=.5] of quick?cases.slice(2,4):cases){
   const actor=new Actor({...initial,body:'female',outfit,bottom:outfit,kitMask:3,motion:1,chest,chestLeft,chestRight,upperTightness,lowerTightness:upperTightness,hips:chest,thigh:chest*.85});scene.add(actor.root)
   paint.customProgramCacheKey=()=>`coverage${outfit}`
   paint.onBeforeCompile=s=>{
    s.vertexShader='attribute vec4 tailoring;varying vec4 pointQA;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npointQA=vec4(tailoring.xyz,.67+uv.y*.86);')
    s.fragmentShader='varying vec4 pointQA;\n'+s.fragmentShader.replace(/}\s*$/, `
     float x=abs(pointQA.x),y=pointQA.y,z=pointQA.z,row=pointQA.w;
     bool upper=x<.138 && z>.036 && row>${outfit!==8?'1.24':'1.12'} && row<${outfit!==8?'1.32':'1.345'};
     bool lower=${outfit!==8?'true':'false'} && x<.213 && y>.893+.087*smoothstep(.023,.16,x)-.023*smoothstep(-.007,.082,-z) && y<.999;
     if(!upper && !lower){gl_FragColor=vec4(0.,0.,0.,1.);return;}
     gl_FragColor=vec4((pointQA.x+.22)/.44,upper?1.:.5,(pointQA.z+.16)/.44,1.); }`)
   };paint.needsUpdate=true
   const {skin,upper,lower}=parts(actor),materials=[skin.material,upper.material,lower.material];skin.material=paint;upper.material=lower.material=shell
   actor.root.traverse(m=>{if(m.isMesh&&m!==skin&&m!==upper&&m!==lower)m.visible=false})
   let max=0,control=0,where=[],views=0
   for(let f=-1;f<=32;f++){
    const prev=upper.userData.cloth?.frames??0
    if(f===0)for(const i of [0,1])actor.rig.reach(i,new T.Vector3((i?-1:1)*.49,1.98,.01),new T.Vector3(0,0,-1))
    if(f>0){
     actor.update(1/60,{speed:6,balance:0,time:f/60,mud:false,air:f>=20,down:false,crawl:false,broken:0,boost:0,getup:0},'runner')
     const start=performance.now()
     while(!(upper.userData.cloth?.frames>prev)){
      if(performance.now()-start>8000)throw Error(`cloth timeout ${outfit}:${upperTightness}:${f} ${prev}`)
      await new Promise(resolve=>setTimeout(resolve,1))
     }
    }
    if(f>0 && f%(quick?16:8))continue
    for(const angle of [0,1.15,-1.15,-2.14,2.14]){
     cam.position.set(Math.sin(angle)*3,1.12,Math.cos(angle)*3+.08);cam.lookAt(0,1.12,.08)
     function measure(){r.render(scene,cam);gl.readPixels(0,0,400,560,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let coords=[];for(let i=0;i<pixels.length;i+=4)if(pixels[i+1]===255||pixels[i+1]===128||pixels[i+1]===127)coords.push([Math.round(pixels[i]*440/255-220),pixels[i+1]===255?'upper':'lower',Math.round(pixels[i+2]*440/255-160)]);return coords}
     if(f===-1&&!angle){upper.visible=lower.visible=false;control=measure().length;upper.visible=lower.visible=true}
     const coords=measure();views++;if(coords.length>max){max=coords.length;where=[f,angle,coords[Math.floor(coords.length*.5)]]}
    }
   }
   results.push({outfit,chest,chestLeft,chestRight,upperTightness,control,max,views,where:JSON.stringify(where)});[skin.material,upper.material,lower.material]=materials;actor.dispose()
  }
  paint.dispose();shell.dispose();return results
 },process.argv.includes('quick'))
 writeFileSync(`qa/swim49-${process.argv[2]||'current'}.json`,JSON.stringify(data,null,2));console.table(data)
 assert.deepEqual(errors,[]);assert(data.every(s=>s.control>5000&&s.max===0))
} finally {await browser.close()}