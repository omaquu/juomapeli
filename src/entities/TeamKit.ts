import * as T from 'three'
import type { Look, Pose } from '../core/Types'
import { skin } from './FaceGenerator'
import { Trim } from '../customization/Trim'
import { pleatedSkirt } from '../customization/SummerDress'
import { patternFor } from './kit/Pattern'
import { sew, type Part } from './kit/Tailoring'
import { material } from './kit/Fabric'
import { pulseTrim } from './kit/PulseTrim'
import { netDepth } from './kit/NetShirt'
import { tightness } from './kit/BandFit'
import { registerKit, advanceKit } from './kit/Motion'
import { fitDrape, settleDrape } from './kit/Drape'
import { tops, bottoms, selection, skirtCuts } from './kit/Designs'

// A continuous skin under independent panels. Only an absent panel gets a sports substitute.
export function tailor(m: T.SkinnedMesh, look: Look) {
  const female = look.body === 'female',
    pattern = patternFor(m, female, look)
  const upper = selection(look.outfit, tops),
    lower = selection(look.bottom ?? upper, bottoms),
    pieces: T.SkinnedMesh[] = []
  function attach(piece: T.SkinnedMesh, part: Part | 'skirt' | 'reserve', name: string) {
    piece.userData.kitPart = part
    piece.name = name
    piece.frustumCulled = false
    piece.castShadow = piece.receiveShadow = true
    piece.normalizeSkinWeights()
    if (piece !== m) {
      m.add(piece)
      piece.bind(m.skeleton, m.bindMatrix)
      if (piece.morphTargetInfluences) pieces.push(piece)
    }
  }
  m.geometry = sew(pattern, 'skin', 0)
  m.material = material(look, 'skin', skin)
  m.updateMorphTargets()
  attach(m, 'skin', m.name)
  function wear(part: Part, cut: number, name: string) {
    const skirtBelt = part === 'upper' && skirtCuts.has(lower) && !!((look.kitMask ?? 3) & 2)
    const tucked = skirtBelt && (!female || [7,8,10].includes(cut))
    const fit=tightness(part==='upper'?look.upperTightness:part==='lower'?look.lowerTightness:look.sockTightness)
    const piece = new T.SkinnedMesh(sew(pattern, part, cut, tucked, skirtBelt,fit), material(look, part, skin))
    attach(piece, part, name)
    if(part==='socks'?cut===10:cut===12)pulseTrim(piece,pattern,look)
    if(part==='upper' && cut===4) netDepth(piece)
  }
  const mask=look.kitMask??3
  for(const key of ['upper','lower'] as const){
    if(mask & (key==='upper'?1:2))continue
    const fallback={...look,outfit:9,bottom:9,color:'#463b52',bottomColor:'#463b52',accent:'#eadac8',accentBottom:'#eadac8',pattern:1,patternBottom:1}
    const layer=new T.SkinnedMesh(sew(pattern,key,9), material(fallback,key,skin))
    attach(layer,'reserve',key==='upper'?'Perustoppi':'Uimahousut')
    layer.userData.reserveFor=key
  }
  wear('socks', look.hosiery??0, 'Kisasukat')
  wear('upper', upper, tops[upper])
  wear('lower', lower, bottoms[lower])
  if (skirtCuts.has(lower)) {
    const skirt = pleatedSkirt(m, pattern, look, lower)
    attach(skirt, 'skirt', lower === 3 ? 'Laskoshame' : bottoms[lower] + ' · helma')
    fitDrape(m, skirt, female)
  }
  registerKit(m, female, pieces, look)
}
export function tickKit(model: T.Group, p: Pose, dt: number): void {
  advanceKit(model, p, dt)
  settleDrape(model, p)
}
export function trainer(foot: T.Group, l: Look) {
  const f = l.body === 'female',
    a = new Trim(foot),
    white = '#fffcec',
    blue = '#162142'
  foot.rotation.order = 'XYZ'
  const off = f ? -0.126 : -0.093
  const shell = (c: string, rows: [number, number, number, number][]) =>
    a.shell(
      c,
      rows.map(([y, x, z, d]) => [y + off * 1000, x, z, 0, d]),
      0,
      24,
    )
  shell(blue, [
    [0, 0, 0, 55],
    [1, 51, 131, 55],
    [9, 56, 136, 55],
  ])
  shell(white, [
    [9, 56, 136, 55],
    [25, 57, 138, 55],
    [30, 55, 135, 55],
  ])
  shell(l.color, [
    [29, 55, 135, 55],
    [44, 56, 134, 55],
    [60, 53, 124, 48],
    [80, 48, 93, 26],
    [103, 45, 63, 0],
    [114, 43, 54, -7],
    [116, 0, 0, -7],
  ])
  shell(blue, [
    [94, 47, 67, 6],
    [110, 48, 60, -4],
    [119, 39, 48, -4],
    [120, 0, 0, -4],
  ])
  for (let i = 0; i < 4; i++) {
    const y = off * 1000 + 76 + i * 8,
      z = 141 - i * 19
    a.seam(white, 3.8, [-34, y - 12, z], [0, y, z], [34, y - 12, z])
  }
  for (const s of [-1, 1])
    a.seam(white, 5, [s * 47, off * 1000 + 77, 5], [s * 56, off * 1000 + 49, 52], [s * 51, off * 1000 + 56, 99])
  a.done()
}