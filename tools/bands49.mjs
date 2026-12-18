import {chromium} from 'playwright'
import {writeFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('qa',{recursive:true})
const b=await chromium.launch({channel:'chromium'}),errors=[]
try{
 const p=await b.newPage({viewport:{width:520,height:700}})
 p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
 await p.routeWebSocket('**/*',()=>{})
 await p.goto((process.env.TEST_SERVER||'http://127.0.0.1:5658')+'/kit.html');await p.waitForFunction(()=>window.actors)
 const {png,results,elbows,cache}=await p.evaluate(async()=>{
  const {initial}=await import('/src/core/Types.ts'),Actor=actors[0].constructor
  actors.splice(0).forEach(a=>a.dispose())
  const cam=new T.OrthographicCamera(-.355,.355,.478,-.478,.1,10)
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');sheet.width=1560;sheet.height=1400
  const results=[],elbows=[];let cache=0
  function make(body,extra){
   const a=new Actor({...initial,body,hair:151,outfit:5,bottom:5,kitMask:3,hosiery:4,motion:0,color:'#277894',accent:'#fffbbc',bottomColor:'#2e3958',legColor:'#263654',chest:.25,upperTightness:0,lowerTightness:0,sockTightness:0,...extra})
   scene.add(a.root);a.root.updateMatrixWorld(true);return a
  }
  function capture(a,i,row){
   cam.position.set(.9,.928,3);cam.lookAt(0,.928,0);r.render(scene,cam);ctx.drawImage(r.domElement,i*520,row*700)
  }
  function attr(a){return parts(a).skin.geometry.attributes.tailoring}
  function stats(s,t,y0,span,width,axis){
   let inside=0,outside=0,count=0,far=0
   for(let i=0;i<s.count;i++){
    const v=new T.Vector3().fromBufferAttribute(s,i),w=new T.Vector3().fromBufferAttribute(t,i),d=w.distanceTo(v)
    if(!Number.isFinite(d))throw Error('non-finite vertex')
    const delta=axis(v,w)*1000
    const dy=Math.abs(v.y-y0)
    if(dy<span&&Math.abs(v.x)>.035){inside=Math.min(inside,delta);count++}
    if(dy>=span&&dy<width)outside=Math.max(outside,delta)
    // Shorts also compress the sewn thigh. Test above the belt and below the leg opening.
    if(y0>1?(v.y>1.16||v.y<.46):dy>width+.2)far=Math.max(far,d*1000)
   }
   return {inside,outside,count,far}
  }
  for(const [row,body] of ['female','male'].entries()){
   const axis=(v,w)=>Math.abs(w.x)-Math.abs(v.x)
   const a=make(body,{}),base=attr(a);capture(a,0,row);a.dispose()
   for(const [i,n] of [.5,1].entries()){
    const combo=make(body,{upperTightness:n,lowerTightness:n,sockTightness:n});capture(combo,i+1,row);combo.dispose()
    for(const key of ['upperTightness','lowerTightness','sockTightness']){
     const m=make(body,{[key]:n}),skin=attr(m)
     if(key==='upperTightness'){
      let gain=0,loss=0,off=0
      for(let j=0;j<base.count;j++){
       const delta=1000*(skin.getZ(j)-base.getZ(j));if(base.getY(j)<.95)off=Math.max(off,Math.abs(delta))
       if(Math.abs(base.getX(j))>.2){gain=Math.max(gain,delta);loss=Math.min(loss,delta)}
      }
      results.push({body,key,n,inside:loss,outside:gain,far:off})
     }else results.push({body,key,n,...(key==='lowerTightness'?stats(base,skin,1.033,.02,.095,axis):stats(base,skin,.609,.017,.087,axis))})
     m.dispose()
    }
   }
   for(const hosiery of [0,1,2,3,5,6,7,8,9]){
    const off=make(body,{hosiery}),plain=attr(off);off.dispose()
    const on=make(body,{hosiery,sockTightness:1}),skin=attr(on)
    const edge=hosiery===0||hosiery===9?.226:hosiery===5?.624:[3,7,8].includes(hosiery)?body==='female'?.504:.448:.75
    results.push({body,key:'sock'+hosiery,n:1,...stats(plain,skin,edge-.014,.019,.09,axis)});on.dispose()
   }
   const biceps=make(body,{biceps:1}),bicepsOnly=attr(biceps);biceps.dispose()
   const wrist=make(body,{wrist:1}),wristOnly=attr(wrist);wrist.dispose()
   for(const side of [0,1]){
    const other=make(body,{wrist:1,biceps:1}),t=attr(other),bone=other.rig.joints[4+2*side],sk=parts(other).skin.skeleton
    const o=new T.Vector3().setFromMatrixPosition(sk.boneInverses[sk.bones.indexOf(bone)].clone().invert()).multiplyScalar(row?1.84:.0113)
    let peak=0
    for(let i=0;i<base.count;i++){
     const v=new T.Vector3().fromBufferAttribute(base,i),w=new T.Vector3().fromBufferAttribute(t,i)
     if(v.distanceTo(o)<.059){
      // Isolate only the bridge at the elbow by subtracting each muscle's own gain.
      const independent=new T.Vector3().fromBufferAttribute(bicepsOnly,i).add(new T.Vector3().fromBufferAttribute(wristOnly,i)).sub(v)
      peak=Math.max(peak,(w.distanceTo(o)-independent.distanceTo(o))*1000)
     }
    }
    elbows.push({body,side,peak});other.dispose()
   }
   const restore=make(body,{}),s=attr(restore)
   for(let i=0;i<s.array.length;i++)cache=Math.max(cache,Math.abs(s.array[i]-base.array[i]));restore.dispose()
  }
  return {results,elbows,cache,png:sheet.toDataURL()}
 })
 const dest='qa/bands49-'+(process.argv[2]||'current');writeFileSync(dest+'.png',Buffer.from(png.split(',')[1],'base64'));writeFileSync(dest+'.json',JSON.stringify({results,elbows,cache,errors},null,2))
 console.table(results.map(o=>[o.body,o.key,o.n,...[o.inside,o.outside,o.far].map(v=>+v.toFixed(3))]));console.log({cache,elbows,errors})
 assert.deepEqual(errors,[]);assert.equal(cache,0)
 for(const row of results){assert(row.far<.002,JSON.stringify(row));if(row.key==='sock9')assert.equal(row.inside,0);else assert(row.inside<-.2&&row.outside>.05,JSON.stringify(row))}
 for(const row of elbows)assert(row.peak>.5&&row.peak<4,JSON.stringify(row))
} finally {await b.close()}