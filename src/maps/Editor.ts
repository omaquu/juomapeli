import { Preview } from './Preview'
import {track} from '../world/TrackPlan'
import { CanvasMap } from './CanvasMap'
import { FieldPad } from './FieldPad'
import { blank, changeUse, Draft, summary, type Library } from './Library'
import { catalog, decode, encode, layout, limits, metre, type Plan } from './Blueprint'
import { radii, radius, type Use } from './FieldCode'
import { $, input, markup } from './EditorPanel'
import './editor.css'

export class Editor {
  preview: Preview
  d = document.createElement('dialog')
  map: CanvasMap
  draft!: Draft
  pad: FieldPad
  private section = -1
  constructor(
    private library: Library,
    private exit: (action: 'wall' | 'play' | 'cancel', code?: string) => void,
  ) {
    this.d.id = 'mapEditor'
    this.d.innerHTML = markup
    document.body.append(this.d)
    this.preview = new Preview($<HTMLCanvasElement>('mview'))
    const work = $<HTMLDivElement>('mapCanvas'),
      m = (this.map = new CanvasMap(work))
    const edit = (fn: (p: Plan) => void, at?: number) => this.commit(() => this.draft.edit(fn, at))
    const move = (i: number, offset = this.part.offset) => this.commit(() => this.draft.move(i, offset))
    this.pad = new FieldPad(edit, (t) => this.message(t))
    m.picked = (i) => {
      this.draft.index = i
      this.sync(false)
    }
    m.moved = move
    for (const [id, tool] of [['mbendL','left'], ['mbendR','right'], ['mbendS','s'], ['mstraight','straight']] as const)
      $(id).onclick = () => {
        m.draw = false
        this.commit(() => this.draft.bend(tool))
      }
    m.painted = (changes) => {
      m.draw = false
      edit((p) => changes.forEach((v, i) => (p.parts[i].offset = v)))
    }
    m.section = (start) => this.select(start)
    m.view = (v) => (input('mpan').value = String(1000 * v))
    new ResizeObserver(() => requestAnimationFrame(() => {
      if (this.d.open && work.clientWidth) {
        const fitted = m.max < 0.01
        m.resize()
        if (fitted) m.fit()
        else m.render()
      }
    })).observe(work)
    new ResizeObserver(() => requestAnimationFrame(() => {
      if (this.d.open) this.pad.render()
    })).observe($('mpad'))
    $('mx').onclick = () => this.d.close('cancel')
    this.d.onclose = () => {
      this.preview.clear()
      if (this.d.returnValue === 'cancel') this.exit('cancel')
    }
    this.d.oncancel = () => {
      this.d.returnValue = 'cancel'
    }
    $('mfit').onclick = () => m.fit()
    $('mplus').onclick = () => m.zoom(1.35)
    $('mminus').onclick = () => m.zoom(0.74)
    input('mpan').oninput = () => {
      m.left = (+input('mpan').value / 1000) * m.max - 6
      m.render()
    }
    $('mcopy').onclick = async () => {
      const str = encode(this.draft.plan)
      input('mcode').value = str
      try {
        await navigator.clipboard.writeText(str)
        this.message('Koodi kopioitu')
      } catch {
        input('mcode').select()
        this.message('Paina Ctrl+C')
      }
    }
    $('mimport').onclick = () =>
      this.commit(() => {
        const plan = decode(input('mcode').value.trim())
        this.draft.replace(plan)
        this.section = -1
        m.draw = false
      }, true)
    $('mnew').onclick = () => {
      if (confirm('Aloitetaanko uusi kartta? Voit kumota tämän.'))
        this.commit(() => {
          this.draft.replace(blank(this.draft.plan.seed))
          this.section = -1
          m.draw = true
        }, true)
    }
    $('pinMap').onclick = () => {
      try {
        this.library.pin(this.draft.plan)
        this.d.close('wall')
        this.exit('wall')
      } catch {
        this.message('Tallennus ei onnistunut. Kopioi koodi talteen.')
      }
    }
    $('testMap').onclick = () => {
      this.d.close('play')
      this.exit('play', encode(this.draft.plan))
    }
    $('undoMap').onclick = () => this.commit(() => this.draft.undo(), true)
    $('redoMap').onclick = () => this.commit(() => this.draft.undo(true), true)
    $('mprev').onclick = () => move(this.draft.index - 1)
    $('mnext').onclick = () => move(this.draft.index + 1)
    $('mdupe').onclick = () => this.commit(() => this.draft.add(this.part.kind, true))
    $('mdel').onclick = () => edit((p) => p.parts.splice(this.draft.index, 1))
    $('mlist').onchange = () => {
      this.draft.index = Number(input('mlist').value)
      this.sync()
      m.focus()
    }
    input('mname').onchange = () => edit((p) => (p.name = input('mname').value.trim()))
    input('mseed').onchange = () => edit((p) => (p.seed = Number(input('mseed').value)))
    $('muse').onchange = () => {
      const use = input('muse').value as Use
      this.section = -1
      m.draw = false
      this.commit(() => this.draft.edit((p) => changeUse(p, use)), true)
      this.message('Karttatyyppi vaihdettu. Kumoa palauttaa aiemmat pisteet.')
    }
    for (const [id, key] of [
      ['mseason', 'season'],
      ['mviewType', 'view'],
      ['mweather', 'weather'],
    ] as const)
      $(id).onchange = () => edit((p) => Object.assign(p, { [key]: input(id).value }))
    input('mradius').onchange = () =>
      edit((p) => {
        const next = +input('mradius').value
        if (next < radius(p)) {
          const ratio = next / radius(p),
            scale = (a: number) => Math.trunc(a * 10 * ratio) / 10
          for (const v of [...(p.controls ?? []), ...(p.dots ?? [])]) {
            v.x = scale(v.x)
            v.z = scale(v.z)
          }
        }
        p.radius = next
      })
    for (const [id, key] of [
      ['mgap', 'gap'],
      ['mshift', 'offset'],
    ] as const) {
      const s = input(id)
      s.oninput = () => {
        const fit = m.max < .01
        const p = structuredClone(this.draft.plan)
        p.parts[this.draft.index][key] = +s.value
        this.values(layout(p).items[this.draft.index].span)
        m.plan = p
        if (fit) m.fit()
        else m.render()
      }
      s.onchange = () => edit((p) => (p.parts[this.draft.index][key] = +s.value))
    }
    for (const [i, t] of catalog.entries()) {
      const b = document.createElement('button')
      b.textContent = '+ ' + t.name
      b.style.background = t.color
      b.onclick = () => {
        m.draw = false
        this.commit(() => this.draft.add(i))
        m.focus()
      }
      $('mpalette').append(b)
    }
    $('mextend').onclick = () => {
      m.draw = false
      this.commit(() => this.draft.extend(), true)
    }
    $('mmove').onclick = () => {
      m.draw = false
      this.sync()
    }
    $('mpaint').onclick = () => {
      m.draw = true
      this.sync()
    }
    $('mleft').onclick = () => this.select(this.section - 20)
    $('mright').onclick = () => this.select(this.section + 20)
    $('mback').onclick = () => this.select(-1)
    this.d.onkeydown = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        $(e.shiftKey ? 'redoMap' : 'undoMap').click()
      }
      if (!work.hidden) {
        if (e.key === 'Delete') $('mdel').click()
        if (e.code === 'KeyF') m.fit()
      }
    }
  }
  select(start: number) {
    this.section = start
    this.map.draw = false
    this.sync()
    if (start < 0) this.map.fit()
    else $('msections').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  open(code: string, restore: boolean, host: boolean, draw = false) {
    this.draft = new Draft(code, restore)
    this.section = -1
    this.map.draw = draw
    this.d.returnValue = 'cancel'
    this.d.showModal()
    this.sync()
    if (!$('mapCanvas').hidden) this.map.fit()
    $('testMap').disabled = !host
    this.message(this.draft.message || 'Luonnos tallentuu tähän selaimeen')
  }
  get part() {
    return this.draft.plan.parts[this.draft.index]
  }
  message(t: string) {
    const p=this.draft.plan
    if((p.use??'track')==='track' && p.dots?.length && (t.startsWith('Luonnos')||t.startsWith('Koodi'))){
      const actual=track(p.seed,p).field?.dots??[]
      const skipped=p.dots.length-actual.length
      if(skipped)t=`Liian ahdasta: ${skipped} estettä jää pelistä pois. Siirrä tai poista esteitä.`
      else if(actual.some((a,i)=>a.z!==p.dots![i].z||a.x!==p.dots![i].x))t='Osa esteistä siirtyy lähimpään vapaaseen kohtaan. Tarkista koeajolla.'
    }
    $('mmsg').textContent = t
  }
  commit(fn: () => void, fit = false) {
    try {
      const fitted = this.map.max < .01
      fn()
      this.sync()
      if ((fit || fitted) && !$('mapCanvas').hidden) this.map.fit()
      this.message('Luonnos tallennettu')
    } catch (err) {
      this.sync()
      this.message((err as Error).message)
    }
  }
  values(span: number) {
    const gap = +input('mgap').value, side = +input('mshift').value * metre
    $('gapValue').textContent = gap === span ? `${gap} m` : `${gap} m + mutka ${span-gap} m`
    $('shiftValue').textContent = side ? Math.abs(side).toLocaleString('fi-FI') + (side < 0 ? ' m vasemmalle' : ' m oikealle') : 'Keskellä'
  }
  sync(paint = true) {
    const d = this.draft,
      { plan: p, index: i } = d,
      m = this.map,
      { items, finish } = layout(p),
      a = items[i],
      n = items.length,
      use = p.use ?? 'track',
      road = use === 'track'
    if (!road || this.section >= finish) this.section = -1
    const overview = road && this.section < 0
    for (const id of ['mroute', 'mapCanvas', 'mpan', 'moverview', 'mselected','mbends']) $(id).hidden = !overview
    for (const id of ['mpad', 'mbrush', 'mplaced']) $(id).hidden = overview
    $('msections').hidden = !road
    $('mrange').hidden = this.section < 0
    $('mrlabel').hidden = road
    input('mname').value = p.name
    input('mseed').value = String(p.seed)
    input('mcode').value = encode(p)
    $('mtotal').textContent = summary(p)
    $('mversion').textContent = 'KARTTAKOODI · ' + input('mcode').value.slice(0, 2)
    input('muse').value = use
    input('mseason').value = p.season ?? 'summer'
    input('mviewType').value = p.view ?? 'lake'
    input('mweather').value = p.weather ?? 'clear'
    $('undoMap').disabled = !d.past.length
    $('redoMap').disabled = !d.future.length
    if (!road) {
      const s = input('mradius')
      s.min = String(radii[use][1])
      s.max = String(radii[use][2])
      s.value = String(radius(p))
    } else this.sections(finish)
    m.plan = p
    m.index = i
    if (!overview) {
      this.preview.clear()
      this.pad.show(p, Math.max(0, this.section))
      $('mhint').textContent = road
        ? 'Valitse merkki ja napauta rataa. Juoksusuunta →'
        : use === 'hunt'
          ? 'L on lähtö. Lisää rastit järjestyksessä tai jätä tyhjäksi, niin peli valitsee ne.'
          : 'Sijoita esteet sisäympyrään. Katkoviiva näyttää lähtökehän.'
      return
    }
    $('mmove').classList.toggle('active', !m.draw)
    $('mpaint').classList.toggle('active', m.draw)
    $('mbendPart').textContent = `${i+1}. ${catalog[a.kind].name}`
    $('mbendL').disabled = a.offset === -limits.shift
    $('mbendR').disabled = a.offset === limits.shift
    $('mbendS').disabled = i === n-1 && n >= limits.max
    $('mhint').textContent = m.draw
      ? 'Piirrä vasemmalta oikealle. Ylös = vasemmalle, alas = oikealle.'
      : 'Vedä osaa ylös tai alas. Jyrkkä mutka pidentää rataa. Lisää esteitä valitsemalla 20 metrin osuus.'
    this.preview.show(p, i)
    $('mlist').replaceChildren(...items.map((v, j) => new Option(`${j + 1}. ${catalog[v.kind].name} · ${v.start} m`, String(j))))
    input('mlist').value = String(i)
    $('mdetail').textContent = `${a.start}–${a.end} m · ${catalog[a.kind].key}`
    input('mgap').value = String(a.gap)
    input('mshift').value = String(a.offset)
    this.values(a.span)
    $('mprev').disabled = i === 0
    $('mnext').disabled = i === n - 1
    $('mdel').disabled = n === 1
    $('mdupe').disabled = $('mextend').disabled = n >= limits.max
    document.querySelectorAll<HTMLButtonElement>('#mpalette button').forEach((b) => (b.disabled = n >= limits.max))
    if (paint) {
      if (m.w !== $('mapCanvas').clientWidth || m.h !== $('mapCanvas').clientHeight) m.resize()
      m.render()
    }
  }
  private sections(finish: number) {
    const bar = $('msections'),
      start = this.section
    if (bar.dataset.finish !== String(finish)) {
      bar.dataset.finish = String(finish)
      bar.replaceChildren()
      for (let j = 0; j < finish; j += 20) {
        const b = document.createElement('button')
        b.textContent = `${j}–${Math.min(j + 20, finish)} m`
        b.onclick = () => this.select(j)
        bar.append(b)
      }
    }
    Array.from(bar.children).forEach((el, i) => el.setAttribute('aria-pressed', String(i * 20 === start)))
    $('mspan').textContent = `${start}–${Math.min(start + 20, finish)} m`
    $('mleft').disabled = start <= 0
    $('mright').disabled = start + 20 >= finish
  }
}
