// Run against tools/devLocal.mjs 5711. All measurements in millimetres.
import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const tag = process.argv[2] || 'after'
const browser = await chromium.launch({channel:'chromium'})
try {
  const page = await browser.newPage({viewport:{width:560,height:630}}), errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', e => { if(e.type()==='error') errors.push(e.text()) })
  await page.goto((process.env.TEST_SERVER || 'http://127.0.0.1:5711') + '/kit.html')
  await page.waitForFunction(() => window.actors?.length)
  const {png, rows, profiles} = await page.evaluate(async () => {
    const { initial } = await import('/src/core/Types.ts'), Actor = actors[0].constructor
    actors.splice(0).forEach(a => a.dispose())
    const sheet = document.createElement('canvas'), ctx = sheet.getContext('2d')
    sheet.width = 1440; sheet.height = 1215
    const cam = new T.OrthographicCamera(-.32,.32,.36,-.36,.1,10)
    function make(l,r=l,chest=1,outfit=0){
      const a = new Actor({...initial, body:'female', color:'#2164ab', accent:'#72c5dd', outfit, bottom:0,
        hair:151, kitMask:3, motion:0, chest, chestLeft:l, chestRight:r})
      scene.add(a.root); a.root.updateMatrixWorld(true)
      const {upper,skin}=parts(a)
      if(!upper.visible || upper.material.transparent || upper.skeleton!==skin.skeleton) throw Error('missing opaque kit')
      return a
    }
    const base=make(0,0,0), ref=parts(base).skin.geometry.attributes.tailoring
    base.dispose()
    const rows=[], profiles=[], v=new T.Vector3()
    // Span at a fixed setback instead of max depth alone: a narrow tip loses height quickly.
    const span=(pts,axis)=>Math.max(...pts.map(p=>p[axis]))-Math.min(...pts.map(p=>p[axis]))
    function measure(a,size,side){
      const {skin,upper}=parts(a), t=skin.geometry.attributes.tailoring, band=[], cloth=[]
      for(let i=0;i<ref.count;i++){
        const x=ref.getX(i)*side, y=ref.getY(i), z=ref.getZ(i)
        if(x<.018 || x>.14 || y<1.247 || y>1.396 || z<.065) continue
        skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld)
        band.push({x:side*t.getX(i)*1000,y:t.getY(i)*1000,z:t.getZ(i)*1000,world:v.y*1000})
      }
      for(let i=0;i<upper.geometry.attributes.position.count;i++){
        upper.getVertexPosition(i,v).applyMatrix4(upper.matrixWorld)
        if(!Number.isFinite(v.x+v.y+v.z))throw Error('non-finite shirt')
        if(v.x*side>0 && v.x*side<.17 && v.y>1.1 && v.y<1.4 && v.z>.115)cloth.push({x:side*v.x*1000,y:v.y*1000,z:v.z*1000})
      }
      const tip=band.reduce((a,b)=>a.z>b.z?a:b), low=Math.min(...band.map(p=>p.y))
      const near=band.filter(p=>p.z>=tip.z-10), rim=band.filter(p=>p.y<=low+10)
      const peak=Math.max(...cloth.map(p=>p.z)), face=cloth.filter(p=>p.z>=peak-10)
      const row={size,side,low,world:Math.min(...band.map(p=>p.world)),tipY:tip.y,tipZ:tip.z,
        width:Math.max(...band.map(p=>p.z>115?p.x:0)),nearH:span(near,'y'),nearW:span(near,'x'),
        rimW:span(rim,'x'),rimD:span(rim,'z'),shirtH:span(face,'y'),shirtW:span(face,'x')}
      rows.push(Object.fromEntries(Object.entries(row).map(([k,x])=>[k,+x.toFixed(3)])))
      if(side===1 && [1,1.6,2].includes(size)){
        // Sample exterior cross-sections by height for visual comparison with the side views.
        const points=[]
        for(let y=1185;y<=1400;y+=5){
          const slice=band.filter(p=>Math.abs(p.y-y)<3)
          if(slice.length)points.push([y,Math.round(Math.max(...slice.map(p=>p.z))),Math.round(Math.max(0,...slice.filter(p=>p.z>130).map(p=>p.x)))])
        }
        profiles.push({size,columns:['height','front','outer'],points})
      }
    }
    for(const [col,size] of [1,1.3,1.6,2,1.59,1.61,1.8].entries()){
      const a=make(size)
      for(const side of [1,-1])measure(a,size,side)
      if(col<4)for(let j=0;j<3;j++){
        const yaw=[0,Math.PI/2,.83][j]
        cam.position.set(3*Math.sin(yaw),1.286,.052+3*Math.cos(yaw));cam.lookAt(0,1.286,.052)
        r.render(scene,cam); ctx.drawImage(r.domElement,col*360,j*405,360,405)
      }
      a.dispose()
    }
    return {png:sheet.toDataURL(),rows,profiles}
  })
  console.table(rows.filter(p=>p.side===1))
  writeFileSync(`qa/bust47-${tag}.png`,Buffer.from(png.split(',')[1],'base64'))
  writeFileSync(`qa/bust47-${tag}.json`,JSON.stringify({rows,profiles,errors},null,2))
  assert.deepEqual(errors,[])
  for(const sign of [1,-1]){
    const [normal,,limit,full]=rows.filter(x=>x.side===sign)
    assert(normal.low>1208 && normal.low<1230 && normal.tipY<1285,'100: lower, hanging silhouette')
    assert(normal.nearH>45 && normal.nearW>45,'100: broad, round face')
    assert(full.rimW>64 && full.rimD>55 && full.nearW>57,'200: round underside and front')
    for(const row of rows.filter(x=>x.side===sign && x.size>=1.6)){
      assert(Math.abs(row.low-limit.low)<.05 && Math.abs(row.world-limit.world)<.3,'supported drop')
      assert(Math.abs(row.tipZ-limit.tipZ)<1,'no forward spike')
    }
  }
}finally{await browser.close()}
