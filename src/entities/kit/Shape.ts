import { MathUtils, Vector3 } from 'three'
import type { Look } from '../../core/Types'
import type { Pattern } from './Pattern'
import { fitElastic, sculptBust, sideSize } from './Bust'
import { gravityFit } from './GravityFit'
import { compressTee } from './CropFit'
import { controls, compressionGain, fitBands } from './BandFit'
import { compressLower, pressure } from './GarmentFit'

const { smoothstep: ramp } = MathUtils
export const bell = (v: number, width: number) => Math.exp(-((v / width) ** 2))
export const proportion = (value = 0) => (Number.isFinite(value) ? MathUtils.clamp(value, -1, 1) : 0)
export function measures(look?: Look) {
  return {
    ...controls(look),
    chest: proportion(look?.chest),
    chestLeft: sideSize(look?.chestLeft),
    chestRight: sideSize(look?.chestRight),
    elasticTop: look?.body==='female' && (look.outfit===9 || look.outfit===12 || !((look.kitMask??3)&1)) ? 1 : 0,
    compression: look?.body==='female' ? pressure(((look.kitMask??3)&1)?look.outfit:9) : 0,
    trousers: look && ((look.kitMask??3)&2) ? look.bottom??look.outfit : 9,
    biceps: proportion(look?.biceps),
    wrist: proportion(look?.wrist),
    seat: proportion(look?.seat),
    hips: proportion(look?.hips),
    belly: proportion(look?.belly),
    torso: proportion(look?.torso),
    thigh: proportion(look?.thigh),
    calf: proportion(look?.calf),
  }
}
type Measures = ReturnType<typeof measures>

// The female shin is nearly upright, the male shin angles out in bind pose.
// Expand about each section's own centre (metres), not about the pelvis. Keep
// extra bulk above the patella and behind the tibia; taper at the shoe socket.
function legs(p: Vector3, female: boolean, size: Measures) {
  const { x, y, z } = p,
    ax = Math.abs(x)
  const knee = female ? 0.514 : 0.526
  const upper = y > knee
  const t = upper ? ramp(y, knee, 0.85) : ramp(y, 0.16, knee)
  const cx = female ? (upper ? 0.063 + 0.031 * t : 0.052 + 0.011 * t) : upper ? 0.13 - 0.029 * t : 0.178 - 0.048 * t
  const cz = female
    ? upper
      ? -0.023 + 0.022 * t
      : -0.041 + 0.018 * t * t
    : upper
      ? 0.033 + 0.006 * t
      : -0.057 + 0.09 * t * t
  const profile = upper
    ? ramp(y, knee, knee + 0.145) * (1 - ramp(y, 0.66, 0.913))
    : ramp(y, 0.139, 0.352) * (1 - ramp(y, 0.352, knee))
  // Preserve the neutral draft. The FBX needs a longer lateral sweep than
  // its original muscle mask: overlap the hip and keep the ankle unchanged.
  let muscle: number, bulk: number
  let lateral = 0
  if (female) {
    const sweep = upper
      ? ramp(y, knee, 0.694) * (1 - ramp(y, 0.694, 0.913))
      : ramp(y, 0.18, 0.35) * (1 - ramp(y, 0.35, knee))
    const dial = upper ? size.thigh : size.calf
    muscle = profile * (upper ? 0.245 : 0.218) + sweep * dial * 0.235
    // At larger sizes add more width than depth, particularly above the knee.
    lateral = sweep * Math.max(0, dial) * (upper ? 0.18 : 0.08)
    // The three controls meet only through a modest joint allowance. Avoid
    // widening the patella as fast as the upper thigh when all are high.
    bulk = 0.082 * size.thigh + 0.065 * size.calf + 0.025 * size.hips
  } else {
    muscle = profile * (upper ? 0.045 + 0.192 * size.thigh : 0.026 + 0.187 * size.calf)
    bulk = 0.105 * size.thigh + 0.095 * size.calf + 0.053 * size.hips
  }
  bulk += 0.043 * size.seat
  const joint = ramp(y, knee - 0.19, knee) * (1 - ramp(y, knee, knee + 0.19))
  const fill = joint * ((female ? 0.123 : 0.039) + (bulk < 0 ? 0.55 : 1) * bulk)
  const scale = muscle + lateral + fill
  // Protect the inseam at maximal width; let the outside grow freely.
  const medial = scale > 0 ? ramp(ax, 0, cx * 0.85) : ramp(ax, 0, 0.03)
  p.x += Math.sign(x) * (ax - cx) * scale * medial
  const forward = ramp(z - cz, -0.025, 0.025)
  p.z += (z - cz) * (muscle * (upper ? 0.65 + 0.32 * forward : 1.12 - 0.81 * forward) + 0.63 * fill)
}

// Measure perpendicular to the actual limb. Along-axis position is invariant,
// so the cuff follows the wrist without moving the fingers or the grip point.
function arms(p: Vector3, pattern: Pattern, size: Measures, radial: Vector3) {
  const [upper, lower] = pattern.arms[p.x < 0 ? 1 : 0]
  const alongArm = upper.closestPointToPointParameter(p, false)
  const wrist = alongArm > 1
  const axis = wrist ? lower : upper
  const t = wrist ? lower.closestPointToPointParameter(p, false) : alongArm
  // The flexor mass sits just below the elbow and tapers into the tendon.
  // Retain a smaller contribution at the joint but leave the palm alone.
  const flexor = ramp(t,0,.19)*(1-ramp(t,.19,.91))
  const tendon = ramp(t,0,.17)*(1-ramp(t,.92,1.035))
  // Let both muscle bellies ease into a slightly wider elbow. Neither
  // slider alone should change the joint or lengthen the forearm.
  const shared=ramp(size.biceps,0,1)*ramp(size.wrist,0,1)
  const bridge=.05*shared*bell(wrist?t:1-t,.17)
  const amount = bridge + (wrist
    ? (.064*flexor-.04*ramp(t,.35,.86)*tendon)+size.wrist*(.19*flexor+.061*tendon)
    : size.biceps * 0.31 * ramp(t, 0.09, 0.49) * (1 - ramp(t, 0.56, 1.02)))
  if (!amount) return
  axis.at(t, radial).sub(p)
  p.addScaledVector(radial, -amount * (1 - ramp(radial.length(), 0.073, 0.111)))
}

function sculpt(p: Vector3, female: boolean, size: Measures) {
  const { x, y, z } = p,
    ax = Math.abs(x)
  if (y < 0.913) legs(p, female, size)
  // Carry hip width down the outer thigh, without separating the
  // inseams or pushing the waist and ribs out along with the pelvis.
  if (female && size.hips && y > 0.69 && y < 1.13) {
    const round = ramp(y, 0.69, 0.898) * (1 - ramp(y, 0.898, 1.13))
    const width = size.hips * (size.hips > 0 ? 0.226 : 0.095)
    p.x += x * width * round * ramp(ax, 0, 0.106)
  }
  if (y < 0.72) return
  const core = 1 - ramp(ax, 0.19, 0.262)
  const flank = core * ramp(y, 0.72, 0.86) * (1 - ramp(y, 1.36, 1.457))
  const hip = bell(y - 0.938, 0.154) * flank
  const waist = bell(y - 1.117, 0.115) * flank
  const rib = bell(y - (female ? 1.298 : 1.31), 0.144) * flank * (1 - ramp(ax, 0.129, 0.208))
  const front = ramp(z, 0.016, 0.114)
  const back = ramp(-z, 0.006, 0.067)
  // Only the GLB has a broad pectoral slider. The FBX uses two local masks below.
  const chest = female ? 0 : bell(y - 1.321, 0.122) * front * (1 - ramp(ax, 0.095, 0.166)) * flank
  const seat = bell(y - 0.946, 0.108) * back * flank
  const hipWidth = female ? 0 : 0.126 * size.hips
  const width = hipWidth * hip + 0.069 * size.belly * waist + (0.127 * rib + 0.035 * waist) * size.torso
  p.x += x * (width + 0.052 * chest * size.chest + 0.042 * seat * size.seat)
  // Add reach only on the positive half. Spread it into the waistband and
  // taper below the ribs rather than pushing the entire shirt forward.
  const fullness = Math.max(0, size.belly) * bell(y - 1.109, 0.138) * flank * (1 - ramp(y, 1.2, 1.302))
  p.z +=
    (0.033 * waist * size.belly + 0.08 * fullness + 0.008 * rib * size.torso) * front +
    0.022 * chest * size.chest -
    0.034 * seat * size.seat -
    0.01 * rib * back * size.torso +
    z * hip * size.hips * 0.048
  if (!female) {
    // Taper from the lats to the belt. Keep the armhole and collar fixed.
    p.x += x * (0.072 * rib - 0.022 * waist)
    p.z += chest * (0.009 + 0.006 * bell(ax - 0.075, 0.044)) - 0.006 * waist * front
  }
}

// Apply once, before clipping the fabric. Share topology and immutable skin
// weights between actors; never write into a cached source pin or a rig bone.
export function shape(pattern: Pattern, size: Measures): Pattern {
  const { faces, female } = pattern
  const radial = new Vector3()
  const pins = pattern.pins.map((pin) => {
    const { x, y } = pin.pos
    const ax = Math.abs(x)
    const arm = ax > 0.14 && ax < 0.78 && y > 0.94 && y < 1.53
    const body = y > 0.139 && y < 1.457 && ax < 0.262
    if (!body && !arm) return pin
    const pos = pin.pos.clone()
    if (body) sculpt(pos, female, size)
    if (female && body) sculptBust(pos, pin, pattern.bust, size.chest, size.chestLeft, size.chestRight)
    if (arm) arms(pos, pattern, size, radial)
    const chart = female && y>1 && y<1.46 && ax<.165 ? pin.pos : undefined
    return { ...pin, chart, pos, normal: new Vector3() }
  })
  gravityFit(pattern,pins,size.chest,size.chestLeft,size.chestRight)
  if (size.elasticTop) pins.forEach(fitElastic)
  if (size.compression) compressTee(pattern,pins,size.compression*compressionGain(size.upperFit))
  compressLower(pattern,pins,size.trousers,compressionGain(size.lowerFit)*.62)
  fitBands(pattern,pins,size)
  const ab = new Vector3(),
    ac = new Vector3()
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i],
      b = faces[i + 1],
      c = faces[i + 2]
    const A = pins[a],
      B = pins[b],
      C = pins[c],
      src = pattern.pins
    if (A === src[a] && B === src[b] && C === src[c]) continue
    ab.subVectors(B.pos, A.pos).cross(ac.subVectors(C.pos, A.pos))
    if (A !== src[a]) A.normal.add(ab)
    if (B !== src[b]) B.normal.add(ab)
    if (C !== src[c]) C.normal.add(ab)
  }
  // Retain some of the original smooth shading on refined mid-edge pins.
  pins.forEach((pin, i) => {
    if (pin !== pattern.pins[i]) pin.normal.normalize().lerp(pattern.pins[i].normal, 0.32 * (1-(pin.fold ?? 0))).normalize()
  })
  return { ...pattern, pins }
}