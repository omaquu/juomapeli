import { seasons, views, props, type Prop } from './Fields'
import { kinds } from './Library'
import { forecast } from '../festival/Schedule'
import { weather, uses } from './FieldCode'
import { limits } from './Blueprint'

export const $ = <T extends HTMLElement = HTMLButtonElement>(id: string) => document.getElementById(id) as T
export const input = (id: string) => $<HTMLInputElement>(id)
export const markers: Record<Prop, [string, string, string]> = {
  rock: ['Kivi', '#58627b', '◆'],
  tires: ['Renkaat', '#24374b', '◎'],
  log: ['Tukki', '#84422a', '▬'],
  bale: ['Paali', '#a56309', '▧'],
  barrel: ['Tynnyri', '#bd4030', '◉'],
  fence: ['Aita', '#804b6b', '╪'],
}
export const tools = {
  check: '⚑  Välipiste',
  control: '＋ Rasti',
  ...Object.fromEntries(props.map((k) => [k, markers[k][0]])),
  move: 'Siirrä',
  erase: 'Pyyhi',
}
const options = (keys: readonly string[], labels: readonly string[]) =>
  keys.map((v, i) => `<option value="${v}">${labels[i]}</option>`).join('')
export const markup = `<div class="mtop"><h2>Karttapaja</h2><div class="mtools">
 <button id="undoMap" title="Kumoa Ctrl+Z">↶ Kumoa</button><button id="redoMap" aria-label="Tee uudelleen">↷</button>
 <button id="mcopy">Kopioi koodi</button><button id="pinMap" class="gold">Kiinnitä seinälle</button>
 <button id="mx" aria-label="Sulje editori">×</button></div></div>
<div class="mgrid"><section class="mwork">
 <div class="mrow"><select id="muse" aria-label="Karttatyyppi">${options(
   uses,
   uses.map((k) => kinds[k]),
 )}</select>
 <input maxlength="28" id="mname" aria-label="Kartan nimi"><strong id="mtotal"></strong><button id="mnew">Uusi</button></div>
 <div class="mrow" id="mroute"><button id="mpaint">Piirrä linja</button><button id="mmove">Muokkaa</button><button id="mextend">Jatka +20 m</button>
 <div class="mspace"></div><button id="mminus" aria-label="Loitonna">−</button><button id="mplus" aria-label="Lähennä">+</button><button id="mfit">Sovita</button></div>
 <div class="mrow" id="mrange"><button id="mback">← Koko rata</button><strong id="mspan"></strong><button id="mleft" aria-label="Edellinen pala">←</button><button id="mright" aria-label="Seuraava pala">→</button></div>
 <div id="msections" aria-label="Muokkaa 20 metrin palaa"></div>
 <div id="mbends" role="group" aria-label="Muotoile mutka"><strong id="mbendPart"></strong>
 <button id="mbendL">↗ Vasemmalle</button><button id="mbendR">↘ Oikealle</button>
 <button id="mbendS" title="Muotoile kaksi peräkkäistä osaa. Paina uudelleen peilataksesi.">S-mutka</button><button id="mstraight">Oikaise</button></div>
 <p id="mhint"></p>
 <div id="mapCanvas"></div><input type="range" id="mpan" min="0" max="1000" aria-label="Siirry radalla">
 <div id="mpad"><canvas id="mfield" aria-label="Sijoita kartalle"></canvas></div>
 <div id="moverview"><small>LISÄÄ VALITUN OSAN JÄLKEEN</small><div id="mpalette"></div></div>
 <div id="mbrush"></div><div class="mrow"><button id="testMap">Kokeile →</button><span id="mmsg" role="status"></span></div>
</section><aside>
 <div class="msettings"><label>Maisema<select id="mviewType">${options(views, ['Järvi', 'Metsä', 'Tunturi', 'Niitty'])}</select></label>
 <label>Vuodenaika<select id="mseason">${options(seasons, ['Kesä', 'Syksy', 'Talvi', 'Kevät'])}</select></label>
 <label>Sää<select id="mweather">${options(
   weather,
   weather.map((k) => forecast[k]),
 )}</select></label></div>
 <div id="mselected"><small>VALITTU OSA</small><canvas id="mview" aria-label="Valittu este pelissä"></canvas>
 <select id="mlist" aria-label="Valitse osa"></select><div id="mdetail"></div>
 <label for="mgap">Vauhdinotto <output id="gapValue"></output></label><input id="mgap" type="range" min="5" max="26" aria-label="Suoran pituus">
 <label for="mshift">Sivusiirto <output id="shiftValue"></output></label><input id="mshift" type="range" min="-${limits.shift}" max="${limits.shift}" aria-label="Sivusiirto">
 <div class="mrow"><button id="mprev" aria-label="Siirrä aiemmaksi">←</button><button id="mnext" aria-label="Siirrä myöhemmäksi">→</button><button id="mdupe">Monista</button><button id="mdel">Poista</button></div></div>
 <div id="mplaced"><label id="mrlabel">Säde (m)<input id="mradius" type="number" step="0.1"></label><small id="mcounts"></small><div id="mpoints"></div></div>
 <label>Siemen<input id="mseed" type="number" min="1" max="999999"></label>
 <small id="mversion">RATAKOODI</small><textarea id="mcode" maxlength="4096" spellcheck="false" aria-label="Ratakoodi"></textarea><button id="mimport">Tuo koodista</button>
</aside></div>`
