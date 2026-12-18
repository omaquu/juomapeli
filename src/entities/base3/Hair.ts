import * as T from 'three'
import {canvas,random} from './Paint'

type Point=[number,number,number]
const V=T.Vector3, curve=(a:T.Vector3[])=>new T.CatmullRomCurve3(a,false,'catmullrom',.48)

// Soft ash-blonde fibre swatch, vertical growth. Shared by the entire haircut.
function fibre(){
  const {p,map}=canvas(512,512),r=random(224)
  p.fillStyle='#c6b59e';p.fillRect(-256,-256,512,512)
  for(let i=0;i<910;i++){
    const x=r()*522-261,drift=r()*7-3.5
    p.beginPath();p.moveTo(x,256);p.bezierCurveTo(x-drift,110,x+drift,-40,x+drift*.7,-256)
    p.lineWidth=i<80?r()*14:r()*1.7
    p.strokeStyle=r()<.46?'#5e3d31':'#fff6de';p.globalAlpha=(i<80?.12:.29)*r();p.stroke()
  }
  map.wrapS=T.RepeatWrapping;return map
}

// Cross-sections fan out from an off-centre part over the skull. The first
// rows define the swept fringe, not an ellipsoid cap with bangs glued on.
const guides:Point[][]=[
  [[0,76,29],[12,69,38],[39,49,35],[62,29,21],[77,2,10],[74,-37,11],[65,-79,14],[69,-125,16]],
  [[0,89,25],[19,87,38],[51,65,35],[74,34,19],[85,0,0],[83,-42,0],[75,-88,3],[86,-139,6]],
  [[0,107,9],[26,107,29],[60,86,24],[86,42,3],[94,-10,-13],[89,-62,-10],[84,-111,-8],[74,-150,-4]],
  [[0,123,-11],[32,126,10],[70,97,5],[92,47,-15],[99,-12,-25],[93,-74,-22],[86,-130,-13],[67,-160,-4]],
  [[0,134,-32],[39,135,-18],[75,107,-21],[100,52,-40],[105,-10,-43],[101,-73,-36],[92,-127,-32],[108,-154,-25]],
  [[0,139,-54],[40,138,-46],[80,109,-50],[102,54,-58],[107,-12,-67],[108,-72,-58],[107,-128,-52],[88,-170,-56]],
  [[0,138,-79],[46,135,-74],[84,107,-76],[102,52,-84],[106,-11,-85],[107,-71,-83],[99,-123,-78],[97,-165,-78]],
  [[0,133,-100],[43,132,-100],[83,101,-107],[99,50,-114],[102,-12,-110],[103,-74,-109],[105,-131,-109],[83,-162,-111]],
  [[0,126,-119],[40,122,-122],[74,95,-133],[94,48,-139],[97,-11,-136],[95,-70,-134],[92,-125,-134],[84,-169,-128]],
  [[0,117,-132],[37,112,-146],[67,85,-154],[81,37,-160],[85,-14,-155],[82,-67,-156],[87,-123,-157],[67,-164,-154]],
  [[0,107,-143],[31,99,-159],[51,75,-173],[61,33,-179],[63,-17,-175],[65,-76,-177],[55,-123,-173],[61,-162,-166]],
  [[0,98,-151],[18,87,-169],[28,65,-185],[33,28,-191],[35,-24,-189],[36,-77,-184],[41,-127,-181],[24,-163,-177]],
  [[0,89,-157],[1,80,-174],[1,58,-188],[1,24,-196],[1,-28,-195],[1,-77,-191],[1,-121,-182],[1,-165,-181]],
]

export function hair(){
  const pins:T.Vector3[][]=[]
  const pos:number[]=[],ix:number[]=[],uv:number[]=[],colors:number[]=[],rand=random(3921)
  function point(p:T.Vector3,u:number,t:number,l:number){
    pos.push(.001*p.x,.001*p.y,.001*p.z);uv.push(u,1-t)
    const root=T.MathUtils.smoothstep(t,0,.32),tip=T.MathUtils.smoothstep(t,.52,.95)
    colors.push(l*(.31+.69*root-.29*tip),l*(.23+.82*root-.33*tip),l*(.23+.93*root-.34*tip))
  }
  function quad(k:number,n:number){ix.push(k-n-1,k-n,k,k-n-1,k,k-1)}
  for(const s of [-1,1]){
    const rows=guides.map((row,j)=>curve(row.map(([x,y,z],i)=>{
      const part=-18*Math.max(0,1-j/9)*Math.max(0,1-i*.26)
      return new V(s*x+part,y+(s===-1?8:-6)*Math.max(0,1-j*.5)*Math.sin(i*.68),z)
    })))
    const steps=48
    const arcs=Array.from({length:steps+1},(_,i)=>curve(rows.map(c=>c.getPoint(i/steps))))
    const at=(i:number,u:number)=>arcs[i].getPoint(T.MathUtils.clamp(u/12,0,1))
    if(s===-1)for(const start of [15,17]){
      const rail=[]
      for(let i=0;i<10;i++){
        const u=.4+i*.307,p=at(start+Math.floor(i*.68),u)
        const q=at(start+Math.ceil(i*.68),u);p.lerp(q,i*.68%1)
        rail.push(p.clone().addScaledVector(new V(p.x,p.y*.25,p.z+68).normalize(),11-10*(i/9)**6-11*(1-i/9)**4).multiplyScalar(.001))
      }
      pins.push(rail)
    }
    // Scalp lining joins the part; the outer locks finish as separate pointed tips.
    for(let i=0;i<=steps;i++)for(let j=0;j<=60;j++){
      const t=i/steps,p=at(i,j/5);p.x-=s*1.1
      point(p,j*.085,t,.52);if(i&&j)quad(pos.length/3-1,61)
    }
    function lock(center:number,width:number,depth:number,brightness:number,wisp=false){
      const drift=rand()*.45-.225,tipBias=rand()-.5,phase=rand()*6.28,offset=rand(),span=wisp?4:9
      for(let i=0;i<=steps;i++){
        const t=i/steps,taper=1-.992*T.MathUtils.smoothstep(t,.67,1),band=Math.sin(Math.PI*t)
        const c=center+drift*band+tipBias*(1-taper)*width
        for(let j=0;j<=span;j++){
          const x=j/span*2-1,u=c+width*x*taper, p=at(i,u)
          const normal=new V(p.x+18*(1-t),Math.max(0,p.y-48),p.z+68).normalize()
          if(u<0){p.x+=s*u*14*band;p.y+=u*7*band;p.z-=u*4*band}
          const lift=depth*(.18+.82*(1-x*x))*Math.min(1,t*5+.05)+Math.sin(phase+t*10)*band*1.6
          p.addScaledVector(normal,lift)
          if(wisp){p.z+=band*3;p.x+=s*band*Math.sin(phase+t*7)*3}
          const streak=1+.25*Math.exp(-(((t-.31+.05*x+.028*Math.sin(phase))/.086)**2))
          point(p,offset+x*width*.34,t,brightness*streak*(1-.38*x*x))
          if(i&&j)quad(pos.length/3-1,span+1)
        }
      }
    }
    for(let j=0;j<20;j++)lock(.29+j*.602,.47+rand()*.12,3+rand()*4,.89+rand()*.28)
    for(let j=0;j<16;j++)lock(rand()*11.8,.055+rand()*.11,6+rand()*3,.82+rand()*.51,true)
    for(let j=0;j<7;j++)lock(.05+rand()*2.2,.015+rand()*.035,5+rand()*5,1.26,true)
    // Sweep thin, tapering flyaways over the hairline and in front of the cheek.
    for(let n=0;n<18;n++){
      const a=rand(), offset=rand(), loose=n>12, light=.52+rand()*.84
      const path=curve([new V(-18,77+a*15,28),new V(-18+s*15,65+a*12,43),
        new V(s*(s>0?27:46),41+(s<0?8:-6)+a*17,44),
        new V(s*(59+a*10),18+a*14,32),new V(s*(69+a*10),-11,23),
        new V(s*(59+a*12),-56,26),new V(s*(61+a*19),-93,22),new V(s*(48+a*39),-121-rand()*45,21)])
      const width=loose?1.28+rand()*2.2:.17+rand()*.33
      for(let i=0;i<=44;i++){
        const t=i/44, p=path.getPoint(t), d=path.getTangent(t),across=new V(d.y,-d.x,.16*s).normalize()
        const w=width*Math.sin(Math.PI*(.03+.97*t))**.61
        p.x+=s*Math.sin(8*t+a*7)*4*t
        if(s<0)p.z-=8*Math.sin(Math.PI*Math.min(1,t/.42))
        for(let j=0;j<=2;j++){
          const q=p.clone().addScaledVector(across,(j-1)*w);q.z+=j===1?w*.31:0
          point(q,offset+.014*j*width,t,light*(j===1?1:.66));if(i&&j)quad(pos.length/3-1,3)
        }
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(ix);geo.computeVertexNormals()
  // Blend high-frequency card normals with the curvature of the scalp at the part.
  const n=geo.getAttribute('normal')
  for(let i=0;i<n.count;i++){
    const p=new V().fromArray(pos,i*3).multiplyScalar(1000),a=new V().fromBufferAttribute(n,i)
    const radial=new V(p.x,Math.max(0,p.y-48),p.z+68).normalize()
    if(a.dot(radial)<0)radial.negate()
    a.lerp(radial,.57*T.MathUtils.smoothstep(p.y,28,90)).normalize();n.setXYZ(i,a.x,a.y,a.z)
  }
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,map:fibre(),vertexColors:true,roughness:.71}))
  mesh.name='Huurre'
  for(const [i,rail] of pins.entries()){
    const pin=new T.Mesh(new T.TubeGeometry(curve(rail),36,i===0?.0015:.0026,10),
      new T.MeshStandardMaterial({color:i===0?0xffcd86:0x164376,metalness:.29,roughness:.31}))
    pin.name=i===0?'Kulta':'Sininen';mesh.add(pin)
  }
  return mesh
}