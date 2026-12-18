// With node tools/devLocal.mjs 5465 running: node tools/clay2.mjs [before|after] [firefox|chromium]
import { firefox,chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync,writeFileSync } from 'node:fs'
const name=process.argv[2]||'after',engine=process.argv[3]||'firefox',out=`qa/clay2/${engine}-${name}`
mkdirSync(out,{recursive:true})
const browser=await (engine==='firefox'?firefox.launch():chromium.launch({channel:'chromium',args:['--enable-gpu','--use-angle=d3d11']}))
try {
 const page=await browser.newPage(),errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(-800))}})
 // Replay only the original shader; keep rig, animation and lighting identical.
 if(name==='before')await page.route('**/src/entities/ExposureShader.ts*',async route=>{
  const response=await route.fetch(),source=await response.text()
  const body=source.replace(/\/\/ A jittered suspended[^]*?\/\/ Signed distance/,'// Signed distance')
   .replace('  if(uCoat.z+uCoat.w>0.) {',`  float pool=wxVolume(p*13.);
  float grain=wxVolume(p*145.);
  float flecks=.56*pool+.25*wxVolume(p*52.)+.19*grain;
  float clay=0.;
  if(uCoat.z+uCoat.w>0.) {`)
   .replace(/    \/\/ Break the lattice[^]*?  float frost=0\.;/,`    float spots=smoothstep(.84,.95,grain)*smoothstep(.12,.42,amount);
    clay=max(spots,smoothstep(.86,.95,flecks+amount*.387))*smoothstep(.0,.2,amount);
    vec3 earth=mix(vec3(.048,.019,.008),vec3(.218,.107,.041),grain);
    diffuseColor.rgb=mix(diffuseColor.rgb,earth,clay*.96);
    roughnessFactor=mix(roughnessFactor,.46,clay);
  }
  float frost=0.;`)
  assert.ok(body.includes('float spots=')&&!body.includes('wxSplash'))
  await route.fulfill({response,body})
 })
 await page.goto('http://127.0.0.1:5465/clay2.html');await page.waitForFunction(()=>window.clay)
 const snap=async tag=>writeFileSync(`${out}/${tag}.png`,Buffer.from(await page.evaluate(()=>document.querySelector('canvas').toDataURL().split(',')[1]),'base64'))
 const initial=await page.evaluate(()=>clay.info()),metrics={}
 for(const state of ['dry','rain','snow','boots','mud','wash']){
  await page.evaluate(s=>clay.draw('full',s),state);await snap(state)
 }
 for(const view of ['arms','legs']){await page.evaluate(v=>clay.draw(v,'mud'),view);await snap(view)}
 for(let n=0;n<6;n++){
  await page.evaluate(k=>clay.run(k),n?5:21)
  for(const view of ['play','full','arms','legs']){
   const rows=await page.evaluate(v=>clay.sample(v),view)
   rows.forEach(({error,energy,affected},i)=>{
    const k=view+(i?'-female':'-male'),m=metrics[k]??={error:0,energy:0,affected:0}
    m.error+=error;m.energy+=energy;m.affected+=affected;m.relative=Math.sqrt(m.error/m.energy)
   })
   if(!n)await snap('run-'+view)
  }
 }
 const final=await page.evaluate(()=>{clay.draw('full','mud');return clay.info()});await page.evaluate(()=>clay.race());await snap('race')
 console.table(metrics);console.log({initial,final,errors});writeFileSync(`${out}/metrics.json`,JSON.stringify({metrics,initial,final,errors},null,2))
 assert.deepEqual(errors,[]);assert.equal(final.error,0);assert.deepEqual(final,initial)
 for(const [k,m] of Object.entries(metrics)){
  assert.ok(m.affected>100,`too little clay on ${k}`)
  if(name!=='before')assert.ok(m.relative<(k.startsWith('play')?.18:k.startsWith('full')?.09:.046),`aliasing on ${k}`)
  else if(k.startsWith('play'))assert.ok(m.relative>.18,`did not reproduce ${k}`)
 }
}finally{await browser.close()}
