import * as T from 'three'
import type { Look } from '../../../core/Types'
import type { ClothData } from './SimpleCloth'
import { skirtCuts } from '../Designs'
import { tightness } from '../BandFit'
const { smoothstep: ramp } = T.MathUtils
const { max, min, abs } = Math

// Mask at the free edge, residual travel (mm), air response, velocity
// retention, stretch stiffness. The bikini and the skirt's sewn-in shorts
// stay close; a bell sleeve or wide leg has room to carry momentum.
type Hand = [number, number, number, number, number]
const jersey: Hand = [0.76, 15, 0.81, 0.89, 0.109]
const shell: Hand = [0.87, 22, 1.24, 0.91, 0.126]
const terry: Hand = [0.83, 20, 0.79, 0.85, 0.094]
const mesh: Hand = [0.62, 10, 0.72, 0.87, 0.116]
const lycra: Hand = [0.39, 5, 0.43, 0.81, 0.132]
const tee: Hand = [0.8, 17, 0.86, 0.9, 0.097]
const loose: Hand = [0.92, 29, 1.03, 0.917, 0.083]
const fitted: Hand = [0.64, 10, 0.64, 0.87, 0.121]
const bell: Hand = [0.91, 28, 0.96, 0.926, 0.089]
const tops = [jersey, shell, terry, jersey, mesh, tee, loose, fitted, bell, lycra, fitted, tee, bell]
const pants = [jersey, shell, terry, lycra, lycra, mesh, loose, lycra, lycra, lycra, lycra, lycra, lycra]
const skirts: Record<number, Hand> = {
  3: [0.94, 44, 1.05, 0.924, 0.108],
  7: [0.965, 54, 1.16, 0.942, 0.084],
  8: [0.935, 42, 0.81, 0.926, 0.113],
  10: [0.86, 22, 0.89, 0.911, 0.12],
  11: [0.88, 27, 0.92, 0.91, 0.105],
}
const knit: Hand = [0.22, 3, 0.35, 0.76, 0.12]

export function panel(mesh: T.SkinnedMesh, look: Look) {
  const g = mesh.geometry,
    { position, tailoring: t, uv } = g.attributes,
    count = t.count
  const kind = mesh.userData.reserveFor ?? mesh.userData.kitPart
  const top = kind === 'upper',
    skirt = kind === 'skirt',
    sock = kind === 'socks'
  const cut = mesh.userData.reserveFor ? 9 : top ? look.outfit : (look.bottom ?? look.outfit)
  const [ease, travel, air, drag, stiffness] = (sock ? knit : skirt ? skirts[cut] : (top ? tops : pants)[cut]) ?? jersey
  const fit=mesh.userData.reserveFor ? .5 : tightness(top?look.upperTightness:sock?look.sockTightness:look.lowerTightness)
  const tension=fit-.5
  const twins: Uint32Array | undefined = g.userData.twin
  const body: Float32Array | undefined = g.userData.shell
  const mask = new T.BufferAttribute(new Float32Array(count * 3), 3)
  const data: ClothData = {
    points: new Float32Array(count * 4),
    shell: new Float32Array(count * 4),
    zones: new Uint8Array(count * 3),
    triangles: new Uint32Array(g.index!.array),
    fabric: new Float32Array([travel * .001 * (1-.4*tension), air*(1-.26*tension), drag, stiffness*(1+.15*tension)]),
  }
  const v = new T.Vector3(),
    n = new T.Vector3(),
    scale = look.body === 'female' ? 0.0113 : 1.84
  const toMetres = mesh.bindMatrix.clone().premultiply(new T.Matrix4().makeScale(scale, scale, scale))
  const inverse = new T.Matrix3().setFromMatrix4(toMetres).invert()
  let sleeve = 0
  if (top) for (let i = 0; i < count; i++) sleeve = max(sleeve, t.getW(i))
  const cols = g.userData.cols as number,
    rows = g.userData.rows as number
  for (let i = 0; i < count; i++) {
    // One solver point per return and per UV seam, including the pin mask.
    const j = skirt ? min(Math.floor(i / (cols + 1)), rows) * (cols + 1) + ((i % (cols + 1)) % cols) : (twins?.[i] ?? i)
    const x = t.getX(j),
      y = t.getY(j),
      a = t.getW(j),
      e = uv.getX(j),
      side = x < 0 ? 1 : 0
    let free: number,
      from = 1,
      to = 1,
      mix = 0
    if (skirt) {
      const course = (Math.floor(j / (cols + 1)) - 1) / (rows - 1)
      free = ramp(course, cut === 10 ? 0.23 : 0.15, cut === 11 ? 0.92 : 0.96)
      // Bridge the left/right acceleration field at the centre pleats.
      from = 5
      to = 4
      mix = ramp(x, -0.098, 0.098)
      n.set(
        Math.sin(((j % (cols + 1)) / cols) * Math.PI * 2 - Math.PI),
        0,
        Math.cos(((j % (cols + 1)) / cols) * Math.PI * 2 - Math.PI),
      )
    } else {
      n.fromArray(body!, 4 * j)
      if (sock) {
        free = 1 - ramp(e, 0, 0.065)
        from = to = 8 + side
      } else if (top) {
        // Release even a 45 mm cap sleeve by its own length. The fixed
        // 130 mm threshold left short cuffs nearly motionless on the FBX.
        const arm = ramp(a, 0.02, max(0.043, sleeve * 0.84))
        const cuff = arm * (0.58 + 0.42 * (1 - ramp(e, 0.015, 0.15)))
        const edge = 1 - ramp(e, 0.014, 0.165)
        const torso = (1 - ramp(y, cut === 9 || cut === 11 ? 1.26 : 1.13, 1.39)) * (0.55 + 0.45 * edge)
        const tuck = g.userData.tucked && cut !== 9 && cut !== 11
        const hem = tuck ? torso * ramp(y, 1.104, 1.175) : g.userData.skirtBelt ? torso*ramp(y,1.094,1.125) : torso
        free = max(cuff, hem * (1 - ramp(a, 0.008, 0.068)))
        if(cut===12) free=a>.06?cuff*ramp(a,.105,.2)*(1-ramp(a,.39,.45)):.075*hem
        if (cut === 8 && a > 0.03) free = cuff * ramp(a, 0.128, 0.32)
        // The fitted front already moves with the two support joints. At
        // high extension pin the return to them instead of adding a second
        // sideways impulse over the contact fold. Keep the cuff and hem free.
        if (cut === 10 && look.body === 'female' && !a) {
          const load = max(look.chestLeft ?? 0, look.chestRight ?? 0, look.chest ?? 0)
          free *= 1 - ramp(load, 0.5, 1.65) * ramp(y, 1.125, 1.175) * ramp(t.getZ(j), -0.02, 0.04)
        }
        if (a > 0.029) {
          from = 2 + side
          to = 6 + side
          mix = ramp(a, 0.16, 0.51)
        } else {
          from = 1
          to = 0
          mix = ramp(y, 1.035, 1.29)
        }
      } else {
        // Pin only the elastic waistband. The gathers underneath it and
        // the leg openings respond separately, even on the shortest cut.
        const leg = 1 - ramp(y, cut === 9 ? 0.916 : 0.85, cut === 9 ? 1.0 : 1.015)
        const cuff = 1 - ramp(e, 0.019, 0.182)
        const knee = 1 - 0.29 * ramp(y, 0.27, 0.54) * (1 - ramp(y, 0.54, 0.67))
        const gathers = 0.48 * ramp(y, 0.862, 0.983) * ramp(e, 0.012, 0.055)
        free = max(gathers, leg * (0.63 + 0.37 * cuff) * knee) * (0.41 + 0.59 * ramp(abs(x), 0.008, 0.054))
        if (skirtCuts.has(cut)) free *= 0.8
        if(cut===12)free*=y<.85?.12:.62
        if(cut===9 && look.body==='female')free*=.55+.45*ramp(abs(x),.052,.105)
        if (y > 0.66) {
          from = 1
          to = 4 + side
          mix = 1 - ramp(y, 0.675, 0.99)
        } else {
          from = 4 + side
          to = 8 + side
          mix = 1 - ramp(y, 0.145, 0.53)
        }
      }
    }
    free = min(.98, free*ease*(1-.32*tension))
    if (free < 0.02) free = 0
    data.zones.set([from * 3, to * 3, Math.round(mix * 255)], i * 3)
    v.fromBufferAttribute(position, j).applyMatrix4(toMetres)
    data.points.set([v.x, v.y, v.z, 1 - free], 4 * i)
    mask.setXYZ(i, 1, 1 - free, 1 - free)
    const clearance = skirt ? (cut === 10 ? 0.009 : 0.029) * free : max(0, body![4 * j + 3] - 0.002)
    data.shell.set([n.x, n.y, n.z, clearance], 4 * i)
  }
  g.setAttribute('clothMask', mask)
  return { data, inverse }
}