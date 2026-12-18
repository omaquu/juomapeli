// Grass blade port: Christian Ortiz, stylized-components (MIT). Store the
// rotation as a unit pair instead of a matrix; apply wind AFTER the yaw.
import * as T from 'three'
import { applyAnime, cel } from '../../core/AnimeShader'
import type { Ground } from './Ground'
import { Build, rand, pick, clock } from './Build'
import { air, runner } from './Surface'
import { center as routeX } from '../CheckpointSystem'
import type { Course } from '../../core/Types'

function grassMaterial(autumn:boolean, wetTime?:{value:number}) {
  const m = cel(0xffffff, { side: T.DoubleSide, roughness: 1 })
  applyAnime(m).rim.value = .009
  const base = m.onBeforeCompile
  m.customProgramCacheKey = () => 'heinikko-8'+autumn+!!wetTime
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r)
    Object.assign(s.uniforms, { uMinute: wetTime??clock, uAir: air, uRunner: runner })
    s.vertexShader = `
      attribute vec4 shoot,patchData;
      uniform float uMinute;
      uniform vec3 uAir;
      uniform vec4 uRunner;
      varying vec3 vBlade;
      ` + s.vertexShader.replace('#include <begin_vertex>', `
      vec2 baseXZ=shoot.xz;
      vec2 d=baseXZ-uRunner.xy;
      float away=length(d);
      float press=(1.-smoothstep(.18,.63,away))*uRunner.z;
      float dirt=patchData.w;
      float lod=1.-smoothstep(19.,34.,length(cameraPosition.xz-baseXZ));
      float bh=position.y*(1.-.84*press)*(1.-.81*dirt)*lod;
      float bend=bh*bh;
      vec2 axis=patchData.xy;
      vec2 perp=vec2(-axis.y,axis.x);
      vec2 dir=vec2(.963,-.27);
      float phase=dot(baseXZ,dir)*1.44;
      float primary=sin(phase-uMinute*2.7);
      float second=.35*sin(phase*2.6-uMinute*4.86+1.3);
      float turb=.28*sin(dot(baseXZ,vec2(.27,.963))*2.74+uMinute*1.89+2.6);
      float wave=primary+second+turb;
      vec2 wind=dir*(uAir.y*(.56+.38*wave)+.11*wave);
      vec3 transformed=shoot.xyz;
      transformed.y+=bh*shoot.w;
      transformed.xz+=axis*position.x*lod+shoot.w*bend*(perp*.32+wind);
      transformed.xz+=d/max(away,.01)*${wetTime?'.13':'.35'}*press*bh;
      vBlade=vec3(bh,patchData.z,dirt);
      `)
    // Flatten the shading normal to avoid sparkling as the strips turn edge-on.
    s.fragmentShader = 'varying vec3 vBlade;\n' + s.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 leaf=mix(vec3(.098,.38,.064),vec3(.52,.67,.085),vBlade.y);
      vec3 tip=mix(leaf,vec3(.89,.94,.18),.48*smoothstep(.64,.74,vBlade.x));
      diffuseColor.rgb=mix(vec3(.028,.114,.036),tip,smoothstep(.03,.85,vBlade.x));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.18,.057),vBlade.z*.58);
      ${wetTime?`diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.67,.89,1.35),vec3(.78,.97,.56),.48*smoothstep(.86,.95,vBlade.x));`:''}
      ${autumn?'diffuseColor.rgb=vec3(1.38,.69,.14)*diffuseColor.g;':''}
    `).replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      normal=normalize(viewMatrix[1].xyz);
    `)
  }
  return m
}

export function meadow(land: Ground, root: T.Group) {
  if(land.season==='winter')return
  const material = grassMaterial(land.season==='autumn'), flowers = new Build()
  const r = rand(902), end = land.range?.[1]??(land.race ? land.race.finish + 10 : 15)
  for (let start = land.range?.[0]??-11; start < end; start += 22) {
    const a: number[] = [], b: number[] = []
    const span = Math.min(end - start, 22)
    for (let j = 0; j < span * 26; j++) {
      const z0 = -start - r() * span
      const x0 = land.center(z0) + (r() < .5 ? 1 : -1) * (4.72 + r() ** 2 * 5.7)
      const lush = land.growth(x0, z0)
      const petal = pick(r, [0xfff7dd, 0xffcb22, 0xc0adff, 0xfff8ea, 0xff83a0])
      for (let k = 0; k < 7; k++) {
        const x = x0 + (r() - .5) * .63, z = z0 + (r() - .5) * .63
        const s = land.setback(x,z)
        if (s < -.16 || (!land.race && s < .2)) continue
        const y = land.bed(x,z) - .047
        if (y < -.53) continue
        const dirt = 1 - T.MathUtils.smoothstep(s, -.21, .53)
        const height = (.19 + r() * .28) * (.8 + .46 * lush), angle = r()*Math.PI*2
        a.push(x, y, z, height)
        b.push(Math.cos(angle),Math.sin(angle),Math.min(1,lush*.73+r()*.29),dirt)
        if (j % (land.season==='spring'?2:7) === 0 && k < 3 && dirt < .14 && land.season!=='autumn') {
          const h = height + .075, dx = (r() - .45) * .23
          flowers.line(0x54812c, [x, y, z], [x+dx,y+h,z], .017, 'stem')
          flowers.put('pebble',petal,x+dx,y+h,z,.137,.085,.134,.4,r(),.4)
        }
      }
    }
    if (!a.length) continue
    const g = strips(a,b), center = -start-span/2
    g.boundingSphere = new T.Sphere(new T.Vector3(land.center(center),2,center),21)
    const mesh = new T.Mesh(g,material)
    mesh.name = 'Heinikko'
    mesh.receiveShadow = true
    // No cast pass for subpixel blades; the ground supplies contact shade.
    const lod = new T.LOD()
    lod.position.copy(g.boundingSphere.center)
    mesh.position.copy(lod.position).negate()
    lod.addLevel(mesh,0).addLevel(new T.Group(),47)
    root.add(lod)
  }
  flowers.finish(root,false)
}

function strips(a:number[],b:number[]) {
  const g = new T.InstancedBufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-.036,0,0,.036,0,0,-.029,.43,0,.029,.43,0,-.016,.78,0,.016,.78,0,0,1,0],3))
  g.setIndex([0,1,2,2,1,3,2,3,4,4,3,5,4,5,6])
  g.computeVertexNormals()
  g.instanceCount = a.length / 4
  g.setAttribute('shoot',new T.InstancedBufferAttribute(new Float32Array(a),4))
  g.setAttribute('patchData',new T.InstancedBufferAttribute(new Float32Array(b),4))
  return g
}

// Short, rain-flattened tufts, in the same frame as the rotated Rapier face.
// Keep both painted direction strips clear and thin the trodden centre.
export function wetGrass(c:Course,root:T.Group,time:{value:number}) {
  const mat=grassMaterial(c.field?.season==='autumn',time)
  for(const hill of c.boxes) {
    if(hill.kind!=='ice')continue
    const a:number[]=[],b:number[]=[],r=rand(3917+Math.round(hill.z*64))
    const rx=hill.rx??0, cs=Math.cos(rx), sn=Math.sin(rx), z0=hill.z+sn*hill.h/2
    for(let i=0;i<hill.w*hill.d*24;i++) {
      const u=(r()-.5)*hill.w,v=(r()-.5)*hill.d
      const lush=.53+.19*Math.sin(u*2.7+v*1.1)+.17*Math.sin(v*4.2-u)+.1*r()
      for(let j=0;j<5;j++) {
        const x=u+(r()-.5)*.24, s=v+(r()-.5)*.21
        if(Math.abs(s)>hill.d/2-.022||Math.abs(x)>hill.w/2-.04)continue
        if(Math.abs(Math.abs(x)-hill.w*.4365)<.242)continue
        const z=z0+cs*s,y=hill.y+cs*hill.h/2-sn*s
        const high=.067+.064*lush+.063*r()+.064*T.MathUtils.smoothstep(Math.abs(x),2.6,3.54)
        const angle=6.283*r(),width=.29+.5*r()
        a.push(routeX(c,-z)+x,y-.008,z,high)
        b.push(width*Math.cos(angle),width*Math.sin(angle),.64*lush+.34*r(),.35*(1-lush))
      }
    }
    const g=strips(a,b),lod=new T.LOD(), mesh=new T.Mesh(g,mat)
    mesh.name='Mäkiheinä'
    mesh.receiveShadow=true
    lod.position.set(hill.x,hill.y,z0)
    mesh.position.copy(lod.position).negate()
    g.boundingSphere=new T.Sphere(lod.position.clone(),Math.hypot(hill.w,hill.d)*.5+1)
    lod.addLevel(mesh,0).addLevel(new T.Group(),41)
    root.add(lod)
  }
}
