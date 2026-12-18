import * as T from 'three'
import {panelJoints} from './TautPanel'
import {fittedEase} from './BandFit'
import { between, bell, sleeve, type Pattern } from './Pattern'
import { edgeDistance, allowance as customFit } from './Cuts'
import { bindingInset } from './Bust'
import { cropFit, draftLength } from './CropFit'
import { jerseyFit, trouserFit } from './GarmentFit'

export type Part = 'skin' | 'upper' | 'lower' | 'socks'
const { smoothstep: ramp } = T.MathUtils
const { sin, cos, abs } = Math

function ease(p: T.Vector3, female: boolean, part: Part, cut: number, edge: number) {
  if (part === 'skin') return 0
  if (part === 'socks' && cut===10) {
    const u=ramp(p.y,.1,.195)*(1-ramp(p.y,.399,.44))
    const folds=sin(p.y*103+18*p.x+15*p.z)+.48*cos(p.y*165+22*p.z)
    return .004+u*(.018+.006*folds)+.012*bell(p.y-.406,.023)
  }
  if (part === 'socks') return 0.003 + 0.002 * bell(edge - 0.006, 0.005)
  const { x, y, z } = p,
    a = sleeve(p, female),
    upper = part === 'upper'
  const loose = cut === 1 || cut === 2
  const fit =
    cut >= 5
      ? customFit(p, female, part, cut, edge, a)
      : upper
        ? [0.012, 0.025, 0.02, 0.009, 0.014][cut]
        : [0.017, 0.024, 0.019, 0.009, 0.006][cut]
  const waist = upper ? a < 0.02 && y < 1.14 : y > 1
  const band = waist ? 0.026 : loose ? 0.022 : 0.014
  const gathers = upper ? (a > 0.04 ? a : y + 0.15 * z) : y + 0.18 * abs(x)
  const waviness = sin(95 * gathers + 2 * sin(17 * x + 12 * z)) + 0.43 * sin(144 * gathers - 34 * z)
  const area = upper ? (a > 0.04 ? 0.75 : bell(y - 1.11, 0.115)) : 0.3 + 0.7 * bell(y - 0.61, 0.215)
  const folds = waviness * area * (loose || cut === 6 ? 0.005 : cut === 4 || cut === 9 ? 0.001 : 0.0027)
  // Elastic compression just above each cuff, with a raised piping channel
  // and a heavier hanging edge on the windbreaker.
  const lip = 0.0013 * bell(edge - 0.005, 0.003) + 0.001 * bell(edge - band, 0.003)
  let allowance = fit + folds * ramp(edge, band, band + 0.022)
  if (loose) allowance -= 0.009 * (1 - ramp(edge, band, band + 0.025))
  if (upper) {
    if (a < 0.03 && y > 1.38) allowance *= 1 - 0.41 * ramp(y, 1.38, 1.465)
    if (waist && ![7,8,9,10].includes(cut)) allowance += 0.012 * (1 - ramp(edge, 0.024, 0.065))
    if (cut === 1 && z > 0.045 && a < 0.02) allowance += 0.004 * bell(x, 0.011)
  } else {
    if (y > 1) allowance *= 1 - 0.35 * ramp(y, 1, 1.08)
    // Avoid pushing the inside seams across one another.
    allowance *= 0.37 + 0.63 * ramp(abs(x), 0.008, 0.06)
  }
  return Math.max(upper ? .0045 : .003, allowance + lip)
}

// Clip a welded pattern at the exact cut line, then slice the rim into four
// courses. Interpolate and renormalise weights, including new seam vertices.
export function sew(pattern: Pattern, part: Part, cut: number, tucked = false, skirtBelt = false, tight = .5) {
  const { pins: source, faces, local, female } = pattern
  const crop = female && cut===11 && part==='upper' ? cropFit(pattern) : undefined
  const block=cut===12?9:cut
  const shirt = !crop && part==='upper' ? jerseyFit(pattern,block,tucked) : undefined
  const trousers = part==='lower' ? trouserFit(pattern,block) : undefined
  const sample = new T.Vector3()
  const pins = source.slice(),
    dist = pins.map((pin) => {
      const {pos,course,flare}=pin
      const seam = block === 9 && flare && course ? bindingInset(course,flare) : 0
      sample.copy(pos)
      if(part==='upper') sample.y=(course??pos.y)+seam-(shirt?.shift(pos)??0)
      if(trousers) sample.y-=trousers.shift(pos)
      const d = edgeDistance(sample, female, part, cut)
      if (crop) return Math.min(d,crop.distance(pin))
      return tucked && sleeve(pos, female) < 0.02 ? Math.min(d, pos.y - 1.044) : d
    })
  const cloth = part === 'lower' || part === 'upper' || part === 'socks',
    upper = part === 'upper'
  const levels = cloth ? [0, 0.005, 0.012, 0.021, 0.029] : [0]
  const edges = levels.map(() => new Map<number, number>())
  const indices: number[] = [],
    coords: number[] = [],
    normals: number[] = [],
    weights: number[] = [],
    joints: number[] = []
  const data: number[] = [],
    uv: number[] = [],
    lift: number[] = [],
    ripple: number[] = []
  const looseHem = cut === 1 || cut === 2 || cut === 6
  const twins:number[]=[], shell:number[]=[]
  const remap = new Map<number, number>(),
    v = new T.Vector3(),
    n = new T.Vector3(),
    origin = new T.Vector3().applyMatrix4(local)
  function emit(i: number, inside = false) {
    const key = inside ? -i - 1 : i,
      found = remap.get(key)
    if (found !== undefined) return found
    const id = coords.length / 3,
      pin = pins[i],
      e = dist[i],
      p = pin.pos,
      arm = sleeve(p, female)
    remap.set(key, id)
    const { x, y, z } = p
    // Preserve the seam allowance where the summer bodice turns inwards:
    // reducing this gap as well as compressing the skin clips on recoil.
    const turn = upper && female && cut===7 && !arm && tight>.5
      ? bell(abs(x)-.100,.046)*bell(y-1.195,.052)*ramp(z,.055,.095) : 0
    const offset = fittedEase(ease(p, female, part, cut, e),tight-(tight-.5)*turn,e,part,arm)
      + .004*turn*(tight-.5)
    v.copy(p).addScaledVector(pin.normal, offset)
    // The textile spans local indentations instead of tracing every feature.
    if (upper && female && arm === 0) {
      // Let the front hang from its highest point toward the waistband. A
      // jacket has less stretch and bridges more of the lower rib contour.
      const chest = bell(x, 0.042) * bell(y - 1.31, 0.068) * 0.004
      const front = (1 - ramp(abs(x), 0.048, 0.126)) * ramp(z, 0.058, 0.101)
      const hang = bell(y - 1.211, 0.072) * (looseHem ? 0.035 : cut === 9 ? 0.002 : 0.003)
      v.z += (chest + hang) * front
      // Do not feed a second thickness of cloth into a closed return.
      // The outside course stays free while the inner seam lies on its support.
      if (pin.fold) v.lerp(n.copy(p).addScaledVector(pin.normal,.00065),pin.fold)
    }
    if (upper && cut === 6 && arm < 0.01) {
      // Vertical drape channels in the oversized tee, clear of the shorts.
      const drop = bell(y - 1.098, 0.139)
      v.z += Math.sign(z - (female ? 0 : 0.04)) * drop * (0.012 + 0.006 * sin(84 * x + 5 * y))
    }
    if (part === 'lower' && cut!==11 && !(cut===12 && y<.88 && abs(x)>.082)) {
      const center = bell(x, 0.047) * bell(y - 0.937, 0.08)
      v.z += center * (0.014 * ramp(z, 0.018, 0.063) - 0.022 * ramp(-z, 0.025, 0.071))
    }
    if (tucked && arm < 0.02 && y < 1.16) {
      // Draw the extra volume of a loose shirt under the skirt belt instead
      // of letting random patches of the print cross its top course.
      const fullness = ramp(y, 1.097, 1.16)
      v.lerp(n.copy(p).addScaledVector(pin.normal, 0.006), 1 - fullness)
    }
    crop?.drape(v,p,e)
    if (arm===0 && shirt) {
      shirt.drape(v,pin,e)
      shirt.panel?.(v,pin,e)
    }
    // A separate shirt may cross the waistband at the back but must pass
    // beneath it, not intermittently surface through the belt's pleats.
    if(skirtBelt && shirt?.panel && y<1.135 && !arm){
      v.lerp(n.copy(p).addScaledVector(pin.normal,.005),1-ramp(y,1.097,1.135))
    }
    if(cut!==12 || y>.85 && abs(x)<.082 || y>.894)trousers?.drape(v,p,e)
    if(shirt?.panel && !arm && z>.045 && y>1.092 && y<1.418){
      const tension=ramp(z,.045,.112)*ramp(y,1.092,1.16)*(1-ramp(y,1.295,1.418))
      v.z+=tension*(.5-tight)*(tight>.5?.005:.028)
    }
    // A folded edge ends at the lining, never at the skin. Both faces get
    // exactly the same fit, morph and cloth displacement (including the tuck).
    const thickness = part === 'socks' ? .0007 : block === 9 ? .0009 : looseHem ? .0019 : .0012
    const binding = shirt?.panel ? panelJoints(pattern,pin,v) : crop?.bridgeWeights(pin) ?? pin
    if (inside) v.addScaledVector(pin.normal, -thickness)
    if(cloth){
      twins.push(inside ? remap.get(i)! : id)
      shell.push(pin.normal.x,pin.normal.y,pin.normal.z,v.distanceTo(p))
    }
    v.applyMatrix4(local).toArray(coords, id * 3)
    n.copy(pin.normal)
      .transformDirection(local)
      .toArray(normals, id * 3)
    joints.push(...binding.joints)
    weights.push(...binding.weights)
    // Keep dye coordinates independent of folds in the covered skin.
    if (shirt?.panel && pin.chart) data.push(pin.chart.x,pin.chart.y,pin.chart.z,arm)
    else data.push(x, y, z, arm)
    const printY = shirt?.panel && pin.chart ? pin.chart.y : (pin.course ?? y)
    uv.push(e, 1 - (1.592 - printY - (female ? 0.062 : 0)) / 0.86)
    if (part === 'socks') return id
    // Relative bind-space offsets are also used by Three's depth and normal
    // passes. Body and shirt share the same bounded impulse response.
    const support = bell(y - (female ? 1.31 : 1.352), 0.086) * ramp(z, 0.028, 0.115) * (1 - ramp(abs(x), 0.101, 0.161))
    const hip = bell(y - 0.928, 0.123) * ramp(abs(x), 0.062, 0.17)
    const anchor = 1 - ramp(y,1.42,1.47)
    // Broad elastic give across the sternum; the two FBX joints now carry
    // local inertia, so don't apply the full impulse a second time here.
    const amount = (support * (female ? 0.0045 : 0.003) + hip * 0.003) * anchor
    v.set(0, amount, amount * 0.19)
      .applyMatrix4(local)
      .sub(origin)
      .toArray(lift, id * 3)
    const free = cloth ? (cut === 1 ? 0.005 : cut === 4 ? 0.001 : 0.003) * bell(e - 0.055, 0.051) : 0
    v.copy(pin.normal).multiplyScalar(free * cos(32 * x + 27 * z + 13 * y))
    v.y += free * 0.73
    v.applyMatrix4(local)
      .sub(origin)
      .toArray(ripple, id * 3)
    return id
  }
  function cutPin(a: number, b: number, k: number) {
    const d = levels[k]
    if (dist[a] === d) return a
    if (dist[b] === d) return b
    const key = Math.min(a, b) * 1000000 + Math.max(a, b)
    let i = edges[k].get(key)
    if (i === undefined) {
      i = pins.length
      pins.push(between(pins[a], pins[b], (d - dist[a]) / (dist[b] - dist[a])))
      dist.push(d)
      edges[k].set(key, i)
    }
    return i
  }
  function panel(poly: number[], rim = false) {
    if (poly.length < 3) return
    const a = emit(poly[0])
    for (let i = 2; i < poly.length; i++) indices.push(a, emit(poly[i - 1]), emit(poly[i]))
    if (rim)
      for (let i = 0; i < poly.length; i++) {
        const u = poly[i],
          v = poly[(i + 1) % poly.length]
        if (dist[u] === 0 && dist[v] === 0)
          indices.push(emit(v), emit(u), emit(u, true), emit(v), emit(u, true), emit(v, true))
      }
  }
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i],
      b = faces[i + 1],
      c = faces[i + 2]
    if (Math.max(dist[a], dist[b], dist[c]) <= 0) continue
    if (Math.min(dist[a], dist[b], dist[c]) >= levels[levels.length - 1]) {
      indices.push(emit(a), emit(b), emit(c))
      continue
    }
    let poly = [a, b, c]
    for (let k = 0; k < levels.length && poly.length; k++) {
      const d = levels[k],
        below: number[] = [],
        above: number[] = []
      let u = poly[poly.length - 1]
      for (const v of poly) {
        if ((dist[u] - d) * (dist[v] - d) < 0) {
          const cross = cutPin(u, v, k)
          above.push(cross)
          below.push(cross)
        }
        if (dist[v] >= d) above.push(v)
        if (dist[v] <= d) below.push(v)
        u = v
      }
      if (k) panel(below, k === 1)
      poly = above
    }
    panel(poly)
  }
  const g = new T.BufferGeometry()
  if(crop)g.userData.draftLength=draftLength
  g.setIndex(indices)
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  g.setAttribute('tailoring', new T.Float32BufferAttribute(data, 4))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  if (cloth) {
    g.userData.twin = new Uint32Array(twins)
    g.userData.shell = new Float32Array(shell)
    g.userData.tucked = tucked
    g.userData.skirtBelt = skirtBelt
    g.computeVertexNormals()
    const attr = g.attributes.normal
    for (let i = 0; i < attr.count; i++) {
      const py=data[4*i+1], pz=data[4*i+2]
      const span=shirt?.panel ? ramp(pz,.04,.084)*ramp(py,1.14,1.2)*(1-ramp(py,1.332,1.406)) : 0
      v.fromBufferAttribute(attr, i)
        .lerp(n.fromArray(normals, 3 * i), 0.38*(1-span))
        .normalize()
      attr.setXYZ(i, v.x, v.y, v.z)
    }
  }
  if (lift.length) {
    g.morphTargetsRelative = true
    g.morphAttributes.position = [new T.Float32BufferAttribute(lift, 3), new T.Float32BufferAttribute(ripple, 3)]
    g.morphAttributes.position[0].name = 'impact'
    g.morphAttributes.position[1].name = 'fabric'
  }
  return g
}