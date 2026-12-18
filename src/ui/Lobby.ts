import { Wall } from '../maps/Wall'
import { animate } from 'animejs'
import { CharacterCreator } from '../customization/CharacterCreator'
import { LobbyChat } from '../network/LobbyChat'
import { home } from '../network/Protocol'
import type { PeerNetworkManager } from '../network/PeerNetworkManager'
import type { InputManager } from '../core/InputManager'
import type { Mode } from '../core/Types'
export const el = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as T
export const dialog = (id: string) => el<HTMLDialogElement>(id)
import {Choose} from '../festival/Choose'
export const names={hub:'Mökki',solo:'Eukonkanto',coop:'Eukonkanto · pari',beer:'Kaljakorin kanto',bags:'Kauppakassikisa',paper:'Paperikassiralli',arena:'Kisat'}
export const show = (id: string) => {
  const d = dialog(id)
  if (d.open) return
  d.showModal()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    animate(d, { opacity: [0, 1], y: [12, 0], duration: 210, ease: 'outQuad' })
}
const field = (s: string) => el<HTMLInputElement>(s)
export class Lobby {
  choose:Choose
  wall:Wall
  chat: LobbyChat
  studio:CharacterCreator
  running=false
  angle = 0
  closeup = false
  get editing() {
    return dialog('editor').open
  }
  constructor(
    public net: PeerNetworkManager,
    public input: InputManager,
  ) {
    this.chat = new LobbyChat(net, (on) => {
      if (on) input.clear()
    })
    input.onChat = () => this.chat.toggle(true)
    const open = (id: string) => {
      input.clear()
      this.chat.toggle(false)
      show(id)
    }
    el('online').onclick = () => open('friends')
    el('dress').onclick = () => {
      this.running=false;el('stride').textContent='Juokse'
      this.angle = 0
      this.closeup = false
      el('zoom').textContent = 'Kasvot'
      this.studio.open()
      open('editor')
    }
    el('stride').onclick=()=>{this.running=!this.running;el('stride').textContent=this.running?'Seiso':'Juokse'}
    const edit=dialog('editor');let drag=false
    edit.onpointerdown=e=>{if(e.target===edit){drag=true;edit.setPointerCapture(e.pointerId)}}
    edit.onpointermove=e=>{if(drag)this.angle+=e.movementX*.01}
    edit.onlostpointercapture=edit.onpointerup=()=>drag=false
    el('rotate').onclick = () => {
      this.angle += Math.PI / 2
    }
    el('zoom').onclick = () => {
      this.closeup = !this.closeup
      el('zoom').textContent = this.closeup ? 'Koko hahmo' : 'Kasvot'
    }
    const save = () => {
      localStorage.setItem('kesakisa', JSON.stringify(net.me.look))
      net.roster()
    }
    this.studio = new CharacterCreator(net.me.look, save, on=>{if(on!==this.closeup)el('zoom').click()})
    document
      .querySelectorAll<HTMLButtonElement>('.close,.closeSave')
      .forEach((b) => (b.onclick = () => b.closest('dialog')!.close()))
    document.querySelectorAll('dialog').forEach(
      (d) =>
        (d.onclose = () => {
          input.clear()
          ;(document.activeElement as HTMLElement)?.blur()
        }),
    )
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.chat.toggle(false)
    })
    input.onBoard = () => {
      if (net.race.mode === 'hub') {
        this.roster()
        open('events')
      }
    }
    this.wall=new Wall(net,input.onBoard)
    this.choose=new Choose(net,()=>this.ids(),()=>this.wall.library.selected)
    el('arcade').onclick=()=>{this.choose.event='slots';this.choose.cup=false;input.onBoard();document.querySelector('[data-mode=slots]')?.scrollIntoView({block:'nearest'})}
    el('board').onclick = input.onBoard
    field('nickname').value = net.me.name
    field('nickname').onchange = () => {
      const v = field('nickname')
      net.me.name = v.value = v.value.trim() || 'Sisu'
      localStorage.setItem('kesanimi', v.value)
      net.roster()
    }
    el('host').onclick = () => net.connect()
    el('join').onclick = () => {
      const code = field('code').value.trim().toUpperCase()
      if (/^[A-Z2-9]{6}$/.test(code)) net.connect(code)
      else el('status').textContent = 'Tarkista kuusimerkkinen huonekoodi.'
    }
    el('leave').onclick = () => net.leave()
    el('return').onclick = el('again').onclick = () => {
      if(this.wall.testing&&net.host){const code=this.wall.testing;this.wall.testing='';net.start(home());this.wall.open();void this.wall.launch(code);return}
      if(net.host&&net.race.meet?.cup&&el('advance').hidden===false&&!confirm('Lopetetaanko olympialaiset kesken?'))return
      if (net.host) net.start(home())
      else net.leave()
    }
    net.changed = () => this.refresh()
    this.refresh()
  }
  ids() {
    return Array.from(document.querySelectorAll<HTMLInputElement>('#roster input:checked'), (v) => v.value)
  }
  validate() {
    this.choose.render()
  }
  roster() {
    const list = el('roster')
    const selected = this.ids()
    list.replaceChildren()
    this.net.people.forEach((p) => {
      const label = document.createElement('label'),
        check = document.createElement('input')
      check.type = 'checkbox'
      check.checked = !selected.length || selected.includes(p.id)
      check.value = p.id
      check.onchange = () => this.validate()
      check.disabled = !this.net.host
      label.append(p.name + (p.id === this.net.me.id ? ' (sinä)' : ''), check)
      list.append(label)
    })
    this.validate()
  }
  refresh() {
    const n = this.net,
      hub = n.race.mode === 'hub'
    el('roomLabel').textContent = n.code || 'Pelikaverit'
    el('count').textContent = String(n.people.size)
    el('status').textContent = n.status
    el('connect').hidden = n.online || n.pending
    el('leave').hidden = !(n.online || n.pending)
    el('guests').replaceChildren()
    n.people.forEach((p) => {
      const row = document.createElement('div')
      row.textContent = p.name + (p.id === n.me.id ? ' · sinä' : '')
      el('guests').append(row)
    })
    el('arcade').hidden=el('maps').hidden=el('dress').hidden = el('board').hidden = !hub
    el('options').hidden=el('online').hidden = !hub
    el('return').hidden = hub
    el('stats').hidden = hub||n.race.mode==='arena'
    el('return').textContent = el('again').textContent = n.host ? 'Mökille' : 'Poistu huoneesta'
    if (dialog('events').open) this.roster()
  }
  close() {
    document.querySelectorAll('dialog[open]').forEach((d) => (d as HTMLDialogElement).close())
    this.chat.toggle(false)
    this.refresh()
  }
}