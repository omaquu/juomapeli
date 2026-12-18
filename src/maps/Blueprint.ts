import { seeded } from '../core/MathUtils'
import { packField, unpackField } from './FieldCode'
import { props } from './Fields'
export const catalog = [
  { name: 'Muta', label: 'MUTA', color: '#884832', size: 7, key: 'Paina W rytmissä' },
  { name: 'Liukas mäki', label: 'LIUKAS', color: '#327448', size: 10, key: 'Ennakoi jarrutus' },
  { name: 'Portaat', label: 'PORTAAT', color: '#b34d20', size: 10, key: 'Nouse askel kerrallaan' },
  { name: 'Seinä', label: 'KIIPEÄ', color: '#bd3545', size: 9, key: 'A ja D vuorotellen, lopuksi välilyönti' },
  { name: 'Ryömintä', label: 'RYÖMI', color: '#7152a2', size: 4, key: 'Pidä C pohjassa' },
  { name: 'Vesi ja lautat', label: 'LAUTAT', color: '#077fab', size: 11, key: 'Hyppää rannalta ja lautoilta' },
  { name: 'Välisuora', label: 'SUORA', color: '#46677a', size: 8, key: 'Ota vauhtia tai tasaa askel' },
  { name: 'Kallio', label: 'KALLIO', color: '#434b72', size: 15, key: 'Kiipeä 3 m · A ja D, lopuksi välilyönti' },
  { name: 'Kallistus vasemmalle', label: 'VINO ↙', color: '#94531a', size: 16, key: 'Korjaa oikealle · F tai hiiri →' },
  { name: 'Kallistus oikealle', label: 'VINO ↘', color: '#90512f', size: 16, key: 'Korjaa vasemmalle · Q tai hiiri ←' },
  { name: 'Kuoppatie', label: 'KUOPAT', color: '#6e4637', size: 14, key: 'Väistä A/D tai hyppää välilyönnillä' },
] as const
export type Part = { id: number; kind: number; gap: number; offset: number }
export type Plan = import('./Fields').Field & { name: string; seed: number; parts: Part[] }
export const limits = { min: 1, max: 48, gap: 26, shift: 32 }
export const metre = 0.25 // one encoded step, including legacy K2/K3
export const extent = (p: Part) => p.gap + catalog[p.kind].size
export function layout(plan: Plan) {
  let d = 4, offset = 0
  const items = plan.parts.map((p) => {
    // Keep old maps at exactly their original distances. For wider bends
    // leave the last metres straight for takeoff, braking or a checkpoint.
    const dx = Math.abs(p.offset - offset) * metre
    const settle = dx > 3 ? (p.kind === 5 ? 4 : 2) : 0
    const span = Math.max(p.gap, Math.ceil(1.5 * dx) + settle)
    const start = d + span
    d = start + catalog[p.kind].size
    offset = p.offset
    return { ...p, span, settle, start, end: d }
  })
  return { items, finish: d + 10 }
}
// Shared by the editor and TrackPlan. The physical track interpolates these
// same metre samples, with constant X over the entire obstacle footprint.
export function routePath({items, finish}: ReturnType<typeof layout>) {
  const path = new Array<number>(finish + 12)
  let prev = 0, x = 0
  for (const p of items) {
    const target = p.offset * metre
    const end = p.start - p.settle
    for (let n = prev; n < end; n++) {
      const t = (n - prev) / (end - prev)
      path[n] = x + (target - x) * t * t * (3 - 2 * t)
    }
    path.fill(target, end, p.end)
    prev = p.end
    x = target
  }
  return path.fill(x, prev)
}

// The unseeded template is the published K2 reference. New races and house
// maps always supply a seed, including Rantaralli (42).
export function recipe(seed?: number, count = seed === undefined ? 16 : 20, name = 'Rantaralli'): Plan {
  const legacy = seed === undefined
  seed ??= 42
  const r = seeded(seed)
  let pool: number[] = []
  const parts = Array.from({ length: count }, (_, i) => {
    if (!pool.length) pool = legacy ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 7]
    const kind = pool.splice(i < (legacy ? 6 : 7) ? 0 : Math.floor(r() * pool.length), 1)[0]
    const gap = (legacy ? 7 : 10) + Math.floor(r() * 6)
    const offset = legacy ? Math.floor(r() * 9) - 4 : [0, -21, 0, 21, 12, -9, -23, 6, 22, -6][i % 10] + Math.floor(r() * 7) - 3
    return { id: i + 1, kind, gap, offset }
  })
  const plan: Plan = { name, seed, parts }
  if (!legacy) {
    // Keep the opening circuit intact. Alternate the low shoulder on later laps.
    for (let i = 7; i < parts.length; i += 6) {
      parts[i].kind = i % 12 === 7 ? 8 : 9
      if (parts[i+2]) parts[i+2].kind = 10
    }
    // Alternate verges, protecting the starting straight and the run to each raft.
    const approaches = layout(plan).items.filter((a, i) => i && a.kind !== 5)
    plan.dots = approaches.map(({start}, i) => ({
      kind: props[i % props.length], x: (i % 2 ? 1 : -1) * (1.7 + Math.floor(r() * 7) / 10), z: 4.5 - start,
    }))
  }
  return plan
}
function integral(v: number, lo: number, hi: number) {
  if (!Number.isInteger(v) || v < lo || v > hi) throw Error('Radan arvo rajojen ulkopuolella')
  return v
}
function validate(plan: Plan) {
  if (typeof plan.name !== 'string' || !plan.name.trim() || plan.name.length > 28 || /[\u0000-\u001f<>]/.test(plan.name))
    throw Error('Anna radalle nimi (1–28 merkkiä)')
  integral(plan.seed, 1, 999999)
  integral(plan.parts.length, limits.min, limits.max)
  const seen = new Set<number>()
  for (const p of plan.parts) {
    integral(p.id, 1, 65535)
    if (seen.has(p.id)) throw Error('Sama osa kahdesti')
    seen.add(p.id)
    integral(p.kind, 0, catalog.length - 1)
    integral(p.gap, 5, limits.gap)
    integral(p.offset, -limits.shift, limits.shift)
  }
}
// K2 + base64url: seed u24, name byte length, UTF-8 name; id u16, kind/gap u8,
// signed offset + 6 (old bytes 0..12 unchanged). FNV guards copy errors.
function checksum(bytes: Uint8Array) {
  let h = 2166136261
  for (const b of bytes) h = Math.imul(h ^ b, 16777619)
  return (h >>> 0).toString(36)
}
export function encode(plan: Plan) {
  validate(plan)
  const field = packField(plan, layout(plan).finish),
    text = new TextEncoder().encode(plan.name),
    s = plan.seed
  // Signed legacy offsets occupy -26..38. Reserve 39..103 as a second
  // catalogue page without changing any old bytes or the record length.
  const parts = plan.parts.flatMap((p) => [p.id >> 8, p.id, (p.kind % 8) * 32 + p.gap, p.offset + 6 + (p.kind >= 8 ? 65 : 0)])
  const bytes = Uint8Array.from([
    s >> 16,
    s >> 8,
    s,
    text.length,
    ...text,
    ...(field.length ? [plan.parts.length] : []),
    ...parts,
    ...field,
  ])
  return (
    (field.length ? 'K3.' : 'K2.') +
    btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '') +
    '.' +
    checksum(bytes)
  )
}
export function decode(code: string): Plan {
  if (typeof code !== 'string' || code.length > 4096 || !/^K[23]\.[\w-]+\.[a-z0-9]+$/.test(code)) throw Error('Tarkista K2- tai K3-koodi.')
  const [version, raw, sum] = code.split('.'),
    k3 = version === 'K3'
  if (!k3 && code.length > 480) throw Error('Liian pitkä K2-koodi')
  const bytes = Uint8Array.from(atob(raw.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  if (bytes.length < 9 || checksum(bytes) !== sum) throw Error('Tarkiste ei täsmää • kopioi koko koodi')
  const nameEnd = 4 + bytes[3],
    start = nameEnd + Number(k3),
    end = k3 ? start + 4 * bytes[nameEnd] : bytes.length,
    parts: Part[] = []
  if (start >= end || end > bytes.length || (end - start) % 4) throw Error('Vajaa rata')
  for (let i = start; i < end; i += 4) {
    const rawOffset = bytes[i + 3] << 24 >> 24, extra = rawOffset > 38
    parts.push({ id: bytes[i] * 256 + bytes[i + 1], kind: (bytes[i + 2] >> 5) + (extra ? 8 : 0), gap: bytes[i + 2] & 31, offset: rawOffset - 6 - (extra ? 65 : 0) })
  }
  const p = {
    name: new TextDecoder('utf-8', { fatal: true }).decode(bytes.slice(4, nameEnd)),
    seed: (bytes[0] << 16) + (bytes[1] << 8) + bytes[2],
    parts,
    ...(k3 ? unpackField(bytes, end) : {}),
  }
  if (encode(p) !== code) throw Error('Väärä koodimuoto')
  return p
}
export function legal(code: unknown): code is string {
  try {
    decode(code as string)
    return true
  } catch {
    return false
  }
}
