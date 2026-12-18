import * as T from 'three'
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js'
import { applyAnime, cel } from '../../core/AnimeShader'
import { clamp } from '../../core/MathUtils'
import { center as routeX } from '../CheckpointSystem'
import type { Course } from '../../core/Types'

import { air, field } from './Surface'

const perlin = new ImprovedNoise()
const noise = (x: number, z: number) => perlin.noise(x, z, 41.63)
const ramp = T.MathUtils.smoothstep
function relief(x: number, z: number) {
  x += noise(x * 0.037, z * 0.037) * 3
  return (
    noise(x * 0.035, z * 0.035) +
    0.49 * noise(x * 0.082, z * 0.082) +
    0.21 * noise(x * 0.19, z * 0.19) +
    0.077 * noise(x * 0.41, z * 0.41)
  )
}
export class Ground {
  private pits = new Map<number, number>()
  constructor(readonly race?: Course,readonly range?:[number,number]) {
    for (const b of race?.boxes??[]) if(b.kind==='mud'||b.terrain==='holes'){
      for(let d=Math.floor(-b.z-b.d/2)-1;d<=-b.z+b.d/2+1;d++)this.pits.set(d,b.x)
    }
  }
  get view(){return this.race?.field?.view??'forest'}
  get season(){return this.race?.field?.season??'summer'}
  center(z: number) {
    return this.race ? routeX(this.race, -z) : 0
  }
  growth(x: number, z: number) {
    return clamp(.5 + .72 * noise(x*.26,z*.26) + .32 * noise(x*.52,z*.52),0,1)
  }
  // Signed setback from the playable corridor and the cabin's foundation.
  setback(x: number, z: number) {
    if (this.race) return Math.max(Math.abs(x - this.center(z)) - 4.6, -z - this.race.finish-9, z - 6)
    return Math.max(Math.abs(x) - 5.35, Math.abs(z + 0.9) - 6.3)
  }
  bed(x: number, z: number) {
    const h = relief(x, z),
      s = this.setback(x, z)
    if (this.race) {
      const [a,b]=(this.race.waters??[this.race.water]).find(([lo,hi])=>-z>=lo-1&&-z<=hi+1)??[-100,-99]
      const shoreX = Math.abs(x - this.center(-Math.floor((a + b) / 2)))
      const gap = ramp(Math.min(-z - a, b + z), -0.17, 0.04) * (1 - ramp(shoreX, 3.8, 4.92))
      // Rounded fBm hill profile and height bands inspired by terrain-sphere-three-js-shader (MIT).
      const ridge = Math.pow(ramp(h,-.68,.74),1.5)
      const pit=this.pits.get(Math.floor(-z))
      const cut=pit===undefined?0:.32*(1-ramp(Math.abs(x-pit),3.7,4.35))
      const close=ramp(s,.22,4.8)*(.25+.47*h)
      const hills=ramp(s,1,13)*(.58+3.5*ridge)+ramp(s,10,39)*(2+8.6*ridge)
      let bank=close+hills
      if(this.view==='lake' && x>this.center(z)){
        const bankX=x-this.center(z)
        const inlet=ramp(bankX+2.6*h,6.6,13)*(1-ramp(bankX+9*h,41,57))
        bank=T.MathUtils.lerp(bank,-2.1,inlet)
      }else if(this.view==='meadow')bank=close+hills*.31
      else if(this.view==='fell')bank=close+hills*.69+ramp(s,8,48)*(9+21*ridge)
      return -.08-cut-gap*1.35+bank+ramp(-z,this.race.finish+10,this.race.finish+26)*7
    }
    const shore = z + 3.75 + Math.min(16, x * x * 0.032) + h * 2.7
    const far = -z - 67 + Math.min(42, x * x * 0.017) + h * 9
    const d = Math.max(shore, far, Math.abs(x) - 67 + 11 * h)
    const bank = clamp(0.24 * d, -2, 0.75) + ramp(d, 1, 16) * (1.8 + h * 3.1) + ramp(d, 8, 47) * (4.6 + 7 * h)
    return Math.min(bank, -0.18 + ramp(s, 0, 6) * 22)
  }
  mesh() {
    const xs: number[] = [],
      zs: number[] = []
    for (let i = -54; i <= 54; i++) xs.push(i * 0.56 + Math.sign(i) * Math.max(0, Math.abs(i) - 25) ** 2 * 0.093)
    for (let i = -130; i <= 55; i++)
      zs.push(i * 0.66 + Math.sign(i) * Math.max(0, Math.abs(i) - (i < 0 ? 120 : 26)) ** 2 * 0.09)
    if (this.race) {
      zs.length=0;for(let n=-(this.range?.[1]??this.race.finish)-(this.range?20:45);n<=-(this.range?.[0]??0)+32;n+=1.1)zs.push(n)
      for(const range of this.race.waters??[this.race.water])for (const end of range) zs.push(-end - 0.025, -end + 0.025)
      zs.sort((a, b) => a - b)
    }
    const pos: number[] = [],
      rgb: number[] = [],
      indices: number[] = [],
      N = xs.length
    const silt = new T.Color(0x754128), sand = new T.Color(0xe3b676),
      moss = new T.Color({summer:0x508946,autumn:0x967139,winter:0x91aecf,spring:0x6da052}[this.season]),
      tips = new T.Color({summer:0xc3d955,autumn:0xf1ba4a,winter:0xe9f5ff,spring:0xd9ec6e}[this.season])
    for (const z of zs)
      for (const x of xs) {
        const y = this.bed(x, z),
          s = this.setback(x, z)
        const light = this.growth(x,z) - 0.31 * ramp(s, 2, 14)
        const c = moss.clone().lerp(tips, clamp(light, 0, 1))
        c.lerp(sand, this.race ? 1 - ramp(s, -.21, .53) : 1 - ramp(y, -0.5, 0.12))
        c.lerp(silt,1-ramp(y,-.77,this.race?-.15:-.31))
        rgb.push(c.r, c.g, c.b)
        const n = pos.length / 3
        pos.push(x, y, z)
        if (n >= N && n % N) indices.push(n - N - 1, n - 1, n, n, n - N, n - N - 1)
      }
    const geo = new T.BufferGeometry()
    geo.setIndex(indices)
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
    geo.computeVertexNormals()
    const mat = cel(0xffffff, { vertexColors: true, roughness: 1 })
    applyAnime(mat).rim.value = .012
    const shade = mat.onBeforeCompile
    mat.customProgramCacheKey = () => 'kangas-moss'
    mat.onBeforeCompile = (s,r) => {
      shade.call(mat,s,r)
      s.uniforms.uAir = air
      s.vertexShader = 'varying vec3 vSoil;\n'+s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSoil=position;')
      s.fragmentShader = field + 'varying vec3 vSoil;uniform vec3 uAir;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec2 q=vSoil.xz+vSoil.y*.25;
        float cover=drift(q*2.85);
        float rock=(1.-smoothstep(.76,.92,dot(normal,viewMatrix[1].xyz)+.12*(cover-.5)))*smoothstep(.2,1.3,vSoil.y);
        float fine=(field(q*28.)-.5)*(1.-smoothstep(.012,.06,length(fwidth(q))));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.17,.15),rock);
        diffuseColor.rgb*=(.85+.24*smoothstep(.42,.54,cover)+.28*fine)*(1.-.36*uAir.x);
        roughnessFactor-=.36*uAir.x;
      `)
    }
    const mesh = new T.Mesh(geo, mat)
    // Clip the indexed strip in complete rows. Keep shared normals at all seams.
    if (this.race && this.race.finish>285) {
      const stride=(N-1)*6
      mesh.onBeforeRender=(_r,_s,camera)=>{
        const z = camera.matrixWorld.elements[14]
        let a=0, b=zs.length-1
        while(a<b && zs[a+1]<z-232)a++
        while(b>a && zs[b-1]>z+232)b--
        geo.setDrawRange(a*stride,(b-a)*stride)
      }
    }

    mesh.receiveShadow = true
    mesh.name = 'Mustikkakangas'
    return mesh
  }
}