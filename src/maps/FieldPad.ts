import { catalog, layout, routePath, type Plan } from './Blueprint'
import { center } from '../world/CheckpointSystem'
import { cap, radius } from './FieldCode'
import { props, type FieldPoint, type Prop } from './Fields'
import { $, markers, tools } from './EditorPanel'
import { clamp } from '../core/MathUtils'

type Layer = 'checks' | 'controls' | 'dots'
type Pin = { list: Layer; i: number; u: number; v: number; label: string }
const snap = (v: number) => Math.round(v * 10) / 10
const remove = (pin: Pin, p: Plan) => {
  p[pin.list]!.splice(pin.i, 1)
}
const colors = { summer: '#d5e7bc', autumn: '#f4d5a3', winter: '#dfedf8', spring: '#d8ebcc' }

// Render the real centreline; only stored marker coordinates are lane-relative.
export class FieldPad {
  node = $<HTMLCanvasElement>('mfield')
  pen = 'rock'
  plan!: Plan
  start = 0
  end = 0
  private pins: Pin[] = []
  private drag?: Pin
  private project!: (u: number, v: number) => FieldPoint
  private coord(e: PointerEvent) {
    const r = this.node.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  constructor(
    private edit: (fn: (p: Plan) => void) => void,
    private message: (s: string) => void,
  ) {
    for (const [key, name] of Object.entries(tools)) {
      const b = document.createElement('button')
      b.textContent = name
      b.id = 'brush-' + key
      if (props.includes(key as Prop)) {
        const [, color, icon] = markers[key as Prop],
          m = document.createElement('span')
        m.textContent = icon
        m.style.background = color
        b.prepend(m)
      }
      b.onclick = () => this.select(key)
      $('mbrush').append(b)
    }
    this.node.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return
      const [u, v] = this.coord(e),
        pin = this.nearest(u, v)
      if (this.pen === 'move') {
        if (!pin) return this.message('Tartu ensin merkkiin.')
        this.drag = pin
        this.node.setPointerCapture(e.pointerId)
        this.message(pin.label)
        return
      }
      if (this.pen === 'erase') {
        if (pin) this.edit((p) => remove(pin, p))
        else this.message('Pyyhi napauttamalla merkkiä.')
        return
      }
      this.place(this.project(u, v))
    }
    this.node.onpointermove = (e) => {
      const [u, v] = this.coord(e),
        { x, z } = this.project(u, v)
      this.node.title = this.nearest(u, v)?.label ?? (this.track ? `${-z} m · sivu ${x} m` : `X ${x} m · Z ${z} m`)
      if (this.drag) this.message(this.node.title)
    }
    this.node.onpointerup = (e) => {
      if (this.drag && e.isPrimary) {
        const pin = this.drag
        this.drag = undefined
        this.place(this.project(...this.coord(e)), pin)
      }
    }
    this.node.onlostpointercapture = () => (this.drag = undefined)
  }
  get track() {
    return !this.plan.use || this.plan.use === 'track'
  }
  select(key: string) {
    this.pen = key
    for (const b of $('mbrush').children) b.setAttribute('aria-pressed', String(b.id === 'brush-' + key))
    this.node.style.cursor = key === 'move' ? 'grab' : key === 'erase' ? 'pointer' : 'crosshair'
  }
  private nearest(u: number, v: number) {
    let best: Pin | undefined,
      d = 20
    for (const pin of this.pins) {
      const delta = Math.hypot(pin.u - u, pin.list === 'checks' ? 0 : pin.v - v)
      if (delta <= d) {
        d = delta
        best = pin
      }
    }
    return best
  }
  private place(point: FieldPoint, pin?: Pin) {
    const { x, z } = point,
      r = radius(this.plan),
      k = this.pen as Prop,
      list = pin?.list ?? (this.pen === 'control' ? 'controls' : this.pen === 'check' ? 'checks' : 'dots')
    if (!pin && (this.plan[list]?.length ?? 0) >= cap[list]) return this.message(`Enimmäismäärä on ${cap[list]}. Pyyhi ensin merkki.`)
    if (this.track) {
      if (-z < this.start || -z > this.end || !z || (list !== 'checks' && Math.abs(x) > 3.4)) return this.message('Valitse paikka radan sisältä.')
      if (list === 'checks' && (-z === layout(this.plan).finish || this.plan.checks?.includes(-z)))
        return this.message('Valitse vapaa kohta ennen maalia.')
    } else if (this.plan.use === 'hunt') {
      if (Math.max(Math.abs(x), Math.abs(z)) > r) return this.message('Valitse paikka kartan sisältä.')
    } else if (Math.hypot(x, z) > r * 0.6 + 1e-8) return this.message('Jätä lähtökehä vapaaksi. Sijoita este sisäympyrään.')
    this.edit((p) => {
      if (list === 'checks') {
        if (pin) remove(pin, p)
        ;(p.checks ??= []).push(-z)
        p.checks.sort((a, b) => a - b)
      } else if (pin) Object.assign(p[list]![pin.i], point)
      else if (list === 'controls') (p.controls ??= []).push(point)
      else (p.dots ??= []).push({ ...point, kind: k })
    })
  }
  show(plan: Plan, start: number) {
    const switched = (this.plan?.use ?? 'track') !== (plan.use ?? 'track')
    this.plan = plan
    this.start = start
    this.end = Math.min(start + 20, layout(plan).finish)
    const hunt = plan.use === 'hunt'
    $('brush-check').hidden = !this.track
    $('brush-control').hidden = !hunt
    if (switched || $('brush-' + this.pen).hidden) this.select(hunt ? 'control' : this.track ? 'check' : 'rock')
    else this.select(this.pen)
    const n = plan.dots?.length ?? 0
    $('mcounts').textContent =
      `Esteet ${n}/${cap.dots}` +
      (hunt
        ? ` · Rastit ${plan.controls?.length ?? 0}/${cap.controls}`
        : this.track
          ? ` · Välipisteet ${plan.checks?.length ?? 0}/${cap.checks}`
          : '')
    this.render()
  }
  render() {
    const box = $('mpad'),
      p = this.plan
    if (!box.clientHeight || !p) return
    const side = Math.min(box.clientWidth, box.clientHeight),
      road = this.track,
      hunt = p.use === 'hunt'
    const w = road ? box.clientWidth : side,
      h = road ? box.clientHeight : side,
      r = radius(p),
      dpr = Math.min(devicePixelRatio, 2)
    const canvas = this.node,
      c = canvas.getContext('2d')!
    canvas.style.width = w + 'px'
    canvas.style.height = h + 'px'
    canvas.width = w * dpr
    canvas.height = h * dpr
    c.scale(dpr, dpr)
    const line = (u: number, v: number, a: number, b: number, color: string, width = 1, dash: number[] = []) => {
      c.strokeStyle = color
      c.lineWidth = width
      c.setLineDash(dash)
      c.beginPath()
      c.moveTo(u, v)
      c.lineTo(a, b)
      c.stroke()
      c.setLineDash([])
    }
    const disc = (u: number, v: number, s: number, fill: string, stroke = '#fff', width = 2) => {
      c.fillStyle = fill
      c.strokeStyle = stroke
      c.lineWidth = width
      c.beginPath()
      c.arc(u, v, s, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
    const label = (u: number, v: number, text: string, color = '#17394b', size = 13) => {
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = color
      c.font = `900 ${size}px "Nunito Sans Variable", sans-serif`
      c.fillText(text, u, v)
    }
    const ground = colors[p.season ?? 'summer'],
      a = this.start,
      b = this.end,
      pad = 23,
      s = road ? (w - 2 * pad) / (b - a) : (side - 2 * pad) / (2 * r),
      course = {path:road ? routePath(layout(p)) : []},
      cut = road ? course.path.slice(a,b+1) : [0],
      low = Math.min(...cut), high = Math.max(...cut), mid = (high+low)*.5,
      t = road ? (h - 82) / (6.8 + high - low) : s
    const X = (x: number) => pad + (road ? x - a : x + r) * s,
      Y = (z: number) => h / 2 + z * t,
      lane = (d: number, x: number) => Y(center(course,d) - mid + x)
    this.project = (u, v) => {
      if (!road) return { x: snap((u - w / 2) / s), z: snap((v - h / 2) / s) }
      const d = snap(a + (u - pad) / s)
      return { x: snap((v - lane(d,0)) / t), z: -d }
    }
    this.pins = []
    if (road) {
      c.fillStyle = ground
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#ffedbd'
      c.beginPath()
      for (let d=a;d<=b;d++) c.lineTo(X(d),lane(d,-3.4))
      for (let d=b;d>=a;d--) c.lineTo(X(d),lane(d,3.4))
      c.closePath()
      c.fill()
      for (const item of layout(p).items) {
        const start = Math.max(a, item.start),
          end = Math.min(b, item.end)
        if (start >= end) continue
        const part = catalog[item.kind]
        c.fillStyle = part.color + '3d'
        c.fillRect(X(start), lane(start,-3.4), (end - start) * s, 6.8*t)
        if ((end - start) * s > 62) label(X((start + end) / 2), h - 19, part.label, part.color, 11)
      }
      for (let j = a; j <= b; j++) {
        line(X(j), lane(j,-3.4), X(j), lane(j,3.4), '#294c5050', 1, [4, 4])
        if (j === b || ((j - a) % (w < 460 ? 5 : 2) === 0 && (b - j) * s > 36)) label(X(j), 20, j + ' m')
      }
      for (const j of [-3.4, 0, 3.4]) {
        c.beginPath()
        for (let d=a;d<=b;d++) c.lineTo(X(d),lane(d,j))
        c.setLineDash(j ? [] : [10,8])
        c.strokeStyle='#765c36'; c.lineWidth=2; c.stroke()
      }
      label(w / 2, lane((a+b)/2,-3.4) + 14, 'VASEN', '#634822', 11)
      label(w / 2, lane((a+b)/2,3.4) - 14, 'OIKEA', '#634822', 11)
      p.checks?.forEach((d, i) => {
        if (d < a || d > b) return
        const u = X(d)
        const v=lane(d,-3.4)+7
        line(u, v-10, u, lane(d,3.4)+3, '#086b57', 3)
        disc(u, v, 12, '#086b57')
        label(u, v, '⚑', '#fff', 16)
        this.pins.push({ list: 'checks', i, u, v, label: `Välipiste · ${d} m` })
      })
    } else {
      const mid = side / 2
      if (hunt) {
        c.fillStyle = ground
        c.fillRect(pad, pad, side - 2 * pad, side - 2 * pad)
      } else {
        disc(mid, mid, r * s, '#edd7b2', '#8e6e45', 3)
        c.setLineDash([6, 5])
        disc(mid, mid, 0.78 * r * s, 'transparent', '#987b55')
        c.setLineDash([])
        disc(mid, mid, 0.6 * r * s, ground, '#227465')
      }
      for (let i = -Math.floor(r / 5) * 5; i <= r; i += 5) {
        line(X(i), pad, X(i), side - pad, '#1c5e6333')
        line(pad, Y(i), side - pad, Y(i), '#1c5e6333')
      }
      label(mid, 11, hunt ? '↑ POHJOINEN' : 'LÄHTÖKEHÄ')
      label(mid, side - 10, `Ruudukko 5 m`)
      if (hunt) {
        let u = mid,
          v = Y(r - 3)
        disc(u, v, 11, '#126454')
        label(u, v, 'L', '#fff')
        for (const ctrl of p.controls ?? []) {
          line(u, v, X(ctrl.x), Y(ctrl.z), '#93424a', 2, [5, 4])
          u = X(ctrl.x)
          v = Y(ctrl.z)
        }
        p.controls?.forEach(({ x, z }, i) => {
          const u = X(x),
            v = Y(z)
          disc(u, v, 13, '#b82e48')
          label(u, v, String(i + 1), '#fff')
          this.pins.push({ list: 'controls', i, u, v, label: `Rasti ${i + 1} · ${x}, ${z}` })
        })
      }
    }
    p.dots?.forEach(({ x, z, kind }, i) => {
      if (road && (-z < a || -z > b)) return
      const [name, color, mark] = markers[kind],
        u = X(road ? -z : x),
        v = road ? lane(-z,x) : Y(z)
      disc(u, v, 12, color)
      label(u, v, mark, '#fff', 16)
      this.pins.push({ list: 'dots', i, u, v, label: `${name} · ${road ? `${-z} m / ${x} m` : `${x}, ${z}`}` })
    })
    const list = $('mpoints')
    list.replaceChildren()
    for (const pin of this.pins) {
      const row = document.createElement('div')
      row.append(pin.label)
      const action = (icon: string, title: string, fn: () => void) => {
        const b = document.createElement('button')
        b.textContent = icon
        b.ariaLabel = title + ' ' + pin.label
        b.onclick = fn
        row.append(b)
      }
      if (pin.list === 'controls' && pin.i > 0)
        action('↑', 'Aikaista', () =>
          this.edit((p) => {
            const l = p.controls!
            l.splice(pin.i - 1, 0, ...l.splice(pin.i, 1))
          }),
        )
      action('×', 'Poista', () => this.edit((p) => remove(pin, p)))
      list.append(row)
    }
  }
}
