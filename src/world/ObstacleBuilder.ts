import * as T from 'three'
import { cel, sandFinish } from '../core/ShaderLibrary'
import { ink } from '../core/Ink'
import { seeded } from '../core/MathUtils'
import type { Course, Pose } from '../core/Types'
import { Footprints } from './landscape/Footprints'
import { wetGrass } from './landscape/Meadow'
import { climbs } from './landscape/Crag'
import { water, ProceduralTerrain } from './ProceduralTerrain'
import { center } from './CheckpointSystem'
import { furrows } from './landscape/Churn'
import { propsOnTrack } from './landscape/TrailProps'
import {wetHill,timberBoards} from './TrackPaint'
import { trackNormal } from './TrackNormal'
import { trailFaces, trailSkin } from './TrailSkin'
import { distanceOn, elevation } from './TrailRelief'
import { foam } from './WaterFoam'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

function sign(text: string, w: number, bg: string) {
  const el = document.createElement('canvas')
  el.width = 1024
  el.height = Math.round((1024 * 0.62) / w)
  const c = el.getContext('2d')!
  c.fillStyle = bg
  c.fillRect(0, 0, 1024, el.height)
  c.fillStyle = '#fffbde'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `italic 900 ${el.height * 0.72}px Barlow Condensed, sans-serif`
  c.fillText(text, 512, el.height * 0.46, 935)
  const map = new T.CanvasTexture(el)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.Mesh(new T.PlaneGeometry(w, 0.62), new T.MeshBasicMaterial({ map, side: T.DoubleSide }))
}
function gravel(prints:Footprints) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!,
    r = seeded(181)
  g.fillStyle = '#d7aa76'
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 7900; i++) {
    g.fillStyle = i % 2 ? '#a16a381c' : '#fff3d648'
    g.fillRect(r() * 512, r() * 512, r() * 7 + 1, r() * 3 + 1)
  }
  for(let i=0;i<520;i++){
    const x=r()*512,y=r()*512,rad=.53+r()**3*3.1
    g.fillStyle=i%2?'#845a3577':'#ba8958aa'
    g.beginPath();g.ellipse(x,y,rad,rad*.66,r()*3,0,Math.PI*2);g.fill()
    g.fillStyle='#ffedbfa0';g.fillRect(x-rad*.8,y-rad*.45,rad,rad*.53)
  }
  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return sandFinish(cel(0xffffff, { map, normalMap: trackNormal(), normalScale: new T.Vector2(0.12, 0.12) }),prints)
}
export class ObstacleBuilder {
  root = new T.Group()
  rafts: { g: T.Group; y: number; phase: number }[] = []
  froth = foam()
  private prints:Footprints
  footstep(id:string,pose:Pose) { this.prints.step(id,pose) }
  constructor(c: Course,range?:[number,number]) {
    this.prints = new Footprints(c)
    const sand = gravel(this.prints),
      timber = timberBoards(),
      red = cel('#e33d2c'),
      blue = cel('#166394'),
      yellow = cel('#ffc434'),
      white = cel('#fff3cd'),
      slope = wetHill()
    if(c.field?.season==='winter')sand.color.set(0xd0d8e6)
    const batches = new Map<T.Material, T.BufferGeometry[]>()
    const relief = c.boxes.filter(b=>b.terrain)
    if(relief.length)batches.set(trailSkin(sand,this.prints),relief.map(trailFaces))
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, m: T.Material, rx = 0, bend?:number) => {
      if (!batches.has(m)) batches.set(m, [])
      const geometry=new T.BoxGeometry(w,h,d,1,1,bend===undefined?1:Math.ceil(d)).rotateX(rx).translate(x,y,z)
      const {uv,position:p}=geometry.attributes
      for(let i=0;i<p.count;i++){
        if(bend!==undefined)p.setX(i,p.getX(i)-x+center(c,-p.getZ(i))+bend)
        if(m===sand)uv.setXY(i,p.getX(i)*.36,(p.getY(i)-p.getZ(i))*.36)
      }
      batches.get(m)!.push(geometry)
    }
    for (const b of c.boxes) {
      const { x, y, z, w, h, d, kind: k, rx = 0 } = b
      if (k==='prop'||k==='mud'||b.terrain)continue
      if (k === 'raft') {
        const g = new T.Group()
        g.position.set(x, y, z)
        this.rafts.push({ g, y, phase: b.phase! })
        this.root.add(g)
        for (let i = 0; i < 12; i++) {
          const m = new T.Mesh(new T.BoxGeometry(w, h, d / 12 - 0.014), i === 0 || i === 11 ? yellow : timber)
          m.position.z = d * ((i + 0.5) / 12 - 0.5)
          m.receiveShadow = true
          g.add(m)
        }
        for (const s of [-1, 1]) {
          const m = new T.Mesh(new T.BoxGeometry(0.13, 0.05, d), white)
          m.position.set(s * (w / 2 - 0.14), h / 2, 0)
          g.add(m)
        }
        continue
      }
      if (k === 'crawl') {
        for (let i = 0; i <= 6; i++) box(x, y, z + d * (i / 6 - 0.5), w, h, 0.17, i % 2 ? white : red)
        for (const s of [-1, 1]) for (const q of [-1, 1]) box(x + s * 4, 0.58, z + (q * d) / 2, 0.15, 1.16, 0.19, blue)
        continue
      }
      // Even if the ends coincide there can be an entire S-bend between them.
      const bend=!k&&!rx
      if(!(k==='climb'&&b.mountain))
        box(x, y, z, bend?8.6:w, h, d, k === 'ice' ? slope : k === 'step' || k === 'climb' ? timber : sand, rx,bend?0:undefined)
      for (const s of [-1, 1])
        box(x + s * 3.94, y + (h / 2) * Math.cos(rx), z + (h / 2) * Math.sin(rx), 0.1, 0.024, d, white, rx,bend?s*3.94:undefined)
      if (k === 'step' || k === 'climb') box(x, y + h / 2, z + d / 2 - 0.06, w, 0.05, 0.14, yellow)
    }
    climbs(c,this.root)
    propsOnTrack(c,this.root)
    for (const d of c.field?.checks??[]) {
      if(range&&(d<range[0]||d>range[1]))continue
      const x=center(c,d)
      for (const side of [-1,1]){
        box(x+side*4, .76,-d,.068,1.52,.068,blue)
        box(x+side*4.29,1.34,-d,.54,.36,.04,yellow)
        box(x+side*4.29,1.34,-d,.12,.36,.05,blue)
      }
      for(let j=-9;j<=9;j++)box(x+j*.41,.004,-d,.23,.008,.102,yellow)
    }
    const lakes:T.Mesh[]=[]
    for(const [a,b] of c.waters??[c.water]){
      const lake=water(11,b-a),foamLayer=this.froth.mesh.clone();lake.position.set(c.path[Math.floor((a+b)/2)],-.29,-(a+b)/2);foamLayer.position.copy(lake.position);foamLayer.position.y+=.052;this.root.add(lake,foamLayer);lakes.push(lake)
    }
    for (const {d,label:t} of c.signs??[]){
      const x=c.path[d]-3.4,y=0
      box(x, 0.72 + y, -d, 0.09, 1.5, 0.09, blue)
      const label = sign(t, 2, '#174972')
      label.position.set(x, y + 1.6, -d)
      this.root.add(label)
    }
    for (const d of range?[]:[1, c.finish]) {
      const x = c.path[d]
      for (const s of [-1, 1]) box(x + 3.83, 1.95, -d, 0.23, 3.9, 0.26, red)
      box(x, 3.6, -d, 7.88, 0.75, 0.22, blue)
      const label = sign(d === 1 ? 'L Ä H T Ö' : 'M A A L I', 4, '#154b78')
      label.position.set(x, 3.6, -d + 0.12)
      this.root.add(label)
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 32; i++)
          box(x + (i - 15.5) * 0.24, 0.009, -d - j * 0.24, 0.24, 0.018, 0.24, (i + j) % 2 ? white : blue)
    }
    for(let n=range?.[0]??0;n<(range?.[1]??c.finish+6);n+=3){
      if((c.waters??[c.water]).some(([a,b])=>n>=a&&n<=b))continue
      const surface=c.boxes.find(b=>b.kind!=='crawl'&&b.kind!=='raft'&&b.kind!=='prop'&&Math.abs(n+b.z+b.h/2*Math.sin(b.rx??0))<=b.d*Math.cos(b.rx??0)/2+.001)
      const y=surface&&surface.kind!=='mud'?surface.y+surface.h/(2*Math.cos(surface.rx??0))+(n+surface.z)*Math.tan(surface.rx??0):0
      for (const s of [-1, 1]) {
        const x = center(c,n) + s * 4.15
        const base=surface?.terrain?elevation(surface,x-surface.x,distanceOn(surface,-n)):y
        box(x, base + 0.22, -n, 0.09, 1.25, 0.09, timber)
        box(x, base + 0.76, -n, 0.12, 0.19, 0.12, n % 2 ? red : white)
      }
    }
    for (const [mat, parts] of batches) {
      const m = new T.Mesh(mergeGeometries(parts), mat)
      m.receiveShadow = m.castShadow = true
      this.root.add(m)
      parts.forEach((p) => p.dispose())
    }
    ink(this.root)
    lakes.forEach(l=>l.layers.disable(1))
    furrows(c,this.root,sand,this.prints)
    wetGrass(c,this.root,this.froth.time)
    if(range)this.root.add(new ProceduralTerrain(c,range).root)
  }
  update(t: number) {
    this.prints.update(t)
    this.froth.time.value = t
    for (const { g, y, phase } of this.rafts) {
      const wave = Math.sin(t * 2 + phase)
      g.position.y = y + 0.1 * wave
      g.rotation.x = 0.045 * wave
    }
  }
}