// Saved indices 0–4 are the original race kits. Matching indices also give
// a one-click set, but the two layers can be toggled and dyed independently.
export const tops: string[] = [
  'Kisapaita',
  'Tuulitakki',
  'Suomi-takki',
  'Kukkapaita',
  'Verkkopaita',
  'T-paita',
  'Väljä T-paita',
  'Kesämekko · yläosa',
  'E-gootti · nyöritoppi',
  'Urheilubikinit · yläosa',
  'Tennismekko · yläosa',
  'Lyhyt T-paita',
  'Pulssi · remmitoppi ja irtohihat',
]
export const bottoms: string[] = [
  'Kisashortsit',
  'Tuulihousut',
  'Suomi-verkkarit',
  'Mekkoshortsit',
  'Juoksutrikoot',
  'Mikroshortsit',
  'Väljät shortsit',
  'Kesämekko · helma',
  'E-gootti · lievehame',
  'Urheilubikinit · alaosa',
  'Tennismekko · laskoshame',
  'Mikrohame ja shortsit',
  'Pulssi · solkivyö ja reisiremmit',
]
export const patterns: string[] = [
  'Mallin kuosi',
  'Yksivärinen',
  'Meriraita',
  'Vinoraita',
  'Shakki',
  'Pallot',
  'Päivänkakkarat',
  'Tartaani',
  'Salmiakki',
  'Aallot',
  'Tähdet',
  'Sydämet',
]
export const skirtCuts = new Set([3, 7, 8, 10, 11])
export const selection = (value: number, names: string[]) => (Number.isInteger(value) && names[value] ? value : 0)