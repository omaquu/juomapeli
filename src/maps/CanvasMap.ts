import { Canvas, Circle, Rect, Group, FabricText, Line, Polyline, type FabricObject } from 'fabric'
import { catalog, layout, limits, metre, routePath, type Plan } from './Blueprint'
import { clamp } from '../core/MathUtils'
import { center } from '../world/CheckpointSystem'
const still = { selectable: false, evented: false, objectCaching: false }
const text = (s: string, left: number, top: number, fill: string, size = 12) =>
  new FabricText(s, {
    ...still,
    left,
    top,
    fontFamily: 'Nunito Sans Variable, sans-serif',
    fontWeight: 850,
    fontSize: size,
    fill,
    originX: 'center',
    originY: 'center',
  })
// View adapter only. Poses are regenerated from the same metres as the game.
export class CanvasMap {
  c: Canvas
  scale = 1
  left = 0
  plan!: Plan
  index = 0
  draw = false
  line: [number, number][] = []
  pan?: number
  trace?: Polyline
  picked = (_i: number) => {}
  moved = (_i: number, _offset: number) => {}
  painted = (_offsets: Map<number, number>) => {}
  view = (_v: number) => {}
  section = (_start: number) => {}
  constructor(private parent: HTMLDivElement) {
    const node = document.createElement('canvas')
    parent.replaceChildren(node)
    this.c = new Canvas(node, {
      selection: false,
      preserveObjectStacking: true,
      renderOnAddRemove: false,
      backgroundColor: '#edf2e8',
      enableRetinaScaling: true,
    })
    const c = this.c
    this.resize()
    c.on('mouse:wheel', (e) => {
      e.e.preventDefault()
      this.zoom(e.e.deltaY < 0 ? 1.18 : 0.85, e.viewportPoint.x)
    })
    c.on('mouse:down', (e) => {
      if (!this.plan) return
      if (e.scenePoint.y < 30) {
        const d = this.left + e.scenePoint.x / this.scale
        if (d >= 0 && d < layout(this.plan).finish) this.section(Math.floor(d / 20) * 20)
        return
      }
      if (this.draw) {
        this.line = []
        this.addPoint(e.scenePoint.x, e.scenePoint.y)
        return
      }
      if (!e.target) this.pan = e.viewportPoint.x
      else {
        const n = this.number(e.target)
        if (n >= 0) {
          this.index = n
          this.picked(n)
        }
      }
    })
    c.on('mouse:move', (e) => {
      if (this.draw && this.line.length) {
        this.addPoint(e.scenePoint.x, e.scenePoint.y)
        return
      }
      if (this.pan !== undefined) {
        this.left -= (e.viewportPoint.x - this.pan) / this.scale
        this.pan = e.viewportPoint.x
        this.render()
      }
    })
    c.on('mouse:up', () => {
      this.pan = undefined
      if (this.draw && this.line.length) {
        const changes = new Map<number, number>()
        const { items } = layout(this.plan),
          center = items.map((p) => (p.start + p.end) / 2)
        for (const [j, [x, y]] of this.line.entries()) {
          const [a, b] = this.line[j - 1] ?? [x, y]
          let best = 0
          center.forEach((v, i) => {
            if (Math.abs(v - x) < Math.abs(center[best] - x)) best = i
            if (a !== x && (a - v) * (x - v) <= 0) changes.set(i, Math.round(b + ((y - b) * (v - a)) / (x - a)))
          })
          if (!changes.has(best) || Math.abs(center[best] - x) < 1) changes.set(best, y)
        }
        this.line = []
        this.trace = undefined
        this.painted(changes)
      } else if (!this.draw)
        requestAnimationFrame(() => {
          if (this.parent.isConnected && this.parent.clientWidth) this.render()
        })
    })
    c.on('object:moving', ({ target: o }) => {
      o.top = this.h * 0.52 + this.offset(o.top) * this.unit
      o.left = clamp(o.left, 0, this.w)
      // Show a live guide without re-creating Fabric's active drag target.
      if (this.trace) this.c.remove(this.trace)
      const {items} = layout(this.plan), i = this.index
      const pos = (j: number) => ({
        x: ((j < 0 ? 0 : j === items.length ? items[j-1].end+10 : (items[j].start+items[j].end)/2) - this.left)*this.scale,
        y: this.h*.52 + (items[j]?.offset ?? (j<0 ? 0 : this.offset(o.top))) * this.unit,
      })
      this.trace = new Polyline([pos(i-1),{x:o.left,y:o.top},pos(i+1)],{...still,fill:'',stroke:'#0b665a',strokeWidth:3,strokeDashArray:[6,5]})
      this.c.add(this.trace)
    })
    c.on('object:modified', ({ target: o }) => {
      const x = this.left + o.left / this.scale,
        { items } = layout(this.plan)
      let to = 0
      for (let i = 1; i < items.length; i++) if (x > (items[i - 1].end + items[i].start) / 2) to = i
      const y = this.offset(o.top)
      requestAnimationFrame(() => this.moved(to, y))
    })
  }
  get h() {
    return this.c.getHeight()
  }
  get w() {
    return this.c.getWidth()
  }
  get unit() {
    return (this.h - 120) / (2 * limits.shift)
  }
  number(o: FabricObject) {
    return Number(o.get('name' as keyof FabricObject))
  }
  offset(y: number) {
    return clamp(Math.round((y - this.h * 0.52) / this.unit), -limits.shift, limits.shift)
  }
  addPoint(x: number, y: number) {
    this.line.push([this.left + x / this.scale, this.offset(y)])
    if (this.trace) this.c.remove(this.trace)
    this.trace = new Polyline(
      this.line.map(([d, o]) => ({ x: (d - this.left) * this.scale, y: this.h * 0.52 + o * this.unit })),
      { ...still, fill: '', stroke: '#c62f44', strokeWidth: 4 },
    )
    this.c.add(this.trace)
    this.c.requestRenderAll()
  }
  resize() {
    this.c.setDimensions({ width: Math.max(200, this.parent.clientWidth), height: Math.max(196, this.parent.clientHeight) })
  }
  fit() {
    this.left = -6
    this.scale = this.w / (layout(this.plan).finish + 12)
    this.render()
  }
  zoom(factor: number, x = this.w / 2) {
    const d = this.left + x / this.scale
    this.scale = clamp(this.scale * factor, this.w / (layout(this.plan).finish + 12), Math.max(22, this.w / 20))
    this.left = d - x / this.scale
    this.render()
  }
  focus() {
    const p = layout(this.plan).items[this.index]
    this.scale = Math.max(this.scale, 7)
    this.left = (p.start + p.end - this.w / this.scale) / 2
    this.render()
  }
  get max() {
    return Math.max(0, layout(this.plan).finish + 12 - this.w / this.scale)
  }
  render() {
    if (!this.plan) return
    const { items, finish } = layout(this.plan),
      c = this.c
    this.left = clamp(this.left, -6, this.max - 6)
    this.view(this.max ? (this.left + 6) / this.max : 0)
    c.clear()
    this.trace = undefined
    c.backgroundColor = '#eff3e9'
    c.defaultCursor = this.draw ? 'crosshair' : 'grab'
    const x = (d: number) => (d - this.left) * this.scale,
      y = (v: number) => this.h * 0.52 + v * this.unit
    const add = (...os: FabricObject[]) => c.add(...os)
    const step = this.scale < 1 ? 100 : this.scale < 2.8 ? 60 : this.scale < 6 ? 20 : 10
    for (let i = 0; i < finish; i += step) {
      if (x(i) < 0 || x(i) > this.w) continue
      add(new Line([x(i), 30, x(i), this.h], { ...still, stroke: '#b6ccc9', strokeDashArray: [3, 5] }))
      if (x(finish) - x(i) > 48) add(text(i + ' m', Math.max(19, x(i)), 16, '#184e54', 12))
    }
    if (x(finish) <= this.w) add(text('MAALI', Math.min(this.w - 25, x(finish)), 16, '#184e54', 11))
    for (let i = -limits.shift; i <= limits.shift; i += 16) add(new Line([0, y(i), this.w, y(i)], { ...still, stroke: '#c9d8cb' }))
    add(text('↑ VASEN', 35, 40, '#1d5951', 11), text('↓ OIKEA', 35, this.h-15, '#1d5951', 11))
    const path = routePath({items,finish})
    const points = path.slice(0,finish+1).map((v,d)=>({x:x(d),y:y(v/metre)}))
    const ribbon = Math.min(42, Math.max(12, this.scale*3.2))
    for (const [color, w] of [
      ['#bc995d', ribbon+3],
      ['#ffe3a1', ribbon],
      ['#fffefa', 2],
    ] as const)
      add(
        new Polyline(points, {
          ...still,
          fill: '',
          stroke: color,
          strokeWidth: w,
          strokeLineJoin: 'round',
          strokeDashArray: w === 2 ? [7, 7] : undefined,
        }),
      )
    for (const p of [points[0], points.at(-1)!])
      add(new Line([p.x, p.y - 31, p.x, p.y + 31], { ...still, stroke: '#10344e', strokeWidth: 5 }))
    items.forEach((p, i) => {
      const a = catalog[p.kind],
        cell = this.w / items.length,
        w = Math.max(cell > 35 ? 24 : cell > 23 ? 18 : 10, Math.min(124, a.size * this.scale)),
        cx = x((p.start + p.end) / 2),
        cy = y(p.offset),
        active = i === this.index
      if (cx + w < 0 || cx - w > this.w) return
      const block: FabricObject[] = [
        new Rect({
          ...still,
          originX: 'center',
          originY: 'center',
          left: 0,
          top: 0,
          width: w,
          height: active ? 51 : 41,
          fill: a.color,
          rx: Math.min(8, w / 4),
          ry: 7,
          stroke: active ? '#132e42' : '#fff',
          strokeWidth: active ? 3 : 1.6,
        }),
      ]
      if (w >= 18) block.push(text(String(i + 1), 0, w > 59 ? -9 : 0, '#fff', w < 22 ? 11 : 13))
      if (w > 59) block.push(text(a.label, 0, 8, '#fff', 10))
      const obj = new Group(block, {
        left: cx,
        top: cy,
        originX: 'center',
        originY: 'center',
        hasControls: false,
        hasBorders: false,
        lockRotation: true,
        padding: w < 20 ? 3 : 0,
        evented: !this.draw,
        selectable: !this.draw,
        hoverCursor: 'move',
      })
      obj.set('name', String(i))
      add(obj)
    })
    for (const d of this.plan.checks ?? [])
      add(
        new Line([x(d), 29, x(d), this.h - 12], { ...still, stroke: '#08765d', strokeWidth: 3, strokeDashArray: [6, 5] }),
        text('⚑', x(d), 41, '#08765d', 19),
      )
    for (const dot of this.plan.dots ?? []) {
      const d = -dot.z, v = center({path},d)
      const top = y(v/metre) + dot.x * ribbon / 7.4
      add(new Circle({ ...still, left: x(d), top, originX:'center',originY:'center', radius: 4, fill: '#a23122', stroke: '#fff', strokeWidth: 1 }))
    }
    c.requestRenderAll()
  }
}
