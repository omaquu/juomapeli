import type * as T from 'three'
import type { Look } from '../../core/Types'
import { footwear } from './Footwear'
import { hosiery } from './Hosiery'
import { jewellery } from './Jewellery'

export const footwearNames = [
  'Kisakengät',
  'Pikajuoksukengät',
  'Varsitennarit',
  'Solkinilkkurit',
  'Remmikengät',
  'Polkujuoksukengät',
  'Pulssi · solkisaappaat',
]
export const hosieryNames = [
  'Kisasukat',
  'Sukkahousut',
  'Verkkosukkahousut',
  'Raidalliset polvisukat',
  'Sukat ja sukkanauhat',
  'Verkkosukat ja sukkanauhat',
  'Saumasukkahousut',
  'Raitasukat',
  'Polvisukat',
  'Ei sukkia',
  'Pulssi · saappaanvarret',
]
export const neckwearNames = ['Ei korua', 'Samettipanta', 'Niittipanta', 'Hopearisti', 'Yön rubiini', 'Lepakkokoru']

// Called once per cloned athlete, after sewing the separate garments and before ink/exposure.
export function extras(model: T.Group, head: T.Group, _spine: T.Group, _waist: T.Group, look: Look): void {
  const shoe = look.footwear ?? 0,
    hose = look.hosiery ?? 0,
    neck = look.neckwear ?? 0
  if (footwearNames[shoe] && (shoe || look.shoeColor)) footwear(model, look, shoe)
  const skin = model.getObjectByProperty('isSkinnedMesh', true) as T.SkinnedMesh | undefined
  if (!skin) return
  if (hosieryNames[hose] && (hose || look.legColor)) hosiery(skin, look, hose)
  if (neck && neckwearNames[neck]) jewellery(skin, head, look, neck)
}