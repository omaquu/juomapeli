import { props, seasons, views, type Field, type FieldPoint } from './Fields'

// K3: append only. The order here (including Fields.ts arrays) is a wire contract.
export const uses = ['track', 'hunt', 'derby', 'crate'] as const
export const weather = ['clear', 'wind', 'rain', 'storm', 'snow'] as const
export type Use = (typeof uses)[number]
export const radii = { hunt: [32, 20, 80], derby: [32, 22, 55], crate: [16, 12, 28] } as const
export function radius(f: Field) {
  return f.radius ?? (f.use && f.use !== 'track' ? radii[f.use][0] : 0)
}
export const cap = { dots: 128, checks: 64, controls: 20 }
function requireField(ok: boolean) {
  if (!ok) throw Error('Tarkista kartan tyyppi, pisteet ja rajat.')
}
function tag(set: readonly string[], v?: string) {
  if (v === undefined) return 0
  const i = set.indexOf(v)
  requireField(i >= 0)
  return i + 1
}
function dm(v: number, min: number, max: number) {
  requireField(Number.isFinite(v) && Number.isInteger(v * 10) && v >= min && v <= max)
  return v * 10
}
function count(list: unknown[] | undefined, max: number) {
  if (list === undefined) return 255
  requireField(Array.isArray(list) && list.length <= max)
  return list.length
}
// u8 enums (0 absent), radius u16 dm (0 absent), lists prefixed with u8 length
// (255 absent). All coordinates are signed i16 dm. Checks are positive u16 dm.
export function packField(f: Field, finish: number) {
  const { use = 'track', view, season, dots, controls, checks } = f
  if ([f.use, view, season, f.weather, f.radius, dots, checks, controls].every((v) => v === undefined)) return []
  const data = [tag(uses, f.use), tag(views, view), tag(seasons, season), tag(weather, f.weather)]
  const word = (n: number) => data.push(n >> 8, n & 255)
  const road = use === 'track',
    r = radius(f)
  requireField((road || checks === undefined) && (use === 'hunt' || controls === undefined))
  if (f.radius === undefined) word(0)
  else if (road) throw Error('Rata ei tarvitse sädettä.')
  else word(dm(f.radius, radii[use][1], radii[use][2]))
  data.push(count(dots, cap.dots), count(checks, cap.checks), count(controls, cap.controls))
  function point({ x, z }: FieldPoint) {
    word(dm(x, road ? -3.4 : -r, road ? 3.4 : r))
    word(dm(z, road ? -finish : -r, road ? -0.1 : r))
    if (!road && use !== 'hunt') requireField(Math.hypot(x, z) <= r * 0.6 + 1e-8)
  }
  for (const dot of dots ?? []) {
    const k = props.indexOf(dot.kind)
    requireField(k >= 0)
    data.push(k)
    point(dot)
  }
  let prev = 0
  for (const d of checks ?? []) {
    requireField(d > prev && d < finish)
    word(dm(d, 0, finish))
    prev = d
  }
  for (const control of controls ?? []) point(control)
  return data
}
export function unpackField(bytes: Uint8Array, start: number): Field {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let i = start
  const byte = () => view.getUint8(i++)
  const number = () => {
    const v = view.getInt16(i)
    i += 2
    return v / 10
  }
  const point = () => ({ x: number(), z: number() })
  const f: Field = {}
  const u = byte(),
    v = byte(),
    s = byte(),
    w = byte(),
    r = number(),
    nd = byte(),
    nc = byte(),
    nr = byte()
  if (u) f.use = uses[u - 1]
  if (v) f.view = views[v - 1]
  if (s) f.season = seasons[s - 1]
  if (w) f.weather = weather[w - 1]
  if (r) f.radius = r
  if (nd !== 255) f.dots = Array.from({ length: nd }, () => ({ kind: props[byte()], ...point() }))
  if (nc !== 255) f.checks = Array.from({ length: nc }, number)
  if (nr !== 255) f.controls = Array.from({ length: nr }, point)
  requireField(i === bytes.length)
  return f // Blueprint.decode re-encodes and verifies every value and byte.
}
