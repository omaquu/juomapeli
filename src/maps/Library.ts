import { decode, encode, layout, legal, limits, recipe, type Plan } from './Blueprint'
import { radii, radius, type Use } from './FieldCode'
export const kinds = { track: 'Esterata', hunt: 'Pullosuunnistus', derby: 'Romuralli', crate: 'Koriralli' }
export function blank(seed = 42): Plan {
  return {
    name: 'Oma rata',
    seed,
    use: 'track',
    weather: 'clear',
    season: 'summer',
    view: 'lake',
    parts: Array.from({ length: 6 }, (_, i) => ({ id: i + 1, kind: 6, gap: i ? 10 : 8, offset: 0 })),
  }
}
export function changeUse(p: Plan, use: Use) {
  delete p.dots
  delete p.checks
  delete p.controls
  delete p.radius
  p.use = use
  if (use !== 'track') {
    p.radius = radii[use][0]
    p.dots = []
  }
}
export function summary(p: Plan) {
  const use = p.use ?? 'track',
    r = radius(p)
  return use === 'track'
    ? `${layout(p).finish} m · ${p.parts.length} osaa`
    : `${kinds[use]} · ${use === 'hunt' ? 2 * r + ' m' : 'Ø ' + 2 * r + ' m'}`
}
function nextId(p: Plan) {
  const used = new Set(p.parts.map((v) => v.id))
  let id = 1
  while (used.has(id)) id++
  return id
}
// Re-anchor pins on the same piece when a turn grows, or pieces are moved.
// Wire coordinates stay absolute race distances to a tenth of a metre.
function followParts(before: Plan, after: Plan) {
  if (!after.dots?.length && !after.checks?.length) return
  const old = layout(before), next = layout(after)
  if (old.items.length === next.items.length && old.items.every((a, i) => a.id === next.items[i].id && a.start === next.items[i].start)) return
  function relocate(d: number) {
    if (d <= 4) return d
    const from = old.items.find(a => d <= a.end)
    if (!from) return d + next.finish - old.finish
    const to = next.items.find(a => a.id === from.id)
    if (!to) return d
    return to.start + (d - from.start) * (d < from.start ? to.span / from.span : 1)
  }
  const move = (d: number) => Math.round(relocate(d) * 10) / 10
  for (const dot of after.dots ?? []) dot.z = -move(-dot.z)
  if (after.checks) after.checks = after.checks.map(move).sort((a,b) => a-b)
}
const store = 'kesakisa.maps.v2'
export const house = [recipe(42), recipe(177, 26, 'Harjupolku'), recipe(784, 40, 'Sisu-maraton')].map(encode)
export class Library {
  codes: string[] = []
  shared: string[] = []
  selected = house[0]
  changed = () => {}
  post = (_code: string) => {}
  constructor() {
    try {
      const list = JSON.parse(localStorage.getItem(store) || '[]')
      if (Array.isArray(list)) this.codes = list.filter(legal).slice(0, 40)
      const saved = localStorage.getItem(store + '.selected')
      if (legal(saved)) this.selected = saved
    } catch {}
  }
  get plan() {
    return decode(this.selected)
  }
  get all() {
    return Array.from(new Set([...house, ...this.shared, ...this.codes, this.selected]))
  }
  choose(code: string) {
    decode(code)
    this.selected = code
    localStorage.setItem(store + '.selected', code)
    this.changed()
  }
  pin(p: Plan) {
    const code = encode(p)
    this.codes = [code, ...this.codes.filter((v) => v !== code)].slice(0, 40)
    localStorage.setItem(store, JSON.stringify(this.codes))
    this.choose(code)
    this.post(code)
  }
  forget(code: string) {
    this.codes = this.codes.filter((k) => k !== code)
    localStorage.setItem(store, JSON.stringify(this.codes))
    if (this.selected === code) this.choose(house[0])
    else this.changed()
  }
  receive(code: string) {
    if (!legal(code)) return
    this.shared = [code, ...this.shared.filter((k) => k !== code)].slice(0, 12)
    this.changed()
  }
}
export class Draft {
  static key = store + '.draft'
  past: string[] = []
  future: string[] = []
  index = 0
  message = ''
  plan: Plan
  constructor(code: string, restore: boolean) {
    this.plan = decode(code)
    const draft = localStorage.getItem(Draft.key)
    if (restore && draft) {
      if (legal(draft)) {
        this.plan = decode(draft)
        this.message = 'Luonnos palautettu'
      } else this.message = 'Virheellinen luonnos ohitettiin'
    }
  }
  persist() {
    localStorage.setItem(Draft.key, encode(this.plan))
    this.index = Math.min(this.plan.parts.length - 1, Math.max(0, this.index))
  }
  replace(copy: Plan, index = 0) {
    const before = encode(this.plan)
    if (before !== encode(copy)) {
      this.past = [...this.past.slice(-63), before]
      this.future = []
      this.plan = copy
      this.index = index
      this.persist()
    }
  }
  edit(change: (p: Plan) => void, index = this.index) {
    const copy = structuredClone(this.plan)
    change(copy)
    copy.use ??= 'track'
    if (copy.use === 'track') {
      followParts(this.plan, copy)
      const end = layout(copy).finish
      if (copy.dots?.some((d) => -d.z > end) || copy.checks?.some((d) => d >= end))
        throw Error('Siirrä ensin maalin taakse jäävät pisteet.')
    }
    this.replace(copy, index)
  }
  undo(reverse = false) {
    const from = reverse ? this.future : this.past,
      to = reverse ? this.past : this.future,
      code = from.pop()
    if (code) {
      to.push(encode(this.plan))
      this.plan = decode(code)
      this.persist()
    }
  }
  add(kind: number, duplicate = false) {
    this.edit(
      (p) =>
        p.parts.splice(this.index + 1, 0, {
          ...(duplicate ? p.parts[this.index] : { kind, offset: p.parts[this.index].offset, gap: 9 }),
          id: nextId(p),
        }),
      this.index + 1,
    )
  }
  extend() {
    this.edit((p) => p.parts.push({ id: nextId(p), kind: 6, gap: 12, offset: p.parts.at(-1)!.offset }), this.plan.parts.length)
  }
  bend(tool: 'left' | 'right' | 's' | 'straight') {
    const i = this.index
    this.edit((p) => {
      const prev = p.parts[i - 1]?.offset ?? 0, selected = p.parts[i]
      if (tool === 's') {
        // Reverse an existing S on a second click. At the end add its return.
        const sign = selected.offset === -20 && p.parts[i+1]?.offset === 20 ? 1
          : selected.offset === 20 && p.parts[i+1]?.offset === -20 ? -1 : prev < 0 ? 1 : -1
        if (!p.parts[i+1]) p.parts.push({ id: nextId(p), kind: 6, gap: 12, offset: 0 })
        selected.offset = sign * 20
        p.parts[i+1].offset = -selected.offset
      } else if (tool === 'straight') selected.offset = prev
      else if (tool === 'left') selected.offset = Math.max(-limits.shift, Math.min(selected.offset, prev) - 20)
      else selected.offset = Math.min(limits.shift, Math.max(selected.offset, prev) + 20)
    })
  }
  move(to: number, offset: number) {
    this.edit((p) => {
      const [part] = p.parts.splice(this.index, 1)
      part.offset = offset
      p.parts.splice(to, 0, part)
    }, to)
  }
}
