import type { Course,Frame } from '../core/Types'
import { el, show, names, dialog } from './Lobby'
import { finish } from '../core/Sound'
import { BeatHud } from './BeatHud'
import type { PeerNetworkManager } from '../network/PeerNetworkManager'
const time = (t: number) => t.toFixed(2).replace('.', ',') + ' s'
export class RaceHud {
  private beat = new BeatHud()
  private driver = false
  private passenger = false
  private balance = false
  course?:Course
  done = false
  stamp = 0
  previous = ''
  constructor(private net: PeerNetworkManager) {}
  reset() {
    const { mode, ids } = this.net.race
    this.done = false
    this.previous = ''
    this.stamp = 0
    const rider = mode === 'coop' && ids[1] === this.net.me.id,
      spectator = mode !== 'hub' && !ids.includes(this.net.me.id)
    this.beat.hide()
    this.driver = !spectator && !rider && mode !== 'hub' && mode !== 'arena'
    this.passenger = rider
    el('hud').classList.toggle('carryRace', mode !== 'hub' && mode !== 'arena')
    this.balance = rider || (this.driver && (mode !== 'coop' || !this.net.online || ids.length < 2))
    const tips =
      mode === 'hub'
        ? ['Klikkaa lattiaa: kävele', 'Vedä hiirellä: käänny', 'WASD Liiku katseen mukaan', 'Välilyönti Hyppää', 'T Tönäise']
        : spectator
          ? ['Katsomo Seuraa kisaa']
          : rider
            ? ['Hiiri/←→ Tasapaino', '↑ Vauhtia']
            : [
                'WASD Juokse',
                'Hiiri Pidä vasen pohjassa: juokse ja ohjaa ↔',
                'Kamera Vedä oikealla painikkeella',
                'Välilyönti Hyppy',
                'A/D Kiipeä rytmissä',
                'C Ryömi',
                'T Tönäise',
                ...(this.balance ? ['Q/F tai vapaa hiiri: tasapaino', 'Shift Vauhti'] : []),
              ]
    el('help').innerHTML = tips
      .map((t) => '<span><b>' + t.split(' ')[0] + '</b>' + t.slice(t.indexOf(' ')) + '</span>')
      .join('')
    el('mode').textContent = spectator ? 'KATSOMO' : rider ? 'MATKUSTAJA' : names[mode].toUpperCase()
    el('gauge').hidden = mode === 'hub' || mode === 'arena'
    this.beat.balance(0, this.balance, this.driver)
    el('prompt').hidden = true
  }
  private hint(p: Frame['pose']) {
    if (!this.driver && !this.passenger) return ''
    if (p.out) return 'Putosit veteen'
    if (p.finished) return 'Maalissa!'
    if (p.down) {
      if (this.passenger) return 'Odota kantajan nousua'
      return p.getup ? `Nouse! Paina R vielä ${p.getup} ×` : 'Noustaan…'
    }
    if (this.driver && p.beat) return ''
    if (p.remount !== undefined) return 'Takaisin selkään…'
    const road=this.course?.boxes.find(b=>b.terrain && p.z<=b.z+b.d/2+4 && p.z>b.z-b.d/2+1)
    if(road?.terrain==='holes') {
      if(this.driver && Math.abs(p.balance)<.45)return 'Kuoppatie · väistä A/D tai hyppää'
    }else if(road?.terrain){
      const left=road.terrain==='left'
      if(!this.balance)return left?'Tie viettää vasemmalle · ohjaa D':'Tie viettää oikealle · ohjaa A'
      if(Math.abs(p.balance)<.2)return left?'Tie viettää vasemmalle · tasaa F →':'Tie viettää oikealle · tasaa Q ←'
      return p.balance<0?'Vino tie · korjaa oikealle F →':'Vino tie · korjaa vasemmalle Q ←'
    }
    if (this.passenger) {
      if (Math.abs(p.balance) <= .35) return 'Pidä mittari keskellä'
      return p.balance > 0 ? '← Hiiri vasemmalle' : 'Hiiri oikealle →'
    }
    if (p.mud) return 'Mutaa! Pidä suunta suorana'
    const d = -p.z
    const ahead = this.course?.boxes.find(b => {
      const start = -b.z - b.d / 2
      return b.kind === 'climb' && d >= start - 5 && d < start + .5 ||
        b.kind === 'crawl' && d >= start - 4 && d < start + b.d + .3
    })
    if (ahead?.kind === 'climb') {
      if (p.crawl) return 'Vapauta C ennen kiipeämistä'
      return ahead.mountain ? 'Kallio · 7 otetta ja välilyönti' : 'Seinä · A → D → A → välilyönti'
    }
    if (ahead?.kind === 'crawl') return 'Ryömi · pidä C pohjassa'
    if (this.course?.waters?.some(([a,b]) => d > a - 4 && d < b)) return 'Hyppää lautoille · välilyönti'
    if (this.net.race.mode === 'beer' && (p.risk ?? 0) > .54) return 'Pullot heiluvat! Hellitä vauhtia'
    if (Math.abs(p.balance) > .56 && this.balance)
      return p.balance > 0 ? '← Siirrä hiirtä vasemmalle' : 'Siirrä hiirtä oikealle →'
    if (d > .5 && p.speed < .2 && !p.air) return 'Juokse · pidä W tai hiiren vasen painike pohjassa'
    return p.boost > 0 ? 'Vauhtia!' : ''
  }
  update(f: Frame, rows: Map<string, Frame>) {
    const p = f.pose, d = -p.z, m = this.net.race.mode
    if (m === 'hub' || m === 'arena') return
    if (this.driver) this.beat.update(p)
    this.beat.balance(p.balance, this.balance, this.driver)
    const finishAt = this.course?.finish ?? 0
    const message = this.hint(p)
    if (this.previous !== message) {
      this.previous = message
      el('prompt').textContent = message
      el('prompt').hidden = !message
    }
    el('clock').textContent = time(p.time)
    let progress = `${Math.min(finishAt, Math.max(0, Math.floor(d)))} / ${finishAt} m`
    if (m === 'beer') progress += ` · ${24 - p.broken} / 24 ehjänä · ${p.speed.toFixed(1).replace('.', ',')} m/s`
    if (m === 'bags' || m === 'paper') progress += ` · ${12 - p.broken}/12 ostosta`
    if (m === 'paper') progress += ` · Märkä ${Math.round((p.damp ?? 0) * 100)} %`
    el('progress').textContent = progress
    if(this.net.race.meet)return
    if (!this.done && (p.finished || p.out)) {
      this.done = true
      finish()
      el('verdict').textContent = p.out ? 'Peli päättyi' : 'Maalissa!'
      el('resultMode').textContent = names[m]
      el('score').textContent = m === 'beer' ? `Rikkoutuneet kaljat = juotavat shotit: ${p.broken}` : ''
      show('results')
    }
    if (dialog('results').open && performance.now() > this.stamp) {
      this.stamp = performance.now() + 250
      const rank = el('ranking')
      rank.replaceChildren()
      for (const [id, { pose: q }] of [...rows].sort(
        (a, b) => (a[1].pose.finished ? a[1].pose.time : Infinity) - (b[1].pose.finished ? b[1].pose.time : Infinity),
      )) {
        const row = document.createElement('div'),
          b = document.createElement('b')
        b.textContent = q.out ? 'Pudonnut' : q.finished ? time(q.time) : Math.max(0, Math.floor(-q.z)) + ' m'
        row.append(this.net.people.get(id)?.name || 'Kerttu · tekoäly', b)
        rank.append(row)
      }
    }
  }
}