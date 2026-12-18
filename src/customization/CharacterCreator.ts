import {hasStudy,inspectStudy} from './Study'
import { choices } from './WardrobeRegistry'
import { initial, type Look, type Emotion, type Pose } from '../core/Types'
import { sanitize, maxShape, labels, shape, dynamics, fitControls, defaults, options, type Option, type Slider, type Color, type Catalog } from './LookData'
const catalog:Catalog=choices
export const safeLook=(source:Partial<Look>|null)=>sanitize(source,catalog)
export function loadLook() {
  try {return safeLook(JSON.parse(localStorage.getItem('kesakisa') || 'null'))}
  catch {return safeLook(initial)}
}
const $=<T extends HTMLElement=HTMLButtonElement>(id:string)=>document.getElementById(id) as T
const tabs=['Vartalo','Kasvot','Hiukset','Asu','Asusteet','Sovitus']
const palette=['#12223e','#396dc1','#148577','#8dc4c8','#f4e9cb','#f9b544','#cf5339','#b6365e','#6e508c','#241b29','#422e2c','#a56039']
const note=(s:string)=>`<p class="panelNote">${s}</p>`
const heading=(s:string)=>`<div class="styleMark">${s}</div>`
const tint=(k:Color,name:string)=>`<input type="color" id="${k}" title="${name}" aria-label="${name}">`
const row=(k:Option,col?:Color)=>`<label for="${k}">${labels[k]}<select id="${k}"></select>${col?tint(col,labels[k]+' – väri'):''}</label>`
const sliders={...shape,...dynamics}
const slider=(k:Slider)=>`<label for="${k}">${sliders[k]}<input id="${k}" type="range" min="${k in dynamics?0:-100}" max="${100*maxShape(k)}" step="1"><output for="${k}"></output></label>`
const wear=(i:number)=>`<button id="wear${i}" class="wear"></button>`
const emotions:Record<Emotion,string>={auto:'Tilanteen mukaan',calm:'Rauhallinen',smile:'Hymy',blush:'Punastus',sad:'Suru',cry:'Itku',panic:'Paniikki',grit:'Irvistys'}
const panels=[
 `<div id="bodyStyles">${heading('Vartalon pikavalinnat')}<div class="stack"><button id="shape100">Kaari · 100</button><button id="shape200">Kaari · 200</button><button id="shapeLegs">Lantio ja jalat</button></div></div>`+
 slider('torso')+slider('chest')+`<details id="chestPair"><summary>Rinta · säädä puolia erikseen</summary>${slider('chestLeft')}${slider('chestRight')}${note('100–160: muoto pyöristyy ja laskeutuu. Yli 160: lisäkoko tulee sivuille ja ylöspäin.')}</details>`+
 ['belly','hips','seat','thigh','calf','biceps','wrist','motion'].map(k=>slider(k as Slider)).join('')+note('Kaksoisnapsauta liukusäädintä palauttaaksesi sen. Jousiliike näkyy parhaiten juostessa.'),
 `<div class="stack" id="faceStyles"><button id="pearlLook">Helmi · hopea</button><button id="emberLook">Ruska · kupari</button></div>`+(hasStudy?'<button id="tryStudy">Aava · katso GLB-mallikoetta →</button>':'')+row('eye','eyeColor')+slider('eyeDepth')+row('makeup','makeupColor')+`<label for="lipColor">Huulet<span></span>${tint('lipColor','Huulten väri')}</label>`+['headSize','faceWidth','faceLength','cheeks','jaw','chinSharpness'].map(k=>slider(k as Slider)).join(''),
 `<div class="stack"><button id="prevCut" aria-label="Edellinen kampaus">←</button><span class="hairCount"></span><button id="nextCut" aria-label="Seuraava kampaus">→</button></div>
 <div class="hairShelf"><input type="search" id="cutQuery" placeholder="Hae nimellä tai numerolla" aria-label="Etsi kampaus"><button id="starCut" title="Suosikki" aria-label="Merkitse suosikiksi">★</button></div>
 <label for="hair"><select id="hair" aria-label="Kampaus"></select></label>
 <div class="stack" id="cutFilter"><button>Kaikki</button><button>Paketti</button><button>Uudet</button><button>Omat ★</button></div>`+slider('hairMotion')+row('hat')+`<label for="hairColor">Hiusväri<span></span>${tint('hairColor','Hiusväri')}</label><div class="palette"></div>`,
 `<button type="button" class="wide" id="pulseKit">Pue Pulssi · koko asu</button>`+heading('Yläosa')+row('outfit','color')+row('pattern','accent')+slider('upperTightness')+heading('Alaosa')+row('bottom','bottomColor')+row('patternBottom','accentBottom')+slider('lowerTightness')+`<div class="stack">${wear(0)}${wear(1)}</div><button id="matchKit" class="wide">Pue yläosaan sopiva alaosa</button>`+note('0 = väljä · 50 = normaali · 100 = kireä'),
 row('footwear','shoeColor')+row('hosiery','legColor')+slider('sockTightness')+row('neckwear')+row('hat')+row('decor'),
 heading('Esikatselu')+`<label>Ilme<select id="emotion"></select></label><label>Pinta<select id="surface"><option value="clear">Kuiva</option><option value="sweat">Hikinen</option><option value="rain">Sade</option><option value="soaked">Vedestä nousu</option><option value="snow">Lumi</option><option value="mud">Muta</option></select></label>`+note('Sade, lumi ja ilme näkyvät vain sovituksessa. Pelissä ne vaihtuvat tilanteen mukaan.')+heading('Omat hahmot')+ [1,2,3].map(i=>`<div class="stack"><span>${i}.</span><button id="save${i}">Tallenna</button><button id="load${i}">Pue</button></div>`).join('')+note('Paikalliset asut tallentuvat selaimeen. Nykyinen hahmosi näkyy myös huoneen muille pelaajille.'),
]
export class CharacterCreator {
  private form=$<HTMLDivElement>('wardrobe')
  private tab=0
  private past:Look[]=[]
  private timer=0
  private filter=0
  private query=''
  private stars=new Set<number>()
  private emotion:Emotion='auto'
  private surface:NonNullable<Pose['surfacePreview']>='clear'
  private before?:Look
  private pending?:Partial<Look>
  constructor(private look:Look,private save:()=>void,private zoom:(on:boolean)=>void){
    try{this.stars=new Set(JSON.parse(localStorage.getItem('kesakisa.cuts')||'[]'))}catch{}
    const strip=document.querySelector('.studioTabs')!
    tabs.forEach((s,i)=>{
      const b=document.createElement('button');b.textContent=s;b.id='tab'+i
      b.onclick=()=>{this.flush();this.show(i);if(i!==5)this.zoom(i===1||i===2)};strip.append(b)
    })
    $('body').onchange=e=>{
      const body=(e.target as HTMLSelectElement).value as Look['body']
      this.commit({body,hair:this.look.hair===defaults[this.look.body]?defaults[body]:this.look.hair})
    }
    $('random').onclick=()=>{
      const patch:Partial<Look>={kitMask:3}
      for(const k of options)patch[k]=Math.floor(Math.random()*catalog[k].length)
      this.commit(patch)
    }
    $('resetStyle').onclick=()=>this.commit(safeLook({body:this.look.body}))
    $('undo').onclick=()=>{this.flush();const prev=this.past.pop();if(prev){Object.assign(this.look,prev);this.refresh();this.save()}}
    this.form.oninput=e=>{
      const el=e.target as HTMLInputElement
      if(el.id==='cutQuery'){this.query=el.value;this.cuts();return}
      if(el.type!=='range'&&el.type!=='color')return
      this.before??={...this.look}
      if(el.type==='range')el.nextElementSibling!.textContent=el.value
      this.pending={...this.pending,[el.id]:el.type==='range'?+el.value/100:el.value}
      if(el.type==='range' && (this.tab===1 || el.id==='motion' || el.id==='hairMotion')){this.apply();return}
      clearTimeout(this.timer);this.timer=window.setTimeout(()=>this.apply(),95)
    }
    this.form.onchange=e=>{
      const el=e.target as HTMLInputElement
      if(el.id==='emotion'){this.emotion=el.value as Emotion;this.zoom(true);return}
      if(el.id==='surface'){this.surface=el.value as typeof this.surface;if(el.value==='mud')this.zoom(false);return}
      if(el.type==='range'||el.type==='color'){this.flush();this.refresh();return}
      if(el.id==='cutQuery')return
      const mask=(this.look.kitMask??3)|(el.id==='outfit'?1:el.id==='bottom'?2:0)
      this.commit({[el.id]:+el.value,kitMask:mask})
    }
    this.form.ondblclick=e=>{
      const el=e.target as HTMLInputElement
      if(el.type==='range')this.commit({[el.id]:el.id in fitControls?.5:el.id in dynamics?.65:0})
    }
    $('editor').addEventListener('close',()=>this.flush())
    this.show(0)
  }
  open(){this.emotion='auto';this.surface='clear';this.show(0)}
  preview():Partial<Pose>{
    const s=this.surface
    return {emotion:this.emotion,surfacePreview:s,weather:s==='snow'?'snow':s==='rain'?'rain':'clear',soaked:s==='soaked',mud:s==='mud',crawl:s==='mud'}
  }
  private remember(old:Look){this.past.push(old);if(this.past.length>32)this.past.shift()}
  private apply(){if(this.pending){Object.assign(this.look,safeLook({...this.look,...this.pending}));this.pending=undefined}}
  private flush(){clearTimeout(this.timer);this.apply();if(this.before){this.remember(this.before);this.before=undefined;this.save()}}
  private commit(patch:Partial<Look>){
    this.flush();this.remember({...this.look});Object.assign(this.look,safeLook({...this.look,...patch}));this.refresh();this.save()
  }
  private show(i:number){
    this.tab=i;tabs.forEach((_,n)=>$('tab'+n).setAttribute('aria-pressed',String(n===i)))
    const f=this.form;f.innerHTML=panels[i];f.scrollTop=0
    for(const k of options){const s=$<HTMLSelectElement>(k);if(k!=='hair'&&s&&f.contains(s))catalog[k].forEach((v,n)=>s.add(new Option(v,String(n))))}
    if(i===0){
      for (const n of [1,2]) $('shape'+n*100).onclick=()=>{
        this.commit({chest:1,chestLeft:n,chestRight:n})
        $<HTMLDetailsElement>('chestPair').open=true
      }
      $('shapeLegs').onclick=()=>this.commit({hips:1,thigh:.85,calf:.35})
    }
    if(i===1){
      if(hasStudy)$('tryStudy').onclick=()=>void inspectStudy()
      // Optional portraits, not body replacements. Keep proportions, kit and history.
      $('pearlLook').onclick=()=>this.commit({headSize:-.4,faceWidth:-.22,faceLength:.35,chinSharpness:-.15,cheeks:-.16,jaw:.1,eye:0,eyeColor:'#ca427d',eyeDepth:.87,makeup:1,makeupColor:'#ac456b',lipColor:'#bf4964',hair:151,hairColor:'#b8accb',hat:0})
      $('emberLook').onclick=()=>this.commit({headSize:-.62,faceWidth:-.1,faceLength:.48,chinSharpness:.15,cheeks:-.12,jaw:.1,eye:1,eyeColor:'#38877c',eyeDepth:.84,makeup:2,makeupColor:'#744048',lipColor:'#ac4651',hair:27,hairColor:'#9b5039',hat:0})
    }
    if(i===2){
      $<HTMLInputElement>('cutQuery').value=this.query
      $('starCut').onclick=()=>{const n=this.look.hair;if(this.stars.has(n))this.stars.delete(n);else this.stars.add(n);localStorage.setItem('kesakisa.cuts',JSON.stringify([...this.stars]));this.cuts()}
      for(const color of palette){const b=document.createElement('button');b.title=color;b.setAttribute('aria-label','Hiukset '+color);b.style.background=color;b.onclick=()=>this.commit({hairColor:color});f.querySelector('.palette')!.append(b)}
      this.filters().forEach((b,n)=>b.onclick=()=>{this.filter=n;this.cuts()})
    }
    if(i===3)for(const j of [0,1])$('wear'+j).onclick=()=>this.commit({kitMask:(this.look.kitMask??3)^(1<<j)})
    if(i===3)$('pulseKit').onclick=()=>this.commit({kitMask:3,outfit:12,bottom:12,pattern:0,patternBottom:0,color:'#211c28',bottomColor:'#211c28',accent:'#fa5496',accentBottom:'#fa5496',footwear:6,shoeColor:'#211c28',hosiery:10,legColor:'#211c28',neckwear:2})
    if(i===3)$('matchKit').onclick=()=>this.commit({kitMask:3,bottom:this.look.outfit,bottomColor:this.look.color,accentBottom:this.look.accent,patternBottom:this.look.pattern})
    if(i===5){
      for(const [key,text] of Object.entries(emotions))$<HTMLSelectElement>('emotion').add(new Option(text,key))
      for(const n of [1,2,3]){
        const key='kesakisa.slot.'+n
        $('save'+n).onclick=()=>{if(!localStorage.getItem(key)||confirm('Korvataanko hahmo '+n+'?')){localStorage.setItem(key,JSON.stringify(this.look));this.refresh()}}
        $('load'+n).onclick=()=>{try{this.commit(safeLook(JSON.parse(localStorage.getItem(key)!)))}catch{$('load'+n).disabled=true}}
      }
    }
    this.refresh()
  }
  private filters(){return this.form.querySelectorAll<HTMLButtonElement>('#cutFilter button')}
  private cuts(){
    const {hair}=this.look,s=$<HTMLSelectElement>('hair'),q=this.query.toLowerCase().trim()
    const list=catalog.hair.map((name,n)=>({name,n})).filter(({n,name})=>(!this.filter||(this.filter===1?n<105:this.filter===2?n>=105:this.stars.has(n)))&&(name.toLowerCase().includes(q)||String(n+1)===q))
    this.filters().forEach((b,i)=>b.setAttribute('aria-pressed',String(this.filter===i)))
    s.replaceChildren();for(const {n,name} of list)s.add(new Option(`${n+1}. ${name.replace('Muunnelma · ','✦ ')}`,String(n)))
    s.value=String(hair);s.disabled=!list.length
    if(s.selectedIndex<0){const placeholder=new Option(list.length?'Valitse kampaus':'Ei osumia','',true,true);placeholder.disabled=true;s.add(placeholder,0)}
    this.form.querySelector('.hairCount')!.textContent=list.length?(s.value?`${list.findIndex(x=>x.n===hair)+1} / ${list.length}`:`${list.length} kpl`):'Ei osumia'
    $('starCut').setAttribute('aria-pressed',String(this.stars.has(hair)))
    for(const [k,d] of [['prevCut',-1],['nextCut',1]] as const){
      $(k).disabled=!list.length
      $(k).onclick=()=>{const cur=list.findIndex(x=>x.n===hair);this.commit({hair:list[(cur<0?(d<0?list.length-1:0):(cur+d+list.length)%list.length)].n})}
    }
    this.form.querySelectorAll('button[title^="#"]').forEach(b=>b.setAttribute('aria-pressed',String(b.getAttribute('title')===this.look.hairColor)))
  }
  private refresh(){
    if(this.tab===0){
      $('chestPair').hidden=$('bodyStyles').hidden=this.look.body!=='female'
      $('shapeLegs').setAttribute('aria-pressed',String(this.look.hips===1&&this.look.thigh===.85&&this.look.calf===.35))
      for(const n of [1,2]) $('shape'+n*100).setAttribute('aria-pressed',String(this.look.chest===1&&this.look.chestLeft===n&&this.look.chestRight===n))
    }
    $<HTMLSelectElement>('body').value=this.look.body;$('undo').disabled=!this.past.length
    for(const el of this.form.querySelectorAll<HTMLInputElement|HTMLSelectElement>('select,input')){
      if(el.id==='cutQuery')continue
      const v=this.look[el.id as keyof Look]
      if(el.type==='range'){el.value=String(Math.round(Number(v)*100));el.nextElementSibling!.textContent=el.value}
      else el.value=String(el.id==='emotion'?this.emotion:el.id==='surface'?this.surface:v)
    }
    if(this.tab===2)this.cuts()
    if(this.tab===4)$<HTMLInputElement>('sockTightness').disabled=this.look.hosiery===9
    if(this.tab===3){
      $<HTMLInputElement>('upperTightness').disabled=!((this.look.kitMask??3)&1)
      $<HTMLInputElement>('lowerTightness').disabled=!((this.look.kitMask??3)&2)
    }
    if(this.tab===3)for(const n of [0,1]){const on=!!((this.look.kitMask??3)&(1<<n));$('wear'+n).textContent=(on?'Riisu ':'Pue ')+(n?'alaosa':'yläosa');$('wear'+n).setAttribute('aria-pressed',String(on))}
    if(this.tab===5)for(const n of [1,2,3]){const b=$('load'+n);b.disabled=!localStorage.getItem('kesakisa.slot.'+n);b.textContent=b.disabled?'Tyhjä':'Pue'}
  }
}