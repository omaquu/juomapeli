import type { PeerNetworkManager } from './PeerNetworkManager'
export class LobbyChat {
  box = document.querySelector<HTMLFormElement>('#chat')!
  field = this.box.querySelector('input')!
  log = this.box.querySelector('ol')!
  button = document.querySelector<HTMLButtonElement>('#talk')!
  constructor(net: PeerNetworkManager, focus: (on: boolean) => void) {
    this.button.onclick = () => this.toggle()
    this.field.onfocus = () => focus(true)
    this.field.onblur = () => focus(false)
    this.box.onsubmit = (e) => {
      e.preventDefault()
      const s = this.field.value.trim()
      if (s) net.text(s)
      this.field.value = ''
      this.field.focus()
    }
    net.onText = (p, s) => {
      const item = document.createElement('li'),
        b = document.createElement('b')
      b.textContent = p.name + '  '
      item.append(b, document.createTextNode(s))
      this.log.append(item)
      while (this.log.children.length > 60) this.log.firstChild?.remove()
      this.log.scrollTop = this.log.scrollHeight
      if (this.box.hidden) this.button.classList.add('dot')
    }
  }
  toggle(on = this.box.hidden) {
    this.box.hidden = !on
    this.button.classList.remove('dot')
    if (on) {
      this.field.focus()
      this.log.scrollTop = this.log.scrollHeight
    } else this.field.blur()
  }
}
