import { chromium } from 'playwright'
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
try {
 const page=await browser.newPage({viewport:{width:1360,height:768}})
 page.on('pageerror',console.error)
 page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await page.route('**/stage-test',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><canvas id="game"></canvas>'}))
 await page.goto('http://127.0.0.1:5279/stage-test')
 console.log(await page.evaluate(async()=>{
  const {Stage}=await import('/src/core/Stage.ts'),stage=new Stage()
  stage.view({x:0,y:0,z:0},.016,{angle:0,pitch:0,zoom:1},false,false)
  stage.draw(.016,1,1);stage.draw(.016,1.016,1.016)
  return {picked:stage.pick(360,285),calls:stage.renderer.info.render.calls}
 }))
 await page.screenshot({path:'qa/land-stage.jpg',quality:94})
} finally {await browser.close()}
