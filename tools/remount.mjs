import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chromium',args:['--enable-gpu']})
try{
 const p=await b.newPage({viewport:{width:1380,height:620}}),errors=[]
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});await p.route('**/favicon.ico',r=>r.fulfill({status:204}));p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.goto((process.env.DEV||'http://127.0.0.1:5450')+'/actor.html');await p.waitForFunction(()=>window.show)
 const v=await p.evaluate(async()=>{
  const {Team}=await import('/src/entities/Team.ts'),{initial}=await import('/src/core/Types.ts'),{PhysicsSimulation}=await import('/src/core/PhysicsSimulation.ts'),{idle}=await import('/src/modes/BaseMode.ts')
  const {T,R}=await import('/tools/sceneDeps.ts');await R.init()
  // Use the application's own root objects and rig. The rendering context is independent of the dev scene.
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(1380,620);document.body.replaceChildren(renderer.domElement)
  const sc=new T.Scene(),cam=new T.OrthographicCamera(-7.3,7.3,3.15,-3.15,.02,55),sun=new T.DirectionalLight('#fff8e4',2.2);sun.position.set(6,5,-4)
  sc.add(sun,new T.HemisphereLight('#fffdf0','#efeded',1.45),new T.GridHelper(14,14).translateY(.36),new T.GridHelper(14,14).translateY(-2.68));sc.background=new T.Color('#bad5de')
  cam.position.set(21,1.3,4);cam.lookAt(0,0,0)
  const result=[]
  for(const [row,first] of ['male','female'].entries()){
    const group=new T.Group();sc.add(group)
    const sim=new PhysicsSimulation({mode:'solo',rhythm:true,nonce:17,eliminate:false,spawnX:0,course:{boxes:[{x:0,y:-.5,z:-12,w:10,h:1,d:40}],path:[0],finish:26,water:[-99,-99],checks:[0]}})
    for(let i=0;i<320&&!sim.pose.down;i++)sim.tick({...idle,z:-1,balance:1})
    if(!sim.pose.down)throw Error('No fall');for(let i=0;i<80;i++)sim.tick({...idle})
    const fall=sim.frame(),frames=[fall];let start=-1
    for(let i=0;i<100;i++){sim.tick({...idle,rise:i<6});if(start<0&&!sim.pose.down)start=i;if([9,21,32,41,60].includes(i-start))frames.push(sim.frame())}
    for(const [i,f] of frames.entries()){
      const gr=new T.Group();group.add(gr);const t=new Team(gr,{...initial,body:first},'solo',{...initial,body:row?'male':'female',hair:row?0:2,color:'#2377b4'},'')
      t.draw(1/60,fall,true);t.draw(1/60,f,true)
      gr.position.set(-f.pose.x,row? -2.68:.36,(2.5-i)*2.37-f.pose.z)
      const h=t.passenger.root.position.y;const foot=t.passenger.rig.joints[12].getWorldPosition(new T.Vector3());gr.worldToLocal(foot);result.push([row,i,f.pose.remount??null,h,foot.y]);if(!Number.isFinite(h))throw Error('NaN')
    }
    sim.dispose()
  }
  renderer.render(sc,cam);return result
 });console.log(v);assert.equal(v.length,12);for(const row of v.filter(x=>x[1]===2||x[1]===3))assert(row[4]>.08);await p.screenshot({path:'qa/remount.jpg'});assert.deepEqual(errors,[])
}finally{await b.close()}