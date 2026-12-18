import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({channel:'chromium'})
try {
  const page = await browser.newPage({viewport:{width:480,height:550}}), errors=[]
  page.on('pageerror', e=>errors.push(String(e)))
  page.on('console', e=>{if(e.type()==='error')errors.push(e.text())})
  await page.goto(new URL('/kit.html',process.env.TEST_SERVER||'http://127.0.0.1:5654').href)
  await page.waitForFunction(()=>window.actors?.length)
  const {png,results}=await page.evaluate(async()=>{
    const { initial }=await import('/src/core/Types.ts'), Actor=actors[0].constructor
    actors.splice(0).forEach(a=>a.dispose())
    const sheet=document.createElement('canvas'), ctx=sheet.getContext('2d')
    sheet.width=1200;sheet.height=916
    const cam=new T.OrthographicCamera(-.27,.27,.31,-.31,.1,10)
    const results=[]
    function snapshot(chest,chestLeft,chestRight,col,torso=0,belly=0){
      const a=new Actor({...initial,body:'female',outfit:0,bottom:0,hair:151,kitMask:3,color:'#e63830',accent:'#ffdc95',motion:0,chest,chestLeft,chestRight,torso,belly})
      scene.add(a.root); a.root.updateMatrixWorld(true)
      const kit=parts(a), data={}
      if(col>=0)for(let row=0;row<2;row++){
        cam.position.set(row?-.85:-3,1.237,row?3:.27);cam.lookAt(0,1.237,.06)
        r.render(scene,cam); ctx.drawImage(r.domElement,col*400,row*458,400,458)
      }
      for(const name of ['skin','upper']){
        const m=kit[name],t=m.geometry.attributes.tailoring
        data[name]=Array.from({length:t.count},(_,i)=>({x:t.getX(i),y:t.getY(i),z:t.getZ(i),v:m.getVertexPosition(i,new T.Vector3()).applyMatrix4(m.matrixWorld)}))
      }
      a.dispose();return data
    }
    function compare(base,sample,label,side=0){
      for(const name of ['skin','upper']){
        const ref=base[name],next=sample[name]
        if(name==='skin'&&ref.length!==next.length)throw Error('skin topology')
        let count=0,max=0,peak=0,other=0,back=0,backCount=0
        // A cut edge can add vertices. Match the fixed region in bind space as well as by index.
        const key=p=>[p.x,p.y,p.z].join(':'),map=new Map(next.map(p=>[key(p),p]))
        for(let i=0;i<ref.length;i++){
          // Moving cut lines create and retire hem vertices. A different
          // vertex at the same array offset is not a valid match.
          const p=ref[i], alt=name==='skin'?next[i]:map.get(key(p))
          if(!alt)continue
          const mm=p.v.distanceTo(alt.v)*1000
          if(p.y<=1.23 && p.y>1.09 && p.z>.04 && Math.abs(p.x)<.14){count++;max=Math.max(max,mm)}
          if(name==='skin'&&p.y>1.26&&p.y<1.36&&p.z>.115)peak=Math.max(peak,mm)
          if(name==='skin'&&side*p.x<-.01)other=Math.max(other,mm)
          if(name==='upper'&&p.y>1.17&&p.y<1.31&&p.z<-.035){back=Math.max(back,mm);backCount++}
        }
        results.push({label,name,count,max,peak,other,back,backCount})
      }
    }
    const ref=snapshot(0,0,0,0)
    compare(ref,snapshot(1,0,0,1),'master')
    compare(ref,snapshot(1,2,2,2),'max')
    compare(ref,snapshot(0,2,0,-1),'left',1)
    compare(ref,snapshot(0,0,2,-1),'right',-1)
    compare(ref,snapshot(-1,-1,-1,-1),'min')
    compare(snapshot(0,0,0,-1,.6,1),snapshot(1,2,2,-1,.6,1),'full torso')
    return {results,png:sheet.toDataURL()}
  })
  writeFileSync(`qa/fit42-${process.argv[2]||'current'}.png`,Buffer.from(png.split(',')[1],'base64'))
  console.table(results);assert.deepEqual(errors,[])
  for(const item of results){
    if(item.name==='upper')assert(item.backCount>30&&item.back<.01,JSON.stringify(item))
    assert(item.count>30 && item.max<(item.name==='skin'?.01:100),`${item.label} ${item.name} rib drift ${item.max} mm`)
    if(item.name==='skin')assert(item.peak>10 && item.other<.01,JSON.stringify(item))
  }
}finally{await browser.close()}