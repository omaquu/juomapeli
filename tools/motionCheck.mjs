import {browser} from './play.mjs'
try{const p=await browser.newPage({viewport:{width:720,height:540}});p.on('pageerror',console.log);p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(-800))});await p.goto('http://127.0.0.1:5329/actor.html');await p.waitForFunction(()=>window.show,null,{timeout:8500})
 for(const [j,speed,yaw] of [[0,0,0],[1,0,1.3],[2,5.25,1.54],[3,5.25,0]]){const data=await p.evaluate(({speed,yaw})=>{
 show({speed,yaw,frames:40});const a=actors[0],rig=a.rig,ps=[],position=o=>a.root.worldToLocal(o.getWorldPosition(new T.Vector3())).toArray().map(n=>Math.round(n*1000));
 for(let t=0;t<120;t++){a.update(1/60,{speed,crawl:false,mud:false,air:false,down:false,balance:0,time:t/60},'runner');if(t%10===0)ps.push([position(rig.joints[0]),position(rig.joints[2]),position(rig.joints[11]),position(rig.joints[12])])}renderer.render(scene,cam);return ps},{speed,yaw});if(j===0||j===2)console.log(JSON.stringify(data));await p.screenshot({path:`qa/${process.argv[2]||'gait'}-${j}.jpg`})}}
 finally{await browser.close()}
