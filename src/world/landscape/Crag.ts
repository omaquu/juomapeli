import * as T from 'three'
import { applyAnime, cel } from '../../core/AnimeShader'
import type { Course, Box } from '../../core/Types'
import { rand, pick } from './Build'
import { air, field } from './Surface'

type Point = [number,number,number]
const granite = [0x807d86,0x90929d,0x7d8491,0x979292,0x968a86,0x80899a]
const moss = [0x527042,0x8c9f49,0xadba53,0x45684b]
class Facets {
  pos:number[]=[]
  rgb:number[]=[]
  tint=new T.Color()
  tri(a:Point,b:Point,c:Point,color:number,light=1) {
    this.tint.set(color).multiplyScalar(light)
    this.pos.push(...a,...b,...c)
    for(let i=0;i<3;i++)this.rgb.push(this.tint.r,this.tint.g,this.tint.b)
  }
  quad(a:Point,b:Point,c:Point,d:Point,color:number,light=1) {
    this.tri(a,b,d,color,light);this.tri(d,b,c,color,light)
  }
  bridge(a:Point[],b:Point[],color:number,light=1) {
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      this.quad(a[i],a[j],b[j],b[i],color,light)
    }
  }
  geometry() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
    g.computeVertexNormals()
    return g
  }
}

// Sandblasted resin lip, dark fixing plate and recessed steel bolt. Instance
// colours tint the resin; vertex colours keep the underside in contact shadow.
function grip() {
  const f=new Facets(),white=0xffffff
  function ring(w:number,h:number,z:number,dy=0):Point[]{
    return [[-.9,.53],[-1,-.28],[-.48,-.78],[.23,-1],[.89,-.64],[1,.26],[.54,.87],[-.46,1]].map(([x,y])=>[x*w,dy+y*h,z])
  }
  const a=ring(.131,.072,-.054),b=ring(.126,.071,.032),c=ring(.106,.06,.076,.013)
  const d=ring(.073,.035,.092,.008),e=ring(.016,.016,.093),bolt=ring(.009,.009,.094)
  f.bridge(a,b,white,.43);f.bridge(b,c,white,.89);f.bridge(c,d,white,1.31);f.bridge(d,e,white)
  f.bridge(e,bolt,0x463c44)
  for(let i=0;i<bolt.length;i++)f.tri(bolt[i],bolt[(i+1)%bolt.length],[0,0,.094],0xbbc5c6,1.7)
  return f.geometry()
}

// No crossbar above the route: each upright has its own footplate, tape and cap.
function handle() {
  const f=new Facets()
  function ring(radius:number,y:number):Point[]{
    return Array.from({length:8},(_,i)=>[radius*Math.sin(i*Math.PI/4),y,radius*Math.cos(i*Math.PI/4)])
  }
  let last=ring(.051,-.084)
  for(const [h,r,c] of [[.06,.051,0x37465b],[.09,.029,0xe4cc94],[.43,.029,0xa45b2d],[.48,.03,0xffdb50],
    [.84,.029,0xa45b2d],[.89,.03,0xffdb50],[1.08,.029,0xa45b2d],[1.14,.033,0x214868],[1.15,.027,0xfff1b6]]){
    const next=ring(r,h)
    f.bridge(last,next,c);last=next
  }
  for(let i=0;i<8;i++)f.tri(last[i],last[(i+1)%8],[0,1.15,0],0xffefa8)
  // Socket extends into the vertical face, not across the landing.
  const a:Point[]=[[-.064,-.09,-.126],[.064,-.09,-.126],[.064,-.021,-.126],[-.064,-.021,-.126]]
  const b:Point[]=a.map(([x,y])=>[x,y,-.021])
  f.bridge(a,b,0x354459);f.quad(b[0],b[1],b[2],b[3],0x526581)
  return f.geometry()
}

function stone(){
  const m=cel(0xffffff,{vertexColors:true,roughness:.92,side:T.DoubleSide}),shade=m.onBeforeCompile
  applyAnime(m).rim.value=.012
  m.customProgramCacheKey=()=> 'graniitti-1'
  m.onBeforeCompile=(s,r)=>{
    shade.call(m,s,r)
    s.uniforms.uAir=air
    s.vertexShader='varying vec3 vCrag;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCrag=position;')
    s.fragmentShader=field+'varying vec3 vCrag;uniform vec3 uAir;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec2 p=vCrag.xy+vCrag.z*vec2(.24,-.7);
      float grit=field(p*42.);
      float cloud=drift(p*3.+.16*grit);
      float fine=1.-smoothstep(.012,.053,length(fwidth(p)));
      float band=abs(fract(.54*p.y-.16*p.x+.13*cloud)-.5);
      diffuseColor.rgb*=.72+.51*cloud+.29*(grit-.5)*fine;
      diffuseColor.rgb+=vec3(.29,.25,.19)*(1.-smoothstep(.003,.022,band))*smoothstep(.39,.55,cloud);
      float lichen=smoothstep(.64,.69,cloud+.13*(grit-.5)*fine);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.38,.103)*(.46+grit),lichen*.76);
      diffuseColor.rgb*=(1.-.33*uAir.x)*(.70+.30*smoothstep(0.,.61,vCrag.y));
      roughnessFactor-=.36*uAir.x;
    `)
  }
  return m
}

function crag(b:Box,run:number){
  const f=new Facets(),r=rand(4411+Math.round(b.z*10)),top=b.y+b.h/2,face=b.z+b.d/2
  const left=b.x-b.w/2,right=b.x+b.w/2,back=face-b.d
  f.quad([left,top,face],[right,top,face],[right,top,back],[left,top,back],0xb0a591)
  f.quad([left,-.4,face-.076],[right,-.4,face-.076],[right,top,face-.076],[left,top,face-.076],0x514f5b)
  // Adjacent cells share jagged fault lines, with a second, inset polygon for
  // the exposed face. The hand plane stays within 4 cm of the collider.
  const edges=[0,.091,.202,.274,.455,.611,.74,.882,1]
  const seams=edges.map((u,i):Point[]=>Array.from({length:6},(_,j)=>[
    left+b.w*u+(i&&i<edges.length-1?(r()-.5)*.24+.19*Math.sin(1.6*j+i):0),
    j===5?top:j===0?-.24:j*top/5+(r()-.5)*.46,face-(j===5?0:.066)]))
  for(let i=0;i<edges.length-1;i++)for(let j=0;j<5;j++){
    const rim=[seams[i][j],seams[i+1][j],seams[i+1][j+1],seams[i][j+1]]
    const x=rim.reduce((s,p)=>s+p[0],0)/4,y=rim.reduce((s,p)=>s+p[1],0)/4
    const cap:Point[]=rim.map(([u,v])=>[u+(x-u)*(.047+r()*.24),v+(y-v)*(.08+r()*.24),face-.021+r()*.062])
    const tint=pick(r,granite)
    f.bridge(rim,cap,tint,.64);f.quad(cap[0],cap[1],cap[2],cap[3],tint)
  }
  // Shoulders carry the flat crown into the actual downhill box. Close the
  // exposed underside right down to the bank instead of a floating ramp.
  for(const side of [-1,1]){
    const x=side<0?left:right, tail=back-run, apron=x+.14*side
    f.quad([x,-.45,face],[x,top,face],[x,top,back],[apron,-.45,back],0x666671)
    f.quad([apron,-.45,back],[x,top,back],[x,0,tail],[apron,-.45,tail],0x6a6870)
    f.quad([b.x,-.4,back],[x,-.4,back],[x,top,back],[b.x,top,back],0x686373)
    function outcrop(cx:number,z:number,y:number,w:number,h:number,d:number,green=false){
      const foot:Point[]=[],shoulder:Point[]=[],crown:Point[]=[]
      for(let j=0;j<7;j++){
        const a=(j+r()*.38)*2*Math.PI/7,dx=w*Math.cos(a),dz=d*Math.sin(a)
        foot.push([cx+dx,y,z+dz]);shoulder.push([cx+dx*.84,y+h*(.48+r()*.37),z+dz*.82])
        crown.push([cx+dx*.51,y+h*(.85+r()*.15),z+dz*.46])
      }
      const hue=pick(r,green?moss:granite)
      f.bridge(foot,shoulder,hue,.69);f.bridge(shoulder,crown,hue)
      for(let i=0;i<7;i++)f.tri(crown[i],crown[(i+1)%7],[cx,y+h,z],hue,1.21)
    }
    for(let j=0;j<14;j++){
      const dist=(b.d+run)*j/14, h=top*Math.min(1,(b.d+run-dist)/run)
      outcrop(x+side*1.01,face-dist,-.46,1.31,h*(1.09+r()*.45)+.41,1.14+r())
      outcrop(x+side*2.35,face-dist,-.64,1.54,h*(.54+r()*.57)+.64,1.7+r())
    }
    for(let i=0;i<47;i++){
      const w=.12+r()**2*.66
      outcrop(x+side*(w+3.3*r()),face+1+r()*2,-.26,w,.29+w*r(),w*.86,i%3===0)
    }
  }
  return f.geometry()
}

export function climbs(c:Course,root:T.Group) {
  const holds=grip(),rails=handle(),rock=stone(),enamel=cel(0xffffff,{vertexColors:true,roughness:.66})
  applyAnime(enamel).rim.value=.029
  for(const [i,b] of c.boxes.entries()){
    if(b.kind!=='climb')continue
    const rows=b.mountain?8:4, face=b.z+b.d/2,top=b.y+b.h/2
    if(b.mountain){
      const run=c.boxes[i+1],span=run?.rx?run.d*Math.cos(run.rx):12
      const cliff=new T.Mesh(crag(b,span),rock)
      cliff.name='Graniittikallio';cliff.castShadow=cliff.receiveShadow=true
      root.add(cliff)
    }
    const r=rand(515+Math.round(face*8)),palette=[0x38efd6,0xff7341,0xffd632,0x91ed37]
    const mesh=new T.InstancedMesh(holds,enamel,rows*16),poles=new T.InstancedMesh(rails,enamel,16)
    const t=new T.Object3D(),color=new T.Color()
    mesh.name='Kiipeilyotteet';poles.name='Nousukahvat'
    for(let j=0;j<16;j++){
      const x=b.x+(j-7.5)*.54
      poles.setMatrixAt(j,new T.Matrix4().makeTranslation(x,top,face+.058))
      for(let q=0;q<rows;q++){
        const n=j*rows+q
        t.position.set(x,top*(q+.5)/rows,face)
        t.rotation.z=(r()-.5)*.79
        t.scale.set(.85+r()*.42,.85+r()*.33,1);t.updateMatrix()
        mesh.setMatrixAt(n,t.matrix)
        mesh.setColorAt(n,color.set(palette[(j+2*(q%2))%4]).multiplyScalar(1.38))
      }
    }
    for(const part of [mesh,poles]){
      part.receiveShadow=part.castShadow=true
      const lod=new T.LOD();lod.position.set(b.x,top/2,face);part.position.copy(lod.position).negate()
      lod.addLevel(part,0).addLevel(new T.Group(),part===mesh?52:92);root.add(lod)
    }
  }
}
