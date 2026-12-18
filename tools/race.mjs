import { page, snap, browser, errors, start, stats } from './play.mjs'
import assert from 'node:assert/strict'
try {
  const p = await page(1280, 720)
  p.setDefaultTimeout(18000)
  for (const mode of process.argv.length > 2 ? process.argv.slice(2) : ['beer', 'solo', 'coop']) {
    await start(p, mode)
    await p.waitForTimeout(300)
    const wait = async (d, t = 9000) => {
      try {
        await p.waitForFunction((n) => -game.focus.pose.z >= n || game.focus.pose.finished, d, { timeout: t })
      } catch (e) {
        console.log('stuck', d, await stats(p))
        throw e
      }
    }
    await p.keyboard.down('w')
    if (mode === 'beer') {
      await p.keyboard.down('f')
      await p.waitForFunction(() => game.focus.pose.down)
      await p.keyboard.up('f')
      await p.keyboard.up('w')
      await snap(p, 'fall')
      await p.waitForTimeout(420)
      console.log('fallen:', await stats(p))
      assert(await p.evaluate(() => game.player.frame.rig.length === 77 && game.player.frame.pose.broken > 0))
      for (let i = 0; i < 5; i++) await p.keyboard.press('r')
      await p.waitForFunction(() => !game.focus.pose.down)
      await p.keyboard.down('w')
    }
    await p.evaluate(() => {
      window.perf = []
      window.past = performance.now()
      window.steer = true
      function steer() {
        if (!steerOn()) return
        const f = game.focus?.pose
        if (f) {
          let k = game.input.keys,
            b = f.balance
          k.delete('KeyF')
          k.delete('KeyQ')
          if (Math.abs(b) > 0.16) k.add(b > 0 ? 'KeyQ' : 'KeyF')
          const cue=f.beat
          k.delete('KeyA');k.delete('KeyD')
          if(!cue&&!f.down){
            // Steer on the same centre samples as the actual curved trail.
            const path=game.course.path,d=-f.z,ix=Math.min(path.length-1,Math.max(0,Math.round(d+2.3)))
            const dx=path[ix]-f.x
            if(Math.abs(dx)>.51)k.add(dx>0?'KeyD':'KeyA')
            if(f.speed<.8&&!f.air&&game.course.boxes.some(b=>b.kind==='prop'&&Math.abs(b.z-f.z)<1.55))game.input.taps.add('Space')
          }
          if(cue?.key==='W'){
            if(k.has('KeyW'))window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyW'}))
            window.inMud=true
          }else if(window.inMud){window.inMud=false;window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW'}))}
          if(cue&&!cue.feedback&&cue.phase>.42&&cue.phase<.52&&!window.sentTap){
            const code=cue.key==='Space'?'Space':'Key'+cue.key
            window.dispatchEvent(new KeyboardEvent('keydown',{code}));window.dispatchEvent(new KeyboardEvent('keyup',{code}))
            window.sentTap=true
          }
          if(!cue||cue.phase<.3||cue.feedback)window.sentTap=false
          const time = performance.now()
          if (f.time > 1) perf.push(time - past)
          past = time
        }
        requestAnimationFrame(steer)
      }
      function steerOn() {
        return window.steer
      }
      steer()
    })
    const route=await p.evaluate(()=>game.course)
    let crossed=0
    for(const entry of route.signs){const d=entry.d+1
      await wait(d-4,22000)
      if(/KIIPEÄ|KALLIO/.test(entry.label))await wait(d+2,17000)
      if(entry.label.endsWith('RYÖMI')){await p.keyboard.down('c');await wait(d+2);if(mode==='solo'&&!crossed)await p.screenshot({path:'qa/crawl.jpg'});await wait(d+4.4);await p.keyboard.up('c')}
      if(entry.label.endsWith('LAUTAT')){
       if(!crossed&&mode==='beer'){await wait(d+.6);await p.waitForFunction(n=>game.focus.pose.z> -n,d-1,{timeout:5000});console.log('respawn after water',d)}
       for(const off of [-.78,3.88,8.88]){await wait(d+off);await p.keyboard.press('Space');if(!crossed&&mode==='beer'&&off===3.88)await p.screenshot({path:'qa/rafts.jpg'})}
       crossed++
      }
    }
    await wait(route.finish-.3,12000);await p.waitForSelector('#results[open]',{timeout:5000})
    await p.keyboard.up('w')
    await snap(p, mode + '-finish')
    console.log(
      mode,
      await p.locator('#results').innerText(),
      await p.evaluate(() => {
        window.steer = false
        const a = perf.sort((a, b) => a - b)
        return {
          samples: a.length,
          fps: (1000 * a.length) / a.reduce((s, n) => s + n, 0),
          p95: a[Math.floor(a.length * 0.95)],
          max: a.at(-1),
          bots: [...game.rows.values()].map((f) => [f.pose.z, f.pose.finished]),
        }
      }),
    )
    assert(await p.evaluate(() => game.focus.pose.finished))
    await p.click('#again')
    await p.waitForFunction(() => game.hub && game.focus)
    await p.waitForTimeout(400)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}