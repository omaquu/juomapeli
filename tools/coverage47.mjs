// Diagnostic skin colour only inside the nominally covered torso. Do not mask the game skin.
import {chromium} from 'playwright'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chromium'})
try {
 const p=await browser.newPage({viewport:{width:320,height:320}}),errors=[]
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.routeWebSocket('**/*',()=>{})
 await p.goto((process.env.TEST_SERVER||'http://127.0.0.1:5658')+'/kit.html');await p.waitForFunction(()=>window.actors)
 const data=await p.evaluate(async([live,extreme])=>{
  const {initial}=await import('/src/core/Types.ts'),Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const cam=new T.OrthographicCamera(-.235,.235,.235,-.235,.1,10)
  const paint=new T.MeshBasicMaterial({color:0xff00ff,toneMapped:false}),shell=new T.MeshBasicMaterial({color:0x193048,side:T.DoubleSide})
  paint.onBeforeCompile=s=>{
   s.vertexShader='attribute vec4 tailoring;varying vec4 bindPoint;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nbindPoint=tailoring;')
   s.fragmentShader='varying vec4 bindPoint;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(bindPoint.w>0.0||abs(bindPoint.x)>.132||bindPoint.y<1.175||bindPoint.y>1.335||bindPoint.z<.035) discard;')
  }
  const gl=r.getContext(),pixels=new Uint8Array(320*320*4),results=[]
  for(const outfit of [0,1,2,3,4,5,6,7,8,10])for(const [left,right] of [[1,1],[2,2],[2,1]])for(const tight of (extreme?[0,1]:[.5])){
   const actor=new Actor({...initial,body:'female',outfit,bottom:outfit,kitMask:3,motion:1,upperTightness:tight,lowerTightness:tight,sockTightness:tight,chest:1,chestLeft:left,chestRight:right,hips:1,thigh:.8});scene.add(actor.root)
   const {skin,upper}=parts(actor),materials=[skin.material,upper.material];skin.material=paint;upper.material=shell
   actor.root.traverse(m=>{if(m.isMesh&&m!==skin&&m!==upper)m.visible=false})
   let max=0,control=0,where=[]
   for(let f=0;f<=(live?45:24);f++){
    const prev=upper.userData.cloth?.frames??0
    if(f)actor.update(1/60,{speed:6,balance:0,time:f/60,mud:false,air:live&&f>=25&&f<=37,down:false,crawl:false,broken:0,boost:0,getup:0},'runner')
    if(live&&f){
     const start=performance.now()
     while(!(upper.userData.cloth?.frames>prev)){
      if(performance.now()-start>4000)throw Error('cloth timeout')
      await new Promise(resolve=>setTimeout(resolve,1))
     }
    }
    if(f%(live?5:8)!==0)continue
    for(const angle of live?[0,1.15,-1.15,-2.14,2.14]:[0,1.15,-1.15]){
     cam.position.set(Math.sin(angle)*3,1.25,Math.cos(angle)*3+.1);cam.lookAt(0,1.25,.1)
     function measure(){r.render(scene,cam);gl.readPixels(0,0,320,320,gl.RGBA,gl.UNSIGNED_BYTE,pixels);let n=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]>220&&pixels[i+1]<25&&pixels[i+2]>220)n++;return n}
     if(!f&&!angle){upper.visible=false;control=measure();upper.visible=true}
     const count=measure();if(count>max){max=count;where=[f,angle]
      if(live){
       const old=paint.onBeforeCompile
       paint.onBeforeCompile=function(s){old(s);s.fragmentShader=s.fragmentShader.replace(/}\s*$/, 'gl_FragColor=vec4((bindPoint.xyz+vec3(.127,-1.13,0.))/.255,1.); }')}
       paint.needsUpdate=true
       const copy=pixels.slice();measure();const coords=[]
       for(let i=0;i<copy.length;i+=4)if(copy[i]>220&&copy[i+1]<25&&copy[i+2]>220)coords.push([pixels[i]-127,pixels[i+1]+1130,pixels[i+2]])
       where.push(coords[Math.floor(coords.length*.5)])
       paint.onBeforeCompile=old;paint.needsUpdate=true
      }
     }
    }
   }
   results.push({outfit,left,right,tight,control,max,where});[skin.material,upper.material]=materials;actor.dispose()
  }
  paint.dispose();shell.dispose();return results
 },[process.argv.includes('live'),process.argv.includes('extreme')])
 writeFileSync(`qa/coverage47-${process.argv[2]||'current'}.json`,JSON.stringify(data,null,2));console.table(data.filter(v=>v.max));console.log('cases',data.length,'peak',Math.max(...data.map(v=>v.max)))
 assert.deepEqual(errors,[]);assert(data.every(s=>s.control>5000&&s.max<=4))
} finally {await browser.close()}