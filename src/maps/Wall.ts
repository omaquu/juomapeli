import { Library, house, Draft, blank, summary } from './Library'
import { decode, encode, catalog, limits } from './Blueprint'
import { round, forecast } from '../festival/Schedule'
import type { PeerNetworkManager } from '../network/PeerNetworkManager'
import type { Editor } from './Editor'
import './wall.css'
const $ = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as T
const input = (id: string) => $<HTMLInputElement>(id)
export class Wall {
  library = new Library()
  editor?: Editor
  d = document.createElement('dialog')
  testing = ''
  private last = ''
  constructor(
    private net: PeerNetworkManager,
    private board: () => void,
  ) {
    this.d.id = 'wall'
    this.d.innerHTML = `<button class="close" id="wx" aria-label="Sulje">×</button><small>MÖKIN PIIRTOSEINÄ</small><h2>Ratakartat</h2>
   <div id="wpins"></div><div class="row"><button id="wedit">Muokkaa kopiota</button><button id="wresume">Jatka luonnosta</button><button id="wnew">+ Uusi kartta</button></div>
   <div id="wimport"><input type="text" spellcheck="false" maxlength="4096" autocomplete="off" id="wcode" placeholder="Liitä K2- tai K3-koodi tähän" aria-label="Ratakoodi"><button id="wadd">Lisää seinälle</button></div>
   <p role="status" id="wmsg"></p><button class="gold wide" id="wplay">Valitse ja avaa kisataulu →</button>`
    document.body.append(this.d)
    const l = this.library
    l.changed = () => this.refresh()
    l.post = (code) => net.share(code)
    net.onMap = (code) => l.receive(code)
    $('wx').onclick = () => this.d.close()
    $('wplay').onclick = () => {
      this.d.close()
      dispatchEvent(new CustomEvent('map-use', { detail: l.plan.use ?? 'track' }))
      this.board()
    }
    $('wadd').onclick = () => {
      try {
        l.pin(decode(input('wcode').value.trim()))
        input('wcode').value = ''
        this.say(net.online ? 'Lisätty ja jaettu huoneeseen' : 'Lisätty seinälle')
      } catch {
        this.say('Tarkista K2- tai K3-koodi. Karttaa ei muutettu.')
      }
    }
    $('wedit').onclick = () => this.launch(l.selected)
    $('wnew').onclick = () => this.launch(encode(blank()), false, true)
    $('wresume').onclick = () => this.launch(l.selected, true)
    $('maps').onclick = () => this.open()
    $('selectMap').onclick = () => {
      $<HTMLDialogElement>('events').close()
      this.open()
    }
    input('seed').onchange = () => {
      const v = +input('seed').value
      if (v >= 1 && v <= 999999 && Number.isInteger(v)) {
        const plan = l.plan
        plan.seed = v
        l.choose(encode(plan))
      }
    }
    this.refresh()
  }
  say(text: string) {
    $('wmsg').textContent = text
  }
  open() {
    this.refresh()
    this.say(
      this.net.online
        ? 'Kiinnitetty kartta jaetaan huoneeseen. Isäntä valitsee kartan.'
        : 'Omat karttasi tallentuvat tähän selaimeen. Voit jakaa ne koodina.',
    )
    this.d.showModal()
  }
  async launch(code: string, restore = false, draw = false) {
    const { Editor } = await import('./Editor')
    if (!this.d.open) return
    this.editor ??= new Editor(this.library, (action, test) => {
      if (!this.net.race || this.net.race.mode !== 'hub') return
      if (action === 'play' && test) {
        const p = decode(test),
          ids = [this.net.me.id],
          event = !p.use || p.use === 'track' ? 'solo' : p.use
        this.testing = test
        this.net.start(
          round(
            { mode: 'hub', ids, round: 0, eliminate: false, seed: p.seed, map: test },
            { event, entrants: ids, totals: [0], done: [], start: 0, cup: false, drink: false, weather: p.weather ?? 'clear' },
          ),
        )
        return
      }
      this.open()
      if (action === 'wall')
        this.say(this.net.online ? 'Kartta kiinnitetty ja jaettu huoneeseen' : 'Kartta kiinnitetty • valitse se kisataululle')
    })
    this.d.close()
    this.editor.open(code, restore, this.net.host, draw)
  }
  refresh() {
    const l = this.library,
      s = l.plan
    input('seed').value = String(s.seed)
    if (this.last !== l.selected) {
      this.last = l.selected
      input('weather').value = s.weather ?? 'clear'
    }
    $('mapTitle').textContent = s.name + ' · ' + summary(s)
    $('selectMap').textContent = 'Vaihda karttaa  ›'
    $('wresume').hidden = !localStorage.getItem(Draft.key)
    const wall = $('wpins')
    wall.replaceChildren()
    for (const code of l.all) {
      const p = decode(code),
        card = document.createElement('article'),
        btn = document.createElement('button')
      btn.className = 'pin'
      const selected = code === l.selected
      btn.setAttribute('aria-pressed', String(selected))
      const strip = document.createElement('div')
      strip.className = 'strip'
      for (const part of p.parts) {
        const bar = document.createElement('i')
        bar.style.background = catalog[part.kind].color
        bar.style.flex = String(part.gap + catalog[part.kind].size)
        bar.style.transform = 'translateY(' + part.offset * 10 / limits.shift + 'px)'
        strip.append(bar)
      }
      if (p.use && p.use !== 'track') {
        strip.textContent =
          (p.use === 'hunt' ? `${p.controls?.length ?? 0} rastia` : `${p.dots?.length ?? 0} estettä`) +
          ' · ' +
          forecast[p.weather ?? 'clear']
      }
      const title = document.createElement('strong')
      title.textContent = p.name
      const meta = document.createElement('span')
      meta.textContent = summary(p) + ' · ' + (house.includes(code) ? 'Vakio' : l.codes.includes(code) ? 'Oma' : 'Jaettu')
      btn.append(title, strip, meta)
      btn.onclick = () => {
        l.choose(code)
        this.say('Valittu: ' + p.name)
      }
      card.append(btn)
      function action(label: string, fn: () => void) {
        const b = document.createElement('button')
        b.textContent = label
        b.onclick = fn
        card.append(b)
      }
      action('Kopioi', async () => {
        try {
          await navigator.clipboard.writeText(code)
          this.say('Koodi kopioitu • ' + p.name)
        } catch {
          input('wcode').value = code
          input('wcode').select()
          this.say('Kopioi painamalla Ctrl+C')
        }
      })
      if (this.net.online)
        action('Jaa', () => {
          this.net.share(code)
          this.say('Lähetetty huoneeseen')
        })
      if (l.codes.includes(code))
        action('Poista', () => {
          if (confirm('Poistetaanko oma tallenne?')) l.forget(code)
        })
      else if (!house.includes(code)) action('Tallenna', () => l.pin(p))
      wall.append(card)
    }
  }
}
