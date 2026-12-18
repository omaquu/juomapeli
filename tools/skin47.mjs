// With node tools/devLocal.mjs 5713. Record the original page once with --before.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
const before = process.argv.includes('--before')
const dir = 'qa/skin47'
await mkdir(dir, {recursive:true})
const browser = await chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']})
const errors=[]
try {
  const page=await browser.newPage({viewport:{width:1360,height:1040}})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
  await page.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5713')+'/kit.html')
  await page.waitForFunction(()=>window.show)
  await page.evaluate(()=>show({outfit:11,bottom:5,close:true}))
  await page.waitForFunction(()=>actors.every(a=>Object.values(parts(a)).every(m=>!m.userData.cloth||m.userData.cloth.frames>0)))
  const data=await page.evaluate(()=>{
    const {r,scene,camera,actors,parts}=window
    for (const actor of actors) for (const key of ['upper','lower']) {
      const m=parts(actor)[key]
      if(!m.visible || m.material.transparent || !m.geometry.attributes.position.array.every(Number.isFinite))
        throw Error('Check cloth worker: '+m.name)
    }
    const gl=r.getContext(),gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
    const sun=scene.children.find(x=>x.isDirectionalLight)
    const base={weather:'clear',speed:0,down:false,mud:false,crawl:false,air:false,time:0,balance:0,boost:0}
    const frames={}
    const aim=(x=0,y=1.17,d=3.23)=>{camera.position.set(x,y,d);camera.lookAt(x,y,0)}
    const draw=(name)=>{
      r.render(scene,camera)
      const p=new Uint8Array(innerWidth*innerHeight*4)
      gl.readPixels(0,0,innerWidth,innerHeight,gl.RGBA,gl.UNSIGNED_BYTE,p)
      frames[name]=p
      if(gl.getError()!==0) throw Error('WebGL '+name)
      return {calls:r.info.render.calls,tris:r.info.render.triangles,...r.info.memory}
    }
    function diff(a,b,left=0,right=1){
      const A=frames[a],B=frames[b];let changed=0,brighter=0,energy=0,high=0
      for(let i=0;i<A.length;i+=4){
        const x=i/4%innerWidth/innerWidth;if(x<left||x>=right)continue
        const d=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]))
        energy+=d;if(d>4)changed++;if(B[i+2]-A[i+2]>15)brighter++;high=Math.max(high,d)
      }
      return {changed,brighter,energy,high}
    }
    const advance=(patch,t,i)=>actors.forEach((a,k)=>{if(i===undefined||i===k)a.surface({...base,...patch},t)})
    const uniforms=actors.map(a=>r.properties.get(parts(a).skin.material).uniforms)
    const read=()=>uniforms.map(u=>({coat:u.uCoat.value.toArray(),sweat:u.uSweat?.value}))
    const detail=(i)=>aim(i?.38:-.356,i?1.088:1.115,1.02)
    function navel(i){
      // Interpolate the actual *posed* triangle at the bind-chart anchor.
      const m=parts(actors[i]).skin,g=m.geometry,att=g.attributes.tailoring
      const v=new T.Vector3(),w=new T.Vector3(),p=new T.Vector3(),tri=new T.Triangle()
      const goal=new T.Vector3(0,i?1.102:1.115,0)
      for(let j=0;j<g.index.count;j+=3){
        const a=g.index.getX(j),b=g.index.getX(j+1),c=g.index.getX(j+2)
        if(att.getZ(a)<.03||Math.abs(att.getY(a)-goal.y)>.1)continue
        tri.a.set(att.getX(a),att.getY(a),0)
        tri.b.set(att.getX(b),att.getY(b),0)
        tri.c.set(att.getX(c),att.getY(c),0)
        if(!tri.containsPoint(goal))continue
        tri.getBarycoord(goal,w)
        p.addScaledVector(m.getVertexPosition(a,v),w.x)
        p.addScaledVector(m.getVertexPosition(b,v),w.y)
        p.addScaledVector(m.getVertexPosition(c,v),w.z)
        p.applyMatrix4(m.matrixWorld).project(camera)
        const x=Math.round((p.x+1)*innerWidth/2),y=Math.round((p.y+1)*innerHeight/2)
        const green=(dx,dy)=>frames.detail[4*((y+dy)*innerWidth+x+dx)+1]
        const contrast=()=>((green(-53,0)+green(53,0))*.5-green(0,0))
        const side=()=>green(11,2)-green(-11,2)
        const left=side(),depth=contrast()
        sun.position.x*=-1;draw('detail')
        const right=side(),otherDepth=contrast()
        sun.position.x*=-1
        return {x,y:innerHeight-y,left,right,depth,otherDepth}
      }
      throw Error('Missing abdominal skin triangle')
    }
    Object.assign(window,{q:{draw,diff,advance,read,detail,aim,base,sun,navel}})
    aim()
    const dry=draw('dry')
    // Guard the two shirt and two shorts panels against clipping in concurrent kit edits.
    for(const [x,y] of [[428,398],[940,410],[428,663],[940,677]]){
      const p=frames.dry
      let n=0
      for(let i=x-55;i<x+55;i++)for(let j=y-34;j<y+34;j++){
        const k=(i+(innerHeight-j)*innerWidth)*4
        if(p[k]>150&&p[k+1]>100&&p[k]>p[k+1]*1.12&&p[k+2]<p[k+1]*.92)n++
      }
      if(n>650)throw Error('Check kit coverage at '+x+','+y+': '+n)
    }
    return {gpu,dry,kits:actors.map(a=>[parts(a).upper.name,parts(a).lower.name])}
  })
  const snap=async name=>{
    const img=await page.evaluate(()=>r.domElement.toDataURL())
    await writeFile(`${dir}/${before?'before-':''}${name}.png`,Buffer.from(img.split(',')[1],'base64'))
  }
  await snap('dry')
  if(!before){
    // Same-frame ablation: keep the current fit, animation and weather shader.
    data.control=await page.evaluate(async()=>{
      const {skinBase,skinGlints,skinMoisture}=await import('/src/entities/ExposureSkin.ts')
      const revert=[]
      for (const actor of actors) for(const mesh of [parts(actor).skin,actor.root.getObjectByName('Kasvot')]){
        const m=mesh.material,compile=m.onBeforeCompile,key=m.customProgramCacheKey
        m.customProgramCacheKey=()=>key()+':control'
        m.onBeforeCompile=(s,r)=>{
          compile.call(m,s,r)
          for(const piece of [skinBase(mesh.name==='Kasvot'),skinMoisture,skinGlints]){
            if(!s.fragmentShader.includes(piece))throw Error('control mismatch')
            s.fragmentShader=s.fragmentShader.replace(piece,'')
          }
        }
        m.needsUpdate=true
        revert.push(()=>{m.customProgramCacheKey=key;m.onBeforeCompile=compile;m.needsUpdate=true})
      }
      const stats=q.draw('control'),delta=q.diff('control','dry')
      revert.forEach(f=>f())
      return {stats,delta}
    })
    await snap('control')
    await page.evaluate(()=>q.draw('restored'))
    assert.deepEqual(data.dry,data.control.stats)
    assert(data.control.delta.changed>5000)
  }
  data.navel=[]
  for(const i of [0,1]){
    await page.evaluate(i=>{q.detail(i);q.draw('detail')},i)
    await snap('detail'+i)
    data.navel.push(await page.evaluate(i=>q.navel(i),i))
    await snap('opposite'+i)
  }
  data.run=await page.evaluate(()=>{
    q.aim();q.advance({speed:7},8,1);q.draw('one')
    const idle=q.diff('dry','one',0,.5),runner=q.diff('dry','one',.5,1)
    q.advance({speed:7},8,0);q.draw('sweat')
    return {idle,runner,all:q.diff('dry','sweat'),state:q.read()}
  })
  await snap('sweat')
  data.cool=await page.evaluate(()=>{
    const deltas=[]
    for(const t of [3,5,8,50]){q.advance({},t);q.draw('cool');deltas.push(q.diff('dry','cool').energy)}
    q.advance({weather:'rain'},1.3);q.draw('rain')
    return {deltas,rain:q.diff('dry','rain')}
  })
  await snap('rain')
  data.soaked=await page.evaluate(()=>{
    q.advance({soaked:true},.5);const stats=q.draw('soak')
    return {stats,delta:q.diff('dry','soak'),state:q.read()}
  })
  await snap('soaked')
  await page.evaluate(()=>{q.detail(1);q.draw('wetClose')})
  await snap('wetClose')
  data.clear=await page.evaluate(()=>{
    q.aim();q.advance({soaked:true},.18);q.draw('flow');const flow=q.diff('soak','flow')
    q.advance({},30);q.draw('clear');const dry=q.diff('dry','clear')
    q.advance({weather:'snow'},14);q.draw('snow')
    return {flow,dry,snow:q.diff('dry','snow')}
  })
  await snap('snow')
  data.mud=await page.evaluate(()=>{
    q.advance({},90);q.advance({mud:true,crawl:true},1);q.draw('mud')
    return q.diff('dry','mud')
  })
  await snap('mud')
  data.wash=await page.evaluate(()=>{
    q.advance({soaked:true},10);q.advance({},30);q.draw('clean')
    return q.diff('dry','clean')
  })
  data.stride=await page.evaluate(()=>{
    show({outfit:11,bottom:5,close:true,speed:6,frames:18})
    for(let k=18;k<150;k++)for(const a of actors)a.update(1/30,{...q.base,speed:6.4,time:k/30},'runner')
    q.aim(0,1,3.54);return {stats:q.draw('stride'),sweat:actors.map(a=>r.properties.get(parts(a).skin.material).uniforms.uSweat?.value)}
  })
  await snap('stride')
  Object.assign(data,{errors})
  console.log(JSON.stringify(data))
  await writeFile(`${dir}/${before?'before-':''}gpu.json`,JSON.stringify(data,null,2))
  assert.match(data.gpu,/NVIDIA|AMD|Intel/)
  assert.deepEqual(errors,[])
  assert.deepEqual(data.dry,data.soaked.stats)
  assert(!data.clear.dry.energy&&!data.wash.energy)
  assert(Math.min(data.clear.flow.changed,data.mud.changed,data.clear.snow.changed,data.cool.rain.changed)>100)
  if(!before){
    assert(data.navel.every(v=>v.depth>45&&v.otherDepth>45&&v.left>10&&v.right< -10))
    assert(!data.run.idle.energy&&data.run.runner.changed>100&&data.run.all.brighter>40)
    const [a,b,c,d]=data.cool.deltas
    assert(data.run.all.energy>a&&a>b&&b>c&&c>=d&&d===0)
    assert(data.stride.sweat.every(v=>v>0))
  }
} finally {await browser.close()}
