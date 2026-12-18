import { disciplines, forecast, type Sport } from '../festival/Schedule'
import type { Race } from '../network/Protocol'
import './RaceCover.css'

// One full composited frame before map construction or synchronously evaluating a chunk.
// A backgrounded tab still has to enter its heat and receive multiplayer packets.
export function paintFirst() {
  return new Promise<void>(resolve => {
    let id = 0
    const timer = setTimeout(()=>{cancelAnimationFrame(id); resolve()},180)
    id=requestAnimationFrame(()=>{id=requestAnimationFrame(()=>{clearTimeout(timer);resolve()})})
  })
}
export class RaceCover {
  private root=document.createElement('section')
  private phase:HTMLElement
  private epoch=0
  private watchdog=0
  get visible(){return !this.root.hidden}
  constructor(back:()=>void){
    const e=this.root
    e.hidden=true;e.id='raceCover';e.setAttribute('role','status');e.setAttribute('aria-live','polite')
    e.innerHTML=`<div class="rcView" aria-hidden="true"><div class="rcSun"></div>
      <svg viewBox="0 0 1200 270" preserveAspectRatio="none"><path fill="#216573" d="M0 70L82 44 227 131 385 65 486 109 555 107 760 22 816 52 900 39 1060 117 1200 62V270H0Z"/>
      <path fill="#124854" d="M0 120Q160 70 385 150T860 124T1200 112V270H0Z"/>
      <path fill="#0e3346" d="M0 130Q180 194 365 184T780 199T1200 142V270H0Z"/></svg>
      <div class="rcTrees"></div></div><div class="rcText"><small></small><strong></strong><div class="rcLine"></div><span></span><button hidden>Mökille</button></div>`
    this.phase=e.querySelector('span')!
    e.querySelector('button')!.onclick=back
    document.body.append(e)
  }
  begin(r:Race){
    this.end()
    const e=this.root,m=r.meet,sport=m?.event??r.mode as Sport
    e.querySelector('small')!.textContent='KESÄOLYMPIALAISET'+(m?'  /  '+forecast[m.weather].toUpperCase():'')
    e.querySelector('strong')!.textContent=disciplines[sport]?.[0]??'Kilpailu'
    this.phase.textContent=r.mode==='arena'?'Valmistellaan kilpailupaikkaa…':'Rakennetaan rataa…'
    e.querySelector('button')!.hidden=true
    e.hidden=false
    this.watchdog=window.setTimeout(()=>this.fail('Lataus kestää tavallista kauemmin.'),12000)
    return this.epoch
  }
  prepared(){if(this.visible)this.phase.textContent='Valmistellaan lähtöä…'}
  current(id:number){return id===this.epoch}
  fail(message='Lataus epäonnistui. Palaa mökille ja yritä uudelleen.'){
    clearTimeout(this.watchdog);this.phase.textContent=message;this.root.querySelector('button')!.hidden=false
  }
  end(){this.epoch++;clearTimeout(this.watchdog);this.root.hidden=true}
}