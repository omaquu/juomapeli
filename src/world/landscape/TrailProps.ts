import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { applyAnime, cel } from '../../core/AnimeShader'
import { seeded } from '../../core/MathUtils'
import type { Course } from '../../core/Types'
import type { Prop } from '../../maps/Fields'
import { field, air } from './Surface'

// Model space: metres, foot at zero, front +Z. One tinted prototype per kind.
// Rock and tires: refs/trail/kit.png and the two isolated img2threejs studies.
class Model {
  parts:T.BufferGeometry[]=[]
  add(g:T.BufferGeometry,tint:number,x=0,y=0,z=0){
    const geo=g.index?g.toNonIndexed():g
    if(geo!==g)g.dispose()
    geo.deleteAttribute('uv')
    const color=new T.Color(tint), count=geo.attributes.position.count
    const rgb=new Float32Array(count*3)
    for(let i=0;i<count;i++)color.toArray(rgb,i*3)
    geo.setAttribute('color',new T.BufferAttribute(rgb,3))
    this.parts.push(geo.translate(x,y,z))
  }
  box(tint:number,w:number,h:number,d:number,x:number,y:number,z:number,angle=0){
    this.add(new T.BoxGeometry(w,h,d).rotateZ(angle),tint,x,y,z)
  }
  finish(){
    const geo=mergeGeometries(this.parts)
    for(const g of this.parts)g.dispose()
    // Fit the crafted envelope, not the underlying primitive, into its hit box.
    geo.computeBoundingBox()
    const bb=geo.boundingBox!,mid=bb.getCenter(new T.Vector3()),size=bb.getSize(new T.Vector3())
    return geo.translate(-mid.x,-bb.min.y,-mid.z).scale(1/size.x,1/size.y,1/size.z)
  }
}

// Uneven fracture rings; upper strata shear downslope to the right.
function granite(m:Model){
  const rings=[
    [[-.53,0,.24],[-.29,0,.5],[.12,0,.52],[.51,0,.35],[.6,0,-.08],[.39,0,-.44],[.03,0,-.53],[-.39,0,-.4],[-.59,0,-.16]],
    [[-.55,.42,.28],[-.33,.23,.47],[.16,.31,.43],[.48,.21,.38],[.59,.37,-.08],[.43,.34,-.39],[.1,.42,-.49],[-.4,.51,-.39],[-.59,.46,-.13]],
    [[-.44,.84,.19],[-.24,.75,.34],[.11,.61,.41],[.44,.52,.28],[.49,.57,-.06],[.32,.68,-.29],[0,.78,-.44],[-.28,.96,-.27],[-.43,.91,-.13]],
  ]
  const colors=[0x747c8a,0x93949c,0x848692,0xaaa19b,0x7d828e,0x727882,0x9b9592]
  function face(a:number[],b:number[],c:number[],tint:number){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c],3));g.computeVertexNormals()
    m.add(g,tint)
  }
  for(let i=0;i<9;i++){
    const j=(i+1)%9
    for(let k=0;k<2;k++){
      const a=rings[k],b=rings[k+1]
      face(a[i],a[j],b[i],colors[(i+2*k)%7]);face(b[i],a[j],b[j],colors[(i+4+k)%7])
    }
    face(rings[2][i],rings[2][j],[-.06,.82,-.04],i%3===0?0xc2b7ad:0xaba39d)
    face(rings[0][j],rings[0][i],[0,0,0],0x554f53)
  }
}

function rubber(m:Model){
  const profile=[[.29,.018],[.35,0],[.47,.004],[.518,.033],[.535,.079],[.535,.29],[.51,.339],[.46,.366],[.34,.37],[.317,.359],[.31,.346],[.297,.349],[.285,.323],[.281,.049],[.29,.018]]
  for(let row=0;row<2;row++){
    const y=row*.37,x=row*.024
    m.add(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),36),0x474546,x,y)
    for(let j=0;j<20;j++)for(const side of [-1,1]){
      const a=Math.PI*(j+(side>0?.47:0)+row*.23)/10
      const lug=new T.BoxGeometry(.091,.165,.065),p=lug.attributes.position
      for(let i=0;i<p.count;i++){
        const v=p.getY(i)
        p.setX(i,p.getX(i)+side*v*.7)
        if(side*v>0)p.setZ(i,p.getZ(i)-.017)
      }
      lug.computeVertexNormals()
      m.add(lug.translate(0,.185+side*.086,.551).rotateY(a),j%4?0x565354:0x5d5857,x,y)
    }
  }
}

function rustic(m:Model,kind:Prop){
  const random=seeded(835)
  if(kind==='bale'){
    m.add(new RoundedBoxGeometry(1.34,.82,.9,1,.11),0xde9d39,0,.41)
    for(const x of [-.39,.39])m.add(new RoundedBoxGeometry(.043,.85,.92,1,.018),0x54442d,x,.425)
    for(let i=0;i<114;i++)m.box(i%2?0xffcd62:0xb87827,.038+random()*.13,.012,.014,(random()-.5)*1.12,.08+random()*.66,(i%3?.451:-.451),random()-.5)
  }else if(kind==='log'){
    const round=(r:number,w:number)=>new T.CylinderGeometry(r,r,w,16).rotateZ(Math.PI/2)
    m.add(round(.25,1.98),0x613624,0,.25)
    for(let j=0;j<18;j++){
      const a=j*Math.PI/9
      m.add(new T.BoxGeometry(1.9-random()*.3,.027,.059).rotateX(a),j%2?0x935039:0x492d26,.09*random(),.25+.245*Math.cos(a),.245*Math.sin(a))
    }
    for(let j=0;j<5;j++)m.add(round(.224-j*.042,1.99+j*.002),j%2?0xc28b46:0xf2c579,0,.25)
    m.add(new T.CylinderGeometry(.053,.081,.19,9).rotateZ(.27),0x6e422d,-.48,.45)
  }else if(kind==='barrel'){
    const hoop=(r:number,h:number)=>new T.CylinderGeometry(r,r,h,24)
    m.add(hoop(.34,.95),0xb5432f,0,.475)
    for(const y of [.023,.29,.69,.941])m.add(hoop(.36,.046),0x4c535e,0,y)
    m.add(hoop(.345,.172),0xffcf6e,0,.49)
    m.add(hoop(.332,.018),0xc14a33,0,.96);m.add(hoop(.046,.025),0x594a44,.19,.97,.12)
  }else{
    for(const s of [-1,1]){
      m.box(0x946035,.115,.9,.13,s*.86,.45,0)
      m.box(0x754533,.23,.088,.32,s*.86,.044,0)
    }
    for(const y of [.34,.76]){
      m.box(0xffecc8,2.12,.17,.082,0,y,.102)
      for(let j=-4;j<=4;j++)m.box(0xc63926,.122,.18,.086,j*.23,y,.102,-.36)
      for(const x of [-.86,.86])m.add(new T.CylinderGeometry(.02,.02,.02,8).rotateX(Math.PI/2),0x53463e,x,y,.15)
    }
  }
}

function finish(kind:Prop){
  const m=cel(0xffffff,{vertexColors:true,roughness:.83}),shade=m.onBeforeCompile
  applyAnime(m).rim.value=.018
  m.customProgramCacheKey=()=>`trail-${kind}`
  m.onBeforeCompile=(s,r)=>{
    shade.call(m,s,r)
    s.uniforms.uAir=air
    s.vertexShader='varying vec3 vLocal;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLocal=position;')
    s.fragmentShader=field+'varying vec3 vLocal; uniform vec3 uAir;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec2 uv=vLocal.xy+vec2(.34,.61)*vLocal.z;
      float grit=drift(uv*16.);
      float cloud=drift(uv*5.7+grit*.43);
      diffuseColor.rgb*=.76+.4*cloud+.12*smoothstep(.57,.61,grit);
      ${kind==='rock'?`
        float vein=abs(vLocal.y+.45*vLocal.x-.527+.076*(cloud-.5)+.028*(grit-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.58,.47),1.-smoothstep(.004,.012,vein));
        float moss=smoothstep(.60,.66,cloud+.21*(grit-.5))*(1.-smoothstep(.13,.25,min(1.-vLocal.y,vLocal.y)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.45,.055)*(.51+grit),moss);`:''}
      ${kind==='tires'?`
        float gritLine=.07+.46*(cloud-.5)+.17*(grit-.5);
        float muck=1.-smoothstep(gritLine,gritLine+.025,vLocal.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.136,.054)*(.6+grit),muck);
        diffuseColor.rgb*=mix(.48,1.,smoothstep(.24,.32,length(vLocal.xz)));`:''}
      diffuseColor.rgb*=1.-.27*uAir.x;
      roughnessFactor-=.36*uAir.x;
    `)
  }
  return m
}

export function propsOnTrack(c:Course,root:T.Group){
  const props=c.boxes.filter(b=>b.kind==='prop'&&b.prop)
  for(const kind of new Set(props.map(b=>b.prop!))){
    const items=props.filter(b=>b.prop===kind), model=new Model()
    if(kind==='rock')granite(model)
    else if(kind==='tires')rubber(model)
    else rustic(model,kind)
    const mesh=new T.InstancedMesh(model.finish(),finish(kind),items.length)
    mesh.name='Rataeste / '+kind
    items.forEach((b,i)=>mesh.setMatrixAt(i,new T.Matrix4().makeScale(b.w,b.h,b.d).setPosition(b.x,b.y-b.h*.5,b.z)))
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
}
