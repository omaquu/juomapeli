import type { Controls } from './Types'
import { MouseWalk } from './MouseWalk'
export class InputManager {
  readonly walk = new MouseWalk()
  keys = new Set<string>()
  taps = new Set<string>()
  angle = 0
  pitch = 0
  zoom = 1
  rises = 0
  private mouse = 0
  private pointer?: { id: number; x: number; y: number; look: boolean; run: boolean; primary: boolean }
  runner = false
  active = false
  arena = false
  onBoard = () => {}
  onPush = () => {}
  onChat = () => {}
  onClick = (_x: number, _y: number) => {}
  constructor(canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', (e) => {
      if (
        this.editing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return
      if (!this.arena && e.code === 'Enter' && e.target === document.body) {
        this.onChat()
        return
      }
      if (
        e.code === 'Space' &&
        document.activeElement instanceof HTMLButtonElement &&
        document.activeElement.matches(':focus-visible')
      )
        return
      if (!this.active || e.repeat || this.keys.has(e.code)) return
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Escape'].includes(e.code)) this.walk.stop()
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      if (e.code === 'KeyK') this.onBoard()
      if (!this.arena && e.code === 'KeyT') this.onPush()
      if (e.code === 'KeyR') this.rises = Math.min(5, this.rises + 1)
      this.taps.add(e.code)
      this.keys.add(e.code)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => this.clear())
    canvas.onpointerdown = (e) => {
      if (!e.isPrimary || (e.button !== 0 && e.button !== 2)) return
      ;(document.activeElement as HTMLElement)?.blur()
      if (!this.active || this.arena || this.editing) return
      e.preventDefault()
      const primary = e.button === 0
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, look: false, run: this.runner && primary, primary }
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove = (e) => {
      const drag = this.pointer
      if (drag) {
        if (drag.id !== e.pointerId) return
        if (drag.run) {
          drag.x = e.clientX
          return
        }
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y
        if (!drag.look && Math.hypot(dx, dy) < 5) return
        drag.look = true
        drag.x = e.clientX
        drag.y = e.clientY
        this.walk.stop()
        this.angle -= dx * 0.006
        this.pitch = Math.max(-0.62, Math.min(0.94, this.pitch + dy * 0.004))
      } else if (this.active && !this.arena && e.pointerType === 'mouse' && !e.buttons) {
        // Only a free sweep balances, including on the passenger's client.
        this.mouse = Math.max(-1, Math.min(1, this.mouse + e.movementX / 110))
      }
    }
    canvas.onpointerup = (e) => {
      const drag = this.pointer
      if (!drag || drag.id !== e.pointerId) return
      this.pointer = undefined
      if (drag.primary && !drag.run && !drag.look && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5)
        this.onClick(e.clientX, e.clientY)
    }
    canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
      if (this.pointer?.id === e.pointerId) this.pointer = undefined
    }
    canvas.oncontextmenu = (e) => {
      if (!this.arena) e.preventDefault()
    }
    canvas.onwheel = (e) => {
      this.zoom = Math.min(1.45, Math.max(0.5, this.zoom + e.deltaY * 0.0009))
    }
    canvas.ondblclick = () => {
      if (!this.active || this.arena || this.editing) return
      this.angle = this.pitch = 0
      this.zoom = 1
      this.walk.stop()
    }
  }
  get editing() {
    const el = document.activeElement
    return !!document.querySelector('dialog[open]') || !!el?.matches('input, textarea, select') ||
      (el instanceof HTMLElement && el.isContentEditable)
  }
  reset() {
    this.angle = this.pitch = 0
    this.zoom = 1
    this.clear()
  }
  clear() {
    this.pointer = undefined
    this.walk.stop()
    this.rises = 0
    this.mouse = 0
    this.taps.clear()
    this.keys.clear()
  }
  read(race: boolean): Controls {
    const k = (s: string) => this.active && this.keys.has(s),
      tap = (s: string) => this.active && this.taps.has(s)
    let x = +k('KeyD') - +k('KeyA'), z = +k('KeyS') - +k('KeyW')
    if (race && this.active && this.runner && this.pointer?.run) {
      // Hold to run. The centre band goes straight; WASD wins per axis.
      const side = this.pointer.x / innerWidth - .5
      if (!k('KeyA') && !k('KeyD')) x = Math.sign(side) * Math.max(0, Math.min(1, (Math.abs(side) - .04) / .32))
      if (!k('KeyS')) z = -1
    }
    const len = Math.hypot(x, z) || 1
    const a = race ? 0 : this.angle,
      c = Math.cos(a),
      s = Math.sin(a)
    const controls: Controls = {
      x: (x * c + z * s) / len,
      z: (z * c - x * s) / len,
      jump: tap('Space'),
      crawl: k('KeyC'),
      climb: k('KeyE'),
      rise: this.rises > 0,
      balance: +(k('KeyF') || k('ArrowRight')) - +(k('KeyQ') || k('ArrowLeft')),
      sprint:k('ShiftLeft')||k('ShiftRight'),
      boost: tap('ShiftLeft') || tap('ShiftRight') || tap('ArrowUp'),
    }
    if (race && this.active) {
      if (this.mouse) controls.mouse = this.mouse
      for (const key of this.taps) {
        if (key === 'KeyA' || key === 'KeyD' || key === 'KeyW') {
          controls.tap = key.slice(3)
          break
        }
      }
    }
    this.mouse = 0
    if (this.rises) this.rises--
    this.taps.clear()
    return controls
  }
}