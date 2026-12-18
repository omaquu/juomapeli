import type { Stage } from '../core/Stage'
import { animeAmount } from '../core/AnimeShader'
import { init as initSqueeze, type SqueezeMode, type SqueezeStatus } from '../entities/kit/squeeze/Backend'
import './Graphics.css'

type Settings = {
  quality: Stage['quality']
  cel: number
  ink: boolean
  fps: boolean
  limit: number
  squeeze: SqueezeMode
}
const defaults: Settings = { quality: 'medium', cel: 78, ink: true, fps: false, limit: 0, squeeze: 'auto' }
const squeezeInfo: Record<SqueezeStatus, string> = {
  cpu: 'Laskenta: CPU',
  pending: 'Laskenta: CPU (WebGPU käynnistyy)',
  webgpu: 'Laskenta: WebGPU',
  unavailable: 'Laskenta: CPU (WebGPU ei saatavilla)',
  lost: 'Laskenta: CPU (WebGPU-yhteys katkesi)',
  error: 'Laskenta: CPU (WebGPU-virhe)',
  timeout: 'Laskenta: CPU (WebGPU ei vastannut)',
}
const key = 'kesakisa.video.v1'
function load(): Settings {
  try {
    const v = JSON.parse(localStorage.getItem(key) || '{}')
    return {
      quality: v.quality === 'low' || v.quality === 'high' ? v.quality : 'medium',
      cel: Number.isInteger(v.cel) && v.cel >= 0 && v.cel <= 100 ? v.cel : defaults.cel,
      ink: v.ink !== false,
      fps: v.fps === true,
      limit: [30, 60, 120].includes(v.limit) ? v.limit : 0,
      squeeze: v.squeeze === 'cpu' ? 'cpu' : 'auto',
    }
  } catch {
    return { ...defaults }
  }
}

const panel = `
  <button class="close" aria-label="Sulje asetukset">×</button>
  <small>ASETUKSET</small><h2 id="graphicsTitle">Grafiikka</h2>
  <fieldset><legend>Kuvanlaatu</legend>
    <div class="quality">
      <button data-quality="low">Kevyt</button>
      <button data-quality="medium">Normaali</button>
      <button data-quality="high">Tarkka</button>
    </div>
    <div class="detail" id="qualityInfo"></div>
  </fieldset>
  <label for="animeLevel">Animevarjostus<output for="animeLevel"></output></label>
  <input type="range" id="animeLevel" min="0" max="100" step="1">
  <div class="endpoints detail"><span>Pois</span><span>Voimakas</span></div>
  <label><span>Ääriviivat <kbd>I</kbd></span><input type="checkbox" id="inkEnabled" role="switch"></label>
  <div class="speed">
    <label for="squeezeMode">Asun puristus
      <select id="squeezeMode" aria-describedby="squeezeInfo">
        <option value="auto">WebGPU (auto)</option><option value="cpu">Vain CPU</option>
      </select>
    </label>
    <div class="detail" id="squeezeInfo" role="status"></div>
    <label for="fpsLimit"><span>FPS-raja<span class="detail">Mökki ja esteradat</span></span>
      <select id="fpsLimit"><option value="0">Ei rajaa</option><option value="30">30 FPS</option><option value="60">60 FPS</option><option value="120">120 FPS</option></select>
    </label>
    <label><span>FPS-laskuri <b id="fpsSample"></b></span><input type="checkbox" id="fpsEnabled" role="switch"></label>
  </div>
  <div class="actions"><button id="videoReset">Oletukset</button><button class="gold" id="videoDone">Valmis</button></div>
  <div id="videoWarning" role="status" hidden>Tallennus ei onnistu. Muutokset ovat voimassa tämän pelihetken ajan.</div>`

export class Graphics {
  private prefs = load()
  private dialog = document.createElement('dialog')
  private meter = document.createElement('div')
  private sampling = false
  private squeezeMode?: SqueezeMode
  constructor(private stage: Stage) {
    const d = this.dialog,
      open = document.querySelector<HTMLButtonElement>('#options')!
    d.id = 'graphics'
    d.setAttribute('aria-labelledby', 'graphicsTitle')
    d.innerHTML = panel
    this.meter.id = 'fpsMeter'
    this.meter.textContent = '– FPS'
    document.body.append(d, this.meter)
    open.setAttribute('aria-haspopup', 'dialog')
    open.onclick = () => {
      this.prefs.ink = stage.ink
      d.showModal()
      this.apply(false)
      d.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
      d.scrollTop = 0
    }
    d.querySelectorAll<HTMLButtonElement>('.close, #videoDone').forEach((b) => (b.onclick = () => d.close()))
    d.querySelector<HTMLButtonElement>('#videoReset')!.onclick = () => {
      this.prefs = { ...defaults }
      this.apply()
    }
    d.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach(
      (b) =>
        (b.onclick = () => {
          this.prefs.quality = b.dataset.quality as Settings['quality']
          this.apply()
        }),
    )
    d.oninput = () => {
      this.prefs.cel = +this.input('animeLevel').value
      this.prefs.ink = this.input('inkEnabled').checked
      this.prefs.fps = this.input('fpsEnabled').checked
      this.prefs.limit = +d.querySelector<HTMLSelectElement>('#fpsLimit')!.value
      this.prefs.squeeze = d.querySelector<HTMLSelectElement>('#squeezeMode')!.value === 'cpu' ? 'cpu' : 'auto'
      this.apply()
    }
    d.onkeydown = (e) => e.stopPropagation()
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyI' || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return
      if (
        document.querySelector('dialog[open]') ||
        (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))
      )
        return
      this.prefs.ink = !stage.ink
      this.apply()
    })
    window.addEventListener('resize', () => this.describe())
    this.apply(false)
  }
  private input(id: string) {
    return this.dialog.querySelector<HTMLInputElement>('#' + id)!
  }
  private describe() {
    const { renderer, sunlight } = this.stage,
      { width, height } = renderer.domElement
    this.dialog.querySelector('#qualityInfo')!.textContent =
      `${width} × ${height} px  ·  Varjot ${sunlight.shadow.mapSize.x} px`
  }
  private apply(save = true) {
    const { stage, dialog: d, prefs: v } = this
    if (stage.quality !== v.quality) {
      stage.quality = v.quality
      stage.resize()
    }
    animeAmount.value = v.cel / 100
    stage.ink = v.ink
    stage.limit = v.limit
    this.input('animeLevel').value = String(v.cel)
    this.input('inkEnabled').checked = v.ink
    this.input('fpsEnabled').checked = v.fps
    d.querySelector<HTMLSelectElement>('#fpsLimit')!.value = String(v.limit)
    if (this.squeezeMode !== v.squeeze) {
      this.squeezeMode = v.squeeze
      d.querySelector<HTMLSelectElement>('#squeezeMode')!.value = v.squeeze
      const info = d.querySelector<HTMLElement>('#squeezeInfo')!
      void initSqueeze(v.squeeze, (status) => {
        info.dataset.status = status
        info.textContent = `Piirto: WebGL2 · ${squeezeInfo[status]}`
      })
    }
    d.querySelector('output')!.value = v.cel ? `${v.cel} %` : 'Pois'
    d.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.quality === v.quality)),
    )
    this.describe()
    this.meter.hidden = !v.fps
    if (!this.sampling && (v.fps || d.open)) this.sample()
    if (save) {
      const warning = d.querySelector<HTMLElement>('#videoWarning')!
      try {
        localStorage.setItem(key, JSON.stringify(v))
        warning.hidden = true
      } catch {
        warning.hidden = false
      }
    }
  }
  private sample() {
    this.sampling = true
    const r = this.stage.renderer,
      sample = this.dialog.querySelector('#fpsSample')!
    // One changed render serial per animation callback, not one FPS tick per post pass.
    let last = r.info.render.frame,
      start = performance.now(),
      count = 0
    const update = (now: number) => {
      if (!this.dialog.open && !this.prefs.fps) {
        this.sampling = false
        return
      }
      if (r.info.render.frame !== last) {
        last = r.info.render.frame
        count++
      }
      if (now - start >= 750) {
        const label = now - start > 1800 ? '–' : Math.round((1000 * count) / (now - start))
        this.meter.textContent = sample.textContent = `${label} FPS`
        count = 0
        start = now
      }
      requestAnimationFrame(update)
    }
    requestAnimationFrame(update)
  }
}
