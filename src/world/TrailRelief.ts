import type { Box } from '../core/Types'
import { clamp } from '../core/MathUtils'

// Road-local coordinates: x to the right, s metres forward from the seam.
export const pits = [ [0,3], [-2.4,4.7], [1.65,7], [-.72,9.2], [2.4,11.3] ] as const
export const distanceOn = (b:Box,z:number) => b.z + b.d/2 - z
export function crossfall(b:Box,s:number) {
  const h = clamp(Math.min(s,b.d-s)/5,0,1)
  return (b.terrain==='left' ? -1 : b.terrain==='right' ? 1 : 0)*h*h*(3-2*h)
}
export function elevation(b:Box,x:number,s:number) {
  if(b.terrain!=='holes') {
    const fall=crossfall(b,s)
    return .205 * (Math.abs(fall)*b.w/2 - fall*x)
  }
  let y=0
  for(const [u,v] of pits) {
    const r=Math.hypot((x-u)/1.28,(s-v)/1.54)
    if(r>1.14)continue
    y+=-.32*Math.max(0,1-r*r)**2 + .052*Math.max(0,1-((r-.91)/.23)**2)**2
  }
  return y
}
// Identical indexed faces in Three and Rapier. Do not retain a flat floor
// beneath this patch: it would fill in the depressions for the character motor.
export function trailMesh(b:Box) {
  const holes=b.terrain==='holes', nx=holes?48:12, nz=b.d*(holes?5:3)
  const vertices=new Float32Array((nx+1)*(nz+1)*3),indices=new Uint32Array(6*nx*nz)
  let k=0
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const n=j*(nx+1)+i,x=(i/nx-.5)*b.w,s=j*b.d/nz
    vertices.set([b.x+x,elevation(b,x,s),b.z+b.d/2-s],n*3)
    if(i<nx&&j<nz){
      indices.set([n,n+1,n+nx+1,n+1,n+nx+2,n+nx+1],k);k+=6
    }
  }
  return {vertices,indices}
}
