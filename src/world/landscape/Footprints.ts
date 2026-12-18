import * as T from 'three'
import { clamp, seeded } from '../../core/MathUtils'
import type { Course, Pose } from '../../core/Types'

// One analytic shoe mould for the entire course. R = depth (0.2 is flush),
// GB = gradient in shoe space, A = soil disturbed by the displaced rim.
function sole() {
  const w = 64, h = 128, n = w * h, r = seeded(724)
  const data = new Uint8Array(n * 4), depth = new Float32Array(n)
  const ramp = T.MathUtils.smoothstep
  for (let i = 0; i < n; i++) {
    const x = ((i % w) + .5) / w * 2 - 1, y = (Math.floor(i / w) + .5) / h * 2 - 1
    const toe = Math.hypot((x + .057) / .657, (y - .353) / .477) - 1
    const heel = Math.hypot((x - .046) / .52, (y + .531) / .312) - 1
    const arch = Math.hypot((x - .183) / .36, (y + .132) / .385) - 1
    const d = Math.min(toe, heel, arch) + .068 * (r() - .5)
    const tread = ramp(Math.cos((y - .116 * Math.abs(x)) * 37), -.15, .55)
    const press = (1 - ramp(d, -.22, .06)) * (.68 - .27 * tread - .27 * +(arch < Math.min(toe, heel)))
    const lip = 1 - ramp(Math.abs(d - .116), .013, .21)
    depth[i] = .2 + press * (.92 + .16 * r()) - lip * (.143 + .049 * r())
    data[4*i+3] = 255 * (1 - ramp(d, .08, .34))
  }
  for (let i = 0; i < n; i++) {
    data[4*i] = Math.round(255 * depth[i])
    data[4*i+1] = 128 + clamp(255 * (depth[i+1] - depth[i-1]) || 0,-127,127)
    data[4*i+2] = 128 + clamp(255 * (depth[i+w] - depth[i-w]) || 0,-127,127)
  }
  const tex = new T.DataTexture(data, w, h)
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = tex.needsUpdate = true
  return tex
}

type Stride = { x:number; z:number; side:number }
// Three most recent stamps intersecting each half-metre cell, not a texture
// in metres at shoe resolution. Replicated centres quantise identically.
export class Footprints {
  readonly mould = sole()
  readonly grid: T.DataTexture
  readonly origin: T.Vector2
  readonly parallax = {value:1}
  private feet = new Map<string, Stride>()
  private last = 0
  private partial = false
  constructor(c:Course) {
    const x = Math.floor(Math.min(0,...c.path)) - 5
    this.origin = new T.Vector2(x,-7)
    const w = 6 * (Math.ceil(Math.max(0,...c.path)) + 5 - x), h = Math.ceil(2 * (c.finish + 17))
    this.grid = new T.DataTexture(new Uint8Array(w*h*4),w,h)
    this.grid.onUpdate = () => {this.partial = true}
    this.grid.needsUpdate = true
  }
  update(t:number) {
    if (t + .25 < this.last && t < 1) {
      this.feet.clear()
      this.grid.image.data!.fill(0)
      this.grid.clearUpdateRanges()
      this.partial = false
      this.grid.needsUpdate = true
    }
    this.last = t
  }
  step(id:string,p:Pose) {
    if (p.air || p.crawl || p.down || p.out || p.finished || p.climbing || p.remount !== undefined) {
      this.feet.delete(id)
      return
    }
    const {x,z,speed} = p
    if (!Number.isFinite(x+z+speed+p.yaw)) return
    let foot = this.feet.get(id)
    if (!foot) {
      if (this.feet.size >= 64) this.feet.delete(this.feet.keys().next().value!)
      foot = {x,z,side:1}
      this.feet.set(id,foot)
    } else {
      const distance = Math.hypot(x-foot.x,z-foot.z)
      if (distance < clamp(speed/(2.18+.25*speed),.45,1.9)) return
      foot.x=x;foot.z=z
      if (distance>3) return // respawn or network correction
    }
    if (speed < .18) return
    const side = foot.side *= -1, yaw = p.yaw - side * .09
    const sx = x - side * .119 * Math.cos(p.yaw), sz = z + side * .119 * Math.sin(p.yaw)
    this.stamp(sx,-sz,yaw,side)
  }
  private stamp(x:number,d:number,yaw:number,side:number) {
    const {width,height} = this.grid.image, data = this.grid.image.data!
    const a = Math.round((x-this.origin.x)*256), b = Math.round((d-this.origin.y)*256)
    const angle = Math.round(yaw*128/Math.PI) & 255
    for(let j=(b-59)>>7;j<=((b+59)>>7);j++){
      if(j<0 || j>=height)continue
      const lo=Math.max(0,(a-59)>>7),hi=Math.min(width/3-1,(a+59)>>7)
      if(lo>hi)continue
      for(let i=lo;i<=hi;i++){
        const k=4*(j*width+i*3)
        data.copyWithin(k+4,k,k+8)
        data[k]=a-128*i+64;data[k+1]=b-128*j+64
        data[k+2]=angle;data[k+3]=side<0?127:255
      }
      if(this.partial)this.grid.addUpdateRange(4*(j*width+lo*3),12*(hi-lo+1))
    }
    if(this.grid.updateRanges.length>256){this.grid.clearUpdateRanges();this.partial=false}
    this.grid.needsUpdate=true
  }
}
