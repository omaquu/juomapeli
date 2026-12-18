import type { Pose } from '../core/Types'
import './BeatHud.css'

export class BeatHud {
  private root = document.createElement('div')
  private key = document.createElement('b')
  private label = document.createElement('strong')
  private feedback = document.createElement('span')
  private sequence = document.createElement('div')
  private combo = document.createElement('span')
  private gauge = document.getElementById('gauge')!
  private direction = document.createElement('strong')

  constructor() {
    const panel = this.root, body = document.createElement('div'), bar = document.createElement('div')
    panel.id = 'raceBeat'
    panel.hidden = true
    panel.setAttribute('role','status')
    bar.className = 'beatTrack'
    bar.setAttribute('aria-hidden','true')
    this.sequence.className = 'beatSequence'
    this.combo.className = 'beatCombo'
    body.append(this.combo, this.label, bar, this.feedback)
    panel.append(this.key, body, this.sequence)
    document.getElementById('hud')!.append(panel)

    const heading = document.createElement('div')
    heading.className = 'balanceTitle'
    heading.append('Tasapaino', this.direction)
    this.gauge.before(heading)
    this.gauge.setAttribute('role','meter')
    this.gauge.setAttribute('aria-label','Tasapaino')
    this.gauge.setAttribute('aria-valuemin','-100')
    this.gauge.setAttribute('aria-valuemax','100')
  }
  hide() {
    this.root.hidden = true
  }
  balance(value: number, local: boolean, driver: boolean) {
    const gauge = this.gauge, lean = Math.abs(value), percent = Math.round(100 * value)
    gauge.style.setProperty('--lean', `${50 + value * 48}%`)
    if (gauge.getAttribute('aria-valuenow') !== String(percent)) gauge.setAttribute('aria-valuenow', String(percent))
    const cue = !local ? driver ? 'Pari tasapainottaa' : 'Katsomo'
      : lean < .2 ? 'Hiiri ↔ ilman painiketta' : value > 0 ? '← Hiiri vasemmalle' : 'Hiiri oikealle →'
    this.text(this.direction, cue)
    const state = lean < .2 ? 'center' : lean > .72 ? 'risk' : 'adjust'
    if (this.direction.dataset.state !== state) this.direction.dataset.state = state
  }
  update(p: Pose) {
    const b = p.beat, panel = this.root, grip = p.climbing
    if (!b || p.down || p.out || p.finished) return this.hide()
    panel.hidden = false
    const ready = Math.abs(b.phase - .5) <= b.window
    const state = b.feedback ? b.combo ? 'hit' : 'miss' : ready ? 'now' : 'wait'
    if (panel.dataset.state !== state) panel.dataset.state = state
    panel.style.setProperty('--beat', `${100*b.phase}%`)
    panel.style.setProperty('--window', `${100*b.window}%`)
    const space = b.key === 'Space'
    this.key.classList.toggle('spaceKey',space)
    this.text(this.key, space ? '' : b.key)
    this.text(this.label, b.label)
    this.text(this.combo, grip ? `${grip.step}/${grip.total}` : `×${b.combo}`)
    const action = b.key === 'W' ? 'Paina uudelleen nyt!' : space ? 'Välilyönti nyt!' : 'Paina nyt!'
    const wait = space ? 'Välilyönti keskellä' : grip ? 'Paina keskellä · S irrottaa' : 'Paina keskellä'
    this.text(this.feedback, b.feedback || (ready ? action : wait))
    this.sequence.hidden = !grip
    if (!grip) return
    if (this.sequence.childElementCount !== grip.total) {
      this.sequence.replaceChildren(...Array.from({ length:grip.total }, (_, i) => {
        const key = document.createElement('span')
        key.textContent = i === grip.total - 1 ? 'Välilyönti' : i % 2 ? 'D' : 'A'
        return key
      }))
    }
    for (const [i, key] of [...this.sequence.children].entries()) {
      const status = i < grip.step ? 'done' : i === grip.step ? 'next' : ''
      if (key.className !== status) key.className = status
    }
  }
  private text(node:HTMLElement, value:string) {
    if (node.textContent !== value) node.textContent = value
  }
}
