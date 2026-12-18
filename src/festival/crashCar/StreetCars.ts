// Helsinki Wheelman 3.3 · garage/StreetCars — paikallinen romurallisovitus.
import * as T from 'three'
import {Batch} from './Surfaces'
import {sections,type StreetCar} from './Catalogue'
const sides=[-1,1], pi=Math.PI, lerp=T.MathUtils.lerp
const enamel=0xffffff, black=0x141b24, charcoal=0x303b45, metal=0xa9bbc0, pearl=0xe6e4d7
const cube=new T.BoxGeometry()
function block(batch:Batch,c:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0){
  batch.add(cube,c,x,y,z,rx,ry,rz,w,h,d)
}
// Rounded tyre, machined lip and recessed rotor. +X is the outside on both hubs
// (the left wheel is mirrored after assembly). One index buffer for all four.
function wheel(c:StreetCar,spokes:number){
  const b=new Batch(),r=c.radius,d=Math.min(.135,(c.width-c.track)*.45),
    rim=[9,17,18].includes(c.kind)?.58:c.kind===12||c.kind===16?.735:.67
  const rings=[[-d,.78],[-d,.92],[-d*.81,1],[d*.81,1],[d,.94],[d,.82],[d,rim]]
  const lathe=(profile:number[][],color:number)=>b.patch(16,profile.length-1,color,(u,v)=>{
    const [x,t]=profile[Math.round(v*(profile.length-1))],a=2*pi*u
    return [x,r*t*Math.cos(a),r*t*Math.sin(a)]
  })
  lathe(rings,0x22262c);lathe([[d,rim],[d+.007,rim-.056],[d-.015,rim-.084]],metal)
  lathe([[d-.015,rim-.084],[d-.016,0]],black);lathe([[-d,0],[-d,.78]],black)
  const aero=c.kind===12, work=c.kind===18 || c.kind===9
  for(let i=0;i<spokes;i++){
    const angle=i*2*pi/spokes
    b.patch(1,1,aero?0x637789:work?0x879497:metal,(u,v)=>{
      const a=angle+(u-.5)*(aero?1:.36)*5/spokes+(work?0:.19*v),rad=r*lerp(.102,rim-.035,v)
      return [d+.003,Math.cos(a)*rad,Math.sin(a)*rad]
    },true)
  }
  lathe([[d+.009,work?.37:.2],[d+.014,.102]],metal);lathe([[d+.014,.102],[d+.014,0]],charcoal)
  return b.geometry()
}

type Lettering=(b:Batch,text:string,x:number,y:number,z:number,size:number,color:number)=>void
export function stamp(c:StreetCar,lettering:Lettering){
  const {kind:k,radius:r,roof}=c,w=c.width/2,l=c.length/2
  const [belt,drop,rise,f,a,b,end,narrow,post,quarter,overhang,sill,spokes]=sections[k]
  const front=overhang-l,rear=front+c.wheelbase, cab=w*narrow
  const body=new Batch(),trim=new Batch(),glass=new Batch(),head=new Batch(),tail=new Batch()
  const old=k===9,open=k===15,van=k===18,truck=k===17,sport=open||k===16,
    clad=k===13||k===14||truck||van, square=old||van||truck
  const arc=r+(clad?.073:.045),lip=clad?.038:.017
  // Use exact arch angles rather than a uniform Z tessellation; the last chord
  // goes nearly straight down to the rocker. Interior surfaces return inboard.
  const stations=[-l,-l+.055,-l+.16]
  for(const z of [front,rear]){
    stations.push(z-arc-.01)
    for(let i=0;i<=12;i++)stations.push(z-arc*Math.cos(pi*i/12))
    stations.push(z+arc+.01)
  }
  stations.push(l-.16,l-.055,l)
  for(let i=1;i<7;i++)stations.push(lerp(front+arc,rear-arc,i/7))
  stations.sort((x,y)=>x-y)
  const n=stations.length-1,at=(u:number)=>stations[Math.round(n*u)]
  const dist=(z:number)=>Math.min(Math.abs(front-z),Math.abs(rear-z))
  const base=(z:number)=>dist(z)>arc+.00001?sill+
    (clad?.124:sport?.076:.098)*T.MathUtils.smoothstep(Math.abs(z),l-.32,l-.045):r+Math.sqrt(Math.max(0,arc**2-dist(z)**2))
  const waist=(z:number)=>belt+rise*(z-f)/(l-f)-drop*Math.max(0,(f-z)/(l+f))**1.72
  const span=(z:number)=>w-(square?.052:.112)*Math.max(0,1-(l-Math.abs(z))/.22)**2
    -(old?.008:.028)*Math.min(1,dist(z)**2/.37)
  const edge=(z:number)=>Math.max(waist(z),base(z)+lip+.05)
  const shoulder=(z:number)=>span(z)-(square?.022:.046)
  const crown=(z:number,u:number)=>edge(z)+(old?.012:.028)*(1-u*u)
  const low=(z:number)=>base(z)+lip
  const flank=(z:number,v:number)=>span(z)-(square?.026:.057)*(1-v)**3-(span(z)-shoulder(z))*v**9
  // Centre deck is interrupted by the exposed cockpit or load box.
  const well=truck?end+.045:open?-.30:l,stop=truck?l-.09:open?.91:l
  const deckZ=[...new Set([...stations,well,stop])].sort((x,y)=>x-y)
  for(let i=1;i<deckZ.length;i++){
    const z0=deckZ[i-1],z1=deckZ[i],cut=z0>=well&&z1<=stop
    for(const s of sides)body.patch(cut?1:3,1,enamel,(u,v)=>{
      const z=lerp(z0,z1,v),x=lerp(cut?w*.79:0,shoulder(z),u)
      return [s*x,crown(z,x/shoulder(z)),z]
    },s>0)
  }
  if(truck||open){
    const floor=truck?.83:.51,mid=(well+stop)/2
    block(trim,black,0,floor,mid,w*1.63,.045,stop-well)
    for(const s of sides){
      block(trim,charcoal,s*w*.79,(belt+floor)/2+.025,mid,.036,belt-floor+.061,stop-well)
      block(trim,black,0,(belt+floor)/2+.026,s<0?well:stop,w*1.59,belt-floor+.06,.034)
      if(open){
        trim.box(0x543a31,s*.36,.81,.57,.45,.46,.17,-.18)
        trim.box(black,s*.36,1.014,.65,.255,.235,.14,-.15)
        trim.add(new T.TorusGeometry(.181,.03,4,12,pi),metal,s*.36,.97,.783)
      }
    }
    if(truck)for(let i=-5;i<=5;i++)block(trim,charcoal,i*.113,floor+.022,mid,.026,.023,stop-well)
    else trim.add(new T.TorusGeometry(.162,.018,4,14),black,-.36,.82,.055,-.5)
  }
  const inner=c.track/2-.245
  block(trim,black,0,sill+.04,0,inner*2,.104,2*(l-.34))
  for(const s of sides){
    body.patch(n,5,enamel,(u,v)=>{
      const z=at(u);return [s*flank(z,v),lerp(low(z),edge(z),v),z]
    },s>0)
    const arch=clad?trim:body
    arch.patch(n,1,clad?charcoal:enamel,(u,v)=>{
      const z=at(u);return [s*(flank(z,0)+.009*(1-v)),base(z)+lip*v,z]
    },s>0)
    trim.patch(n,1,black,(u,v)=>{
      const z=at(u);return [s*lerp(inner,flank(z,0)+.009,v),base(z),z]
    },s>0)
    trim.patch(n,1,black,(u,v)=>[s*inner,lerp(dist(at(u))>arc?base(at(u)):sill,base(at(u)),v),at(u)],s>0)
    const z=s*l
    body.patch(8,5,enamel,(u,v)=>[(2*u-1)*flank(z,v),lerp(low(z),crown(z,2*u-1),v),z],s<0)
    const start=front+arc+.01,finish=rear-arc-.01
    block(trim,clad||old?charcoal:black,s*(w-.045),sill+.048,(start+finish)/2,.063,clad?.113:.051,finish-start)
    if(truck||k===14)block(trim,metal,s*w,sill+.01,(start+finish)/2,.13,.04,finish-start)
    if(old)block(trim,black,s*(w-.004),belt-.14,0,.027,.049,c.length-.28)
  }

  // One ruled surface for frames, quarter lights and windows. Both windscreens
  // meet the roof at the same transverse curve; let the side glass tumble in.
  const bow=square?.017:k===12?.078:.045, gutter=roof-bow-.035
  const sideX=(v:number)=>lerp(w*(square?.92:.89),cab,v)+.025*Math.sin(pi*v)
  const sideY=(z:number,v:number)=>lerp(belt+rise*(z-f)/(l-f)+.004,gutter,v)
  const pillar=(s:number,v:number)=>s<0?lerp(f,a,v):lerp(end,b,v)
  const sky=(_:number,v:number)=>v>.78?0x456983:v>.42?0x233d55:0x172b3b
  for(const s of sides){
    if(open&&s>0)continue
    const wind=(u:number,v:number)=>{
      const x=2*u-1,z=pillar(s,v),curve=1-x*x
      return [sideX(v)*x,sideY(z,v)+curve*lerp(.025,.035,v),z+s*curve*(square?.04:.105)*(1-v)]
    }
    if(van&&s>0){
      body.patch(8,3,enamel,wind)
      block(trim,black,0,.79,l+.009,.016,1.08,.017)
      trim.patch(1,4,black,(u,v)=>{const p=wind(.495+.01*u,v);p[2]+=.004;return p})
      for(const h of [.72,1.59])for(const x of [-1,1])block(trim,charcoal,.87*x,h,h<1?l:end-.035,.095,.086,.055)
    }else{
      glass.patch(10,6,(_,v)=>v===0?0x101f2a:v<.4?0x1b374a:v<.8?0x305774:0x527991,wind,s<0)
      // Pillar and upper/lower gasket bands lie on the curved pane, not a box.
      for(const sign of sides){
        trim.patch(8,1,black,(u,v)=>{const p=wind(u,(sign>0?.924:0)+v*.076);p[2]+=s*.006;return p},s<0)
        body.patch(1,4,enamel,(u,v)=>{const p=wind((sign>0?.95:0)+u*.05,v);p[2]+=s*.011;return p},s<0)
      }
      if(s>0)tail.patch(4,1,0xfb2733,(u,v)=>{const p=wind(.38+u*.24,.91+.041*v);p[2]+=.014;return p})
    }
    if(open){
      body.box(enamel,0,roof-.028,a,cab*2+.05,.056,.075)
      continue
    }
    const side=(z:number,v:number,off=0)=>[s*(sideX(v)+off),sideY(z,v),z]
    const from=(v:number)=>pillar(-1,v),to=(v:number)=>pillar(1,v)
    const band=(batch:Batch,col:number,z0:(v:number)=>number,z1:(v:number)=>number,offset=0,v0=0,v1=1)=>{
      batch.patch(2,4,col,(u,y)=>{const v=lerp(v0,v1,y);return side(lerp(z0(v),z1(v),u),v,offset)},s>0)
    }
    const last=(v:number)=>van?post:to(v)
    glass.patch(6,5,sky,(u,v)=>side(lerp(from(v),last(v),u),v),s>0)
    const rearPillar=old?.081:truck?.135:k===8?.29:k===16?.30:.168
    band(body,enamel,from,v=>from(v)+.065,.009)
    band(body,enamel,v=>to(v)-rearPillar,to,.009)
    band(trim,black,from,last,.004,.9,1)
    band(trim,old||k===11||k===10?metal:black,from,last,.006,0,.075)
    if(van){
      band(body,enamel,()=>post,to)
      band(trim,black,()=>post+.042,()=>post+.06,.009)
      band(trim,charcoal,()=>.15,()=>2.05,.011,.13,.166)
      band(trim,black,()=>1.32,()=>1.32+.015,.008,0,.97)
      block(trim,charcoal,s*(w-.018),belt-.122,1.68,.041,.045,1.19)
    }else{
      band(trim,black,v=>post+.061*v-.057,v=>post+.061*v+.057,.009)
      if(quarter)band(trim,black,v=>Math.min(to(v)-.067,quarter-.13*v)-.032,
        v=>Math.min(to(v)-.067,quarter-.13*v)+.032,.006)
    }
    const doorStarts=[Math.max(f,front+arc+.013),post, ...(quarter?[Math.min(quarter,rear-.025)]:van?[1.32]:truck?[end]:[])]
    for(const z of doorStarts){
      trim.patch(1,5,black,(u,v)=>[s*(flank(z,v)+.004),lerp(low(z),edge(z),v),z+.012*u],s>0)
    }
    for(const z of doorStarts.slice(1))block(trim,old?black:metal,s*(span(z-.14)-.004),waist(z)-.087,z-.14,.036,.03,.165)
  }
  if(!open){
    const top=(u:number,v:number)=>{
      const x=2*u-1;return [x*cab,gutter+.035*(1-x*x)+bow*4*v*(1-v),lerp(a,b,v)]
    }
    body.patch(8,8,enamel,top,true)
    for(const s of sides){
      body.patch(8,1,enamel,(u,v)=>[s*(cab+.009*(1-v)),gutter+bow*4*u*(1-u)*v,lerp(a,b,u)],s>0)
      if([9,10,13,14].includes(k))for(let i=0;i<6;i++){
        const rail=(u:number)=>[s*cab*.875,gutter+.071+bow*4*u*(1-u),lerp(a,b,u)]
        const p=rail(i/6),q=rail((i+1)/6)
        block(trim,metal,p[0],(p[1]+q[1])/2,(p[2]+q[2])/2,.041,.041,q[2]-p[2]+.005,-Math.atan2(q[1]-p[1],q[2]-p[2]))
        if(i===0||i===5)block(trim,black,p[0],p[1]-.041,lerp(p[2],q[2],.5),.05,.078,.099)
      }
    }
    if(k===12)glass.patch(8,8,0x2d475b,(u,v)=>{const p=top(.065+u*.87,v);p[1]+=.006;return p},true)
    if(k===11){
      trim.box(black,0,roof+.014,.02,.66,.048,.207)
      trim.box(0xffbf1c,0,roof+.111,.02,.594,.157,.157)
      lettering(trim,'TAKSI',0,roof+.112,.101,.019,black)
      for(let j=0;j<5;j++)block(trim,black,.07*(j-2),roof+.11,-.062,.032,.066,.006)
    }
    if(k===7||k===8||k===13)body.box(enamel,0,gutter+.018,b+.064,cab*2,.049,.18)
  }
  for(const s of sides){
    if(open){
      for(const z of [f,.76])trim.patch(1,5,black,(u,v)=>[s*(flank(z,v)+.004),lerp(low(z),edge(z),v),z+.013*u],s>0)
      block(trim,metal,s*(span(.61)-.004),belt-.046,.61,.036,.03,.165)
    }
    const z=f+.205,y=waist(z)+.102
    block(trim,black,s*(w-.01),y-.032,z,.239,.045,.066)
    trim.box(black,s*(w+.084),y,z,.181,clad?.145:.11,.137,0,s*.14)
    block(glass,0x80a5b2,s*(w+.077),y,z+.069,.144,clad?.105:.071,.012,0,s*.14)
  }

  // Bumper apertures and lens masks are cut in face space. Coordinates on
  // the right half run centre to kerb; profiles are mirrored for the left.
  const nose=edge(-l),boot=edge(l),ice=0xd4f5ff,red=0xe71a24
  function face(batch:Batch,color:number,s:number,depth:number,x0:number,x1:number,y0:number,y1:number,h0:number,h1=h0){
    batch.patch(x1-x0>.35?3:1,h0>.14?3:1,color,(u,v)=>[s*w*lerp(x0,x1,u),lerp(y0,y1,u)+(v-.5)*lerp(h0,h1,u),Math.sign(depth)*l+depth],s*depth<0)
  }
  const lamps:Record<number,number[]>={
    // inside edge, outside edge, drop, upward sweep, lens height, outside height
    7:[.46,.79,.162,.076,.092,.146], 8:[.38,.796,.128,.018,.112,.128],
    9:[.435,.846,.157,0,.174,.174], 10:[.415,.795,.12,.028,.065,.096],
    11:[.45,.78,.146,.048,.101,.136], 12:[.45,.782,.116,.067,.055,.048],
    13:[.354,.78,.17,.068,.071,.104], 14:[.448,.792,.154,.027,.094,.116],
    15:[.397,.776,.127,.073,.024,.069],16:[.405,.783,.129,.062,.081,.109],
    17:[.476,.863,.173,.046,.128,.16],18:[.44,.844,.205,.117,.135,.09],
  }
  const [inside,outside,offset,slope,hi,ho]=lamps[k],y=nose-offset
  const mouth=old?.392:truck?.45:k===7?.225:inside-.04
  const stack=truck||old||van||k===7
  const intake=sport?.51:k===12?.646:van?.56:k===8?.77:.63
  const bottom=sill+(clad?.183:.153),top=sport||van?y-.061:k===12?bottom+.084:bottom+(clad?.153:.124)
  for(const s of sides){
    face(trim,black,s,-.009,0,intake,(top+bottom)/2,(top+bottom)/2,top-bottom,(top-bottom)*(sport?.68:.84))
    if(!sport&&k!==12){
      const ht=old||van||k===14||k===11||truck?.236:k===13?.196:.104
      face(trim,black,s,-.011,0,mouth,y,y+.01,ht,ht*(k===13?.48:1))
      if(old||k===14||k===10){
        for(let i=1;i<=5;i++)face(trim,metal,s,-.019,mouth*i/6-.008,mouth*i/6+.008,y,y,ht*.87)
      }else for(let i=-1;i<=1;i++)face(trim,i===0?metal:charcoal,s,-.019,0,mouth-.02,y+i*ht*.26,y+.01+i*ht*.22,.013)
    }
    if(k===7){
      trim.add(new T.CircleGeometry(.13,16),black,s*.506,y+.028,-l-.011,0,pi,0,1.12,.94)
      head.add(new T.CircleGeometry(.102,16),0xffedc4,s*.506,y+.028,-l-.018,0,pi,0,1.12,.94)
    }else{
    face(trim,black,s,-.014,inside-.033,outside+.024,y,y+slope,hi+.054,ho+.053)
    face(head,old?0xffe6bd:ice,s,-.022,inside,outside,y,y+slope,hi,ho)
    if(k===11||k===8||truck||k===14){
      const x=lerp(inside,outside,.58)
      face(trim,black,s,-.025,x,x+.024,y+slope*.58,y+slope*.58,(hi+ho)/2)
    }
    if(k===10||k===13||k===16||k===12)face(head,ice,s,-.023,outside-.056,outside,y+slope-.05,y+slope-.04,.111,.084)
    }
    if(old||k===7||truck)face(trim,0xfa9117,s,-.022,outside-.022,outside+.035,y+slope,y+slope,ho)
    if(k!==12&&k!==8&&k!==7){
      face(trim,charcoal,s,-.016,.624,.807,bottom+.068,bottom+.073,.081,.109)
      face(trim,k===16?black:metal,s,-.022,.663,.779,bottom+.083,bottom+.089,.031)
    }
    for(const dir of sides){
      const length=dir<0?overhang:l-rear
      const start=l-length+arc+.014
      const mid=sill+(old?.225:clad?.222:.166)
      trim.patch(5,1,old?black:clad?charcoal:0x313848,(u,v)=>{
        const z=dir*lerp(start,l,u),height=mid+(v-.5)*(clad||old?.091:.028)
        return [s*(flank(z,T.MathUtils.clamp((height-low(z))/(edge(z)-low(z)),0,1))+.01),height,z]
      },s*dir>0)
    }
    const high=k===9||k===10||k===14||van
    const tx=stack?.675:k===12?.02:k===16?.335:.384,outer=square?.868:.796
    const ty=boot-(stack?.213:.157),tilt=sport||k===13?.061:k===8?.028:0
    const th=stack?.298:k===12?.04:k===10?.075:.116
    face(trim,black,s,.009,Math.max(0,tx-.024),outer+.023,ty,ty+tilt,th+.049,th+.047)
    face(tail,red,s,.016,tx,outer,ty,ty+tilt,th*(k===13?.45:1),th)
    // Boot pressing, tailgate latch and wrap-around rub strip.
    if(!truck&&!van){
      const level=boot-(stack?.27:k===12?.32:.257)
      face(trim,black,s,.006,0,.329,level+.066,level+.066,.018)
      face(trim,k===11||k===14?metal:charcoal,s,.006,.326,.34,level-.046,level-.062,.23,.23)
    }
    if(high){
      // Pillar extensions turn inwards with the hatch rather than floating
      // above the bumper. The lower elbow joins the lamp on the deck.
      const upright=(u:number,v:number)=>{
        const t=v*(old?.28:.939),z=pillar(1,t),x=sideX(t)-.016-u*(van?.092:.056)
        return [s*x,sideY(z,t)+.01,z+.022+.01*u]
      }
      tail.patch(1,6,red,upright,s>0)
      tail.patch(1,1,red,(u,v)=>{
        const p=upright(u,0);return [lerp(s*w*(outer-u*.11),p[0],v),lerp(ty,p[1],v),lerp(l+.017,p[2],v)]
      },s>0)
    }
    if(stack||k===8||k===11)face(trim,pearl,s,.019,tx+.015,outer-.023,ty+.015,ty+.015,stack?.044:.023)
    if(k===12||sport||k===13)face(tail,red,s,.017,outer-.141,outer,ty+tilt-.084,ty+tilt-.043,.024,.082)
    if(open||k===16){
      const x=s*w*.632
      trim.add(new T.CylinderGeometry(.065,.065,.139,12),metal,x,sill+.159,l-.046,pi/2)
      trim.add(new T.CircleGeometry(.051,12),black,x,sill+.159,l+.026)
    }
    face(trim,0xa92622,s,.019,.607,.771,sill+.248,sill+.259,.028)
    // Wrap-around side repeaters use the same return as the wing.
    for(const dir of sides){
      const az=dir*(l-.162),h=dir>0?ty+tilt:y+slope
      const bx=span(az)-.006
      block(trim,dir>0?0xb51e26:0xf7a437,bx*s,h,az,.015,.037,.089,0,-s*dir*.22)
    }
  }
  for(const dir of sides){
    const bumper=sill+(old?.225:clad?.177:sport?.116:.14)
    block(trim,old?charcoal:black,0,bumper,dir*(l-.009),w*(square?1.876:1.689),old?.129:clad?.119:.064,.069)
    const level=dir<0?(old?bumper:(top+bottom)/2):boot-(truck?.51:stack?.27:k===12?.32:.257)
    block(trim,black,0,level,dir*(l+.024),.492,.124,.019)
    block(trim,pearl,0,level,dir*(l+.035),.471,.104,.009)
    block(trim,0x2353ae,-dir*.212,level,dir*(l+.041),.04,.105,.006)
    if(dir>0)lettering(trim,`HEL-${315+k*23}`,.018,level,l+.042,.013,black)
    else for(let j=0;j<6;j++)block(trim,charcoal,(j-2.8)*.055,level,-l-.042,.023,.049,.004)
  }
  if(k===16||k===12)body.box(enamel,0,boot+.025,l-.066,1.42,.05,.141,.09)
  if(truck){
    block(trim,black,0,boot-.136,l+.017,.31,.069,.024)
    for(const s of sides)block(trim,black,s*(w-.036),belt*.64,well,.023,.79,.015)
  }
  // Fold the complete stamping and its fitted appliqués together. Recess
  // the leading hood edge and the lower valance around the bumper ridge.
  function fold(batch:Batch){
    const g=batch.geometry(),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const z=p.getZ(i),x=Math.abs(p.getX(i)),h=p.getY(i)
      const endWeight=T.MathUtils.smoothstep(Math.abs(z),l-.26,l)
      if(!endWeight)continue
      const roll=T.MathUtils.smoothstep(h,(z<0?nose:boot)-.219,z<0?nose:boot)
      const depth=z<0?(square?.046:sport?.098:.085):(square?.029:.048)
      const recess=.071*(1-T.MathUtils.smoothstep(h,sill+.058,sill+.207))
      p.setZ(i,z-Math.sign(z)*endWeight*(roll*depth+recess+(square?.018:.06)*(x/w)**2))
    }
    g.computeVertexNormals();return g
  }
  return {body:fold(body),trim:fold(trim),glass:fold(glass),head:fold(head),tail:fold(tail),wheel:wheel(c,spokes)}
}
