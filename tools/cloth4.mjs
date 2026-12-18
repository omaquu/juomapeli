import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({channel:'chromium',args:['--enable-gpu']})
try{
 const p=await browser.newPage({viewport:{width:840,height:900}}),errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto((process.env.TEST_SERVER||'http://127.0.0.1:5648')+'/kit.html');await p.waitForFunction(()=>window.actors)
 await p.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'),Actor=actors[0].constructor
  const pose={speed:0,down:false,air:false,mud:false,balance:0,crawl:false,time:0,weather:'wind'}
  window.fit=(params={})=>{
   actors.splice(0).forEach(a=>a.dispose());const look={...initial,body:'female',outfit:9,bottom:0,hair:151,hairColor:'#b8accb',pattern:10,color:'#e94131',accent:'#ffdf9a',bottomColor:'#203566',motion:1,...params}
   const a=new Actor(look);scene.add(a.root);actors.push(a);window.look=look;window.k=parts(a);window.a=a
   a.update(0,pose,'runner');a.root.updateMatrixWorld(true)
   if(k.base||k.reserve||k.upper.geometry===k.skin.geometry||k.upper.material.transparent)throw Error('wrong layers')
   if(k.skin.geometry.attributes.stockingCoord)throw Error('painted socks')
   return k.upper.geometry.attributes.position.count
  }
  window.measure=(l,r,hz)=>{
   fit({chestLeft:l,chestRight:r});let ms=0;const now=Date.now;Date.now=()=>ms
   const spine=a.root.getObjectByName('spine003'),scale=spine.getWorldScale(new T.Vector3()).x*1000
   const results=['L','R'].map((side,i)=>{
    const joint=a.root.getObjectByName('tits_'+side), geom=k.skin.geometry.attributes,t=geom.tailoring
    let tip=-1,z=0,width=0
    for(let n=0;n<t.count;n++)if((i?-1:1)*t.getX(n)>.04&&t.getY(n)>1.21&&t.getY(n)<1.36){
     if(t.getZ(n)>z){z=t.getZ(n);tip=n}
     if(t.getZ(n)>.115)width=Math.max(width,Math.abs(t.getX(n)))
    }
    const v=k.skin.getVertexPosition(tip,new T.Vector3()).applyMatrix4(k.skin.matrixWorld)
    return {joint,rest:joint.position.clone(),height:v.y*1000,z:z*1000,width:width*1000,peak:0,stop:0}
   })
   for(let f=0;f<hz*3;f++){
    ms+=1000/hz;a.update(1/hz,{...pose,time:f/hz,speed:f<hz*2?7:0},'runner')
    for(const s of results){const delta=s.joint.position.distanceTo(s.rest)*scale
     if(f>=hz&&f<hz*2)s.peak=Math.max(s.peak,delta)
     if(f>2.95*hz)s.stop=Math.max(s.stop,delta)
    }
   }
   Date.now=now;return results.map(({height,z,width,peak,stop})=>({height,z,width,peak,stop}))
  }
  window.renderPose=(yaw,low)=>{
   a.root.rotation.y=yaw
   camera.position.set(0,low?.69:1.26,low?1.54:2.33);camera.lookAt(0,low?1.06:1.19,0)
   r.render(scene,camera);if(r.getContext().getError())throw Error('WebGL')
  }
  window.live=async(params,speed=6)=>{
   fit(params);const geom=k.upper.geometry, {position,tailoring:t}=geom.attributes, twins=geom.userData.twin, start=position.array.slice(),sk=k.skin.geometry.attributes.position.array.slice()
   let peak=0,pin=0,thick=0,seams=0,frames=0,body=0,minGap=10;const peaks={}
   const v=new T.Vector3(),w=new T.Vector3(),z=new T.Vector3();const units=look.body==='female'?1.13:1.84
   for(let frame=0;frame<64;frame++){
    a.update(1/60,{...pose,time:frame/60,speed:frame>15?speed:0},'runner');a.root.updateMatrixWorld(true)
    await new Promise(resolve=>requestAnimationFrame(resolve));const mask=geom.attributes.clothMask
    for(const [key,n] of Object.entries(k))if(n.visible&&key!=='skin')peaks[key]=Math.max(peaks[key]??0,n.userData.cloth?.max??0)
    for(let i=0;i<t.count;i++){
     v.fromBufferAttribute(position,i);w.fromArray(start,i*3)
     const change=v.distanceTo(w)*units
     if(mask.getY(i)===1)pin=Math.max(pin,change)
     peak=Math.max(peak,change)
     if(i!==twins[i]){seams++;thick=Math.max(thick,v.distanceTo(w.fromBufferAttribute(position,twins[i]))*units)}
     if(t.getY(i)>.94&&t.getY(i)<1.23&&t.getW(i)===0&&geom.attributes.uv.getX(i)===0&&twins[i]===i){
      v.applyMatrix4(k.upper.bindMatrix).multiplyScalar(look.body==='female'?.0113:1.84);z.fromBufferAttribute(t,i);minGap=Math.min(minGap,v.distanceTo(z))
     }
    }
    frames=k.upper.userData.cloth?.frames??0
   }
   const other=k.skin.geometry.attributes.position.array
   for(let i=0;i<sk.length;i++)body=Math.max(body,Math.abs(other[i]-sk[i]))
   renderPose(.22,false)
   return {peak,pin,thick,seams,frames,body,peaks,minGap}
  }
 })
 for(const hz of [30,60,144]){
  const result=await p.evaluate(hz=>[[1,1],[1.5,1],[2,1],[1,2]].map(([l,r])=>measure(l,r,hz)),hz)
  const [[base,other],[mid],[max,right],[left,rev]]=result
  console.log(hz,base,mid,max,'other side',right.peak,rev.peak)
  for(const field of ['peak','width','z'])assert(max[field]>mid[field]&&mid[field]>base[field],field)
  assert(max.height<base.height-10&&max.stop<.1&&rev.stop<.1);assert.deepEqual(other,right);assert.deepEqual(base,left);assert(rev.peak>other.peak)
 }
 const shots={stars:[{},0],asym:[{chest:1,chestLeft:2,chestRight:1},0],max:[{chest:1,chestLeft:2,chestRight:2},6],loose:[{outfit:6,pattern:2},5],dress:[{outfit:7,bottom:7,hosiery:2},6],man:[{body:'male',hair:0,outfit:5,pattern:2},7]}
 for(const [key,[config,speed]] of Object.entries(shots)){
  const res=await p.evaluate(([c,s])=>live(c,s),[config,speed]);console.log(key,res)
  assert(res.peak>0&&res.pin===0&&res.body===0&&res.frames>3&&res.seams&&res.thick<.0021)
  assert(Object.values(res.peaks).every(x=>x>0&&x<.06))
  if(key==='loose')assert(res.minGap>.012)
  await p.screenshot({path:`qa/cloth4-${key}.png`})
  if(key==='loose'){await p.evaluate(()=>renderPose(.52,true));await p.screenshot({path:`qa/cloth4-hem.png`})}
 }
 assert.deepEqual(errors,[]);console.log('PASS cloth, pinning, layer separation and size-dependent response')
}finally{await browser.close()}
