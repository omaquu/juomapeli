import * as T from 'three'
import { Build, paint, pick, rand, wood } from '../../world/landscape/Build'
import { sky } from '../../world/landscape/Lake'
import { cel } from '../../core/ShaderLibrary'
import type { Arena } from '../Contracts'

// A narrow buttress, built course by course from split granite slabs. Share the
// break line between neighbours and bevel each face back into the crevice.
function granite(a:Arena, half:number, top:number){
  const r=rand(a.seed+211), positions:number[]=[], colors:number[]=[], uv:number[]=[]
  const stone=paint(768,768,g=>{
    g.fillStyle='#eeeae4';g.fillRect(0,0,768,768)
    for(let i=0;i<7400;i++){
      const x=r()*768,y=r()*768,w=1+3*r()+12*(r()**12)
      g.fillStyle=i%3?'#54536523':'#fffceca0';g.beginPath();g.ellipse(x,y,w,w*r(),-.4,0,7);g.fill()
    }
    for(let i=0;i<35;i++){
      let x=r()*768,y=r()*768
      g.lineWidth=.8+r()*4;g.strokeStyle=i%3?'#74615f27':'#fffbefba';g.beginPath();g.moveTo(x,y)
      for(let j=0;j<20;j++){x+=r()*11;y-=r()*6-1;g.lineTo(x,y)}g.stroke()
    }
  })
  stone.wrapS=stone.wrapT=T.RepeatWrapping
  const add=(p:T.Vector3,c:T.Color,f:number)=>{
    positions.push(...p.toArray());colors.push(c.r*f,c.g*f,c.b*f);uv.push(p.x*.44,p.y*.44)
  }
  const rows=Math.ceil((top+5)/.83), cols=Math.ceil(half*2.7)
  let prev:T.Vector3[]=[]
  for(let j=0;j<=rows;j++){
    const row:T.Vector3[]=[]
    for(let i=0;i<=cols;i++){
      const end=i===0||i===cols
      const x=(i/cols*2-1)*half+(end?(i===0?-1:1)*r()*.24:(r()-.5)*.49)
      row.push(new T.Vector3(x,top-(rows-j)*(top+5)/rows+(j===rows?0:.18*Math.sin(x*1.1+j)+.21*(r()-.5)),-.185))
    }
    if(j)for(let i=0;i<cols;i++){
      const frame=[prev[i],prev[i+1],row[i+1],row[i]]
      const mid=frame.reduce((v,p)=>v.addScaledVector(p,.25),new T.Vector3())
      const c=new T.Color(pick(r,[0x948994,0xa9a0a4,0xb7a69d,0x92878b,0x827d89,0xa69996]))
      const face=frame.map(p=>p.clone().lerp(mid,.06+r()*.19).setZ(.047-r()*.11))
      for(let k=0;k<4;k++){
        const l=(k+1)%4
        add(frame[k],c,.32);add(frame[l],c,.34);add(face[l],c,.93)
        add(frame[k],c,.32);add(face[l],c,.96);add(face[k],c,.91)
      }
      for(const k of [0,1,2,2,3,0])add(face[k],c,1)
    }
    prev=row
  }
  const geo=new T.BufferGeometry()
  for(const [name,array,size] of [['position',positions,3],['color',colors,3],['uv',uv,2]] as const)
    geo.setAttribute(name,new T.Float32BufferAttribute(array,size))
  geo.computeVertexNormals()
  const cliff=new T.Mesh(geo,cel('#ffffff',{map:stone,vertexColors:true,flatShading:true,roughness:1}))
  cliff.receiveShadow=true;cliff.name='Rapakivi';a.scene.add(cliff)
}

export function valley(a:Arena,top:number,half:number){
  const scene=a.scene, r=rand(a.seed+331), b=new Build(), woodwork=new Build(), snow=a.weather==='snow'
  const sun=new T.DirectionalLight('#ffefd1',2.45), cloudy=a.weather==='storm'||a.weather==='rain'
  sun.castShadow=true; sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.018;sun.shadow.bias=-.00015
  Object.assign(sun.shadow.camera,{left:-4,right:4,bottom:-4,top:4,near:.4,far:23})
  if(cloudy)sun.intensity=1.65
  scene.add(sky(),sun,sun.target,new T.HemisphereLight('#dbf2ff','#ffd5bf',1.68))
  scene.fog=new T.FogExp2('#bbe1f0',cloudy?.02:.014)
  granite(a,half,top)
  // Islands sit on the same shoreline even as the camera rises past the pines.
  const lake=-12
  b.box(0x3498ab,0,lake-.1,-45,330,.2,250)
  for(let i=0;i<1300;i++)b.box(pick(r,[0x63b5c3,0x78cad0,0xb6dfde]),(r()-.5)*150,lake+.01,-r()*100,1+r()*3,.015,.05+r()*.15)
  for(let k=0;k<2;k++)for(let i=-12;i<=12;i++){
    const d=57+k*43+17*r(),theta=i*.134,x=d*Math.sin(theta),z=-d*Math.cos(theta)
    const h=(k?34:10)+14*r()
    b.put('puff',pick(r,[0x467e7c,0x548080,0x5a8479]),x,lake-1,z,29,h,22,0,r(),.18*r())
    for(let n=0;n<45;n++){
      const dx=(r()-.5)*20,dz=(r()-.5)*11
      const base=lake-1+.4*h*Math.sqrt(1-(dx/14)**2-(dz/11)**2)
      b.put('cone',pick(r,[0x315e5c,0x3c6b59,0x3d786b]),x+dx,base,z+dz,2.7,4+r()*4,2.7)
      b.put('pebble',pick(r,[0x315e5c,0x3c6b59,0x3d786b]),x+dx,base-.5,z+dz,4,4,3.8)
    }
  }
  const pine=(x:number,y:number,z:number,h:number)=>{
    b.put('stem',0x704739,x,y+.4*h,z,h*.076,h*.8,h*.076)
    for(let i=0;i<5;i++){
      const d=(.42-.051*i)*h
      b.put('cone',i>2?(snow?0xe0f3f5:0x589957):i?0x387454:0x225753,x,y+h*(.38+i*.12),z,d,h*.38,d,0,i*1.6)
    }
  }
  for(const s of [-1,1])for(let i=0;i<7;i++){
    const x=s*(4+i*3+r()*2),z=-7-r()*22
    b.put('puff',0x689352,x,lake,z,9,3.8,7)
    for(let j=0;j<10;j++)pine(x+(r()-.5)*5,lake+.85,z+(r()-.5)*4,1+r()*4)
  }
  b.box(0x665d6b,0,top/2-6.02,-1.34,2*half,top+11.95,2.29)
  for(const s of [-1,1]){
    for(let y=-6;y<top;y+=.38+r()*.76){
      const x=s*(half-.01+r()*.14),d=.5+r()*.64
      b.put('puff',pick(r,[0x817888,0x908286,0x696473]),x,y-.35,-.84,d,1.5+r(),2.13,0,.1,.25*r())
      if(r()>.65||a.activity==='hoist')continue
      b.put('puff',0x6a6068,x,y-.12,-.09,.61,.41,.69)
      b.put('pebble',snow?0xe8f7ff:0x669834,x,y,.095,.69,.22,.46)
      for(let i=0;i<32;i++){
        const u=(r()-.5)*.42,v=r()*.14,h=.06+r()*.2
        b.put('cone',pick(r,[0x649834,0xadd64b,0xdddc6b,0x37804b]),x+u,y+.05+h*.39,.11+v,.039,h,.037,.24,r(),-u*3)
        if(i%5===0)b.put('orb',i%2?0xf9cb59:0xed77a4,x+u,y+.07+h*.77,.15+v,.054,.06,.053)
      }
    }
    pine(s*(half-.24),top-.18,-1.74,2.1+r()*1.2)
    pine(s*(half+2.18),-5,-1.34,4.2+r()*1.8)
    b.put('puff',0x7d7778,s*(half+1.85),-8,-1.9,5,8,6)
  }
  for(let j=0;j<14;j++){
    woodwork.box(j%2?0xcb8456:0xb7764e,0,a.activity==='hoist'?-.29:-.17,j*.15-.42,half*2+.32,.15,.145)
    woodwork.box(j%2?0xe2a870:0xc98650,0,top-.04,-j*.15+.04,half*2+.28,.08,.146)
  }
  woodwork.finish(scene,true,wood()); b.finish(scene,false)
  const flag=new Build()
  flag.put('pole',0xe8ddc4,-half+.14,top+.95,-.46,.048,1.94,.048)
  flag.box(0xfffaf0,-half-.32,top+1.57,-.46,.9,.57,.022)
  flag.box(0x2353a0,-half-.32,top+1.57,-.46,.902,.135,.023)
  flag.box(0x2353a0,-half-.19,top+1.57,-.46,.135,.57,.024)
  flag.finish(scene)
  return {follow(y:number){sun.position.set(-5,y+7,6);sun.target.position.y=y},dispose(){sun.shadow.dispose()}}
}
