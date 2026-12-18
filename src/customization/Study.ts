import * as T from 'three'
import { studyCollar } from './StudyCollar'
import { release } from '../core/Dispose'
import './Study.css'
const studies=import.meta.glob<{createPortrait:()=>Promise<T.Group>}>('../entities/base3/index.ts')
export const hasStudy=!!studies['../entities/base3/index.ts']

// A separate, lazy portrait viewer. No second skeleton, effects or WebGL
// resources allocated while playing a race. Never overwrite the player's look.
export async function inspectStudy(){
  if(document.getElementById('portraitStudy'))return
  const modal=document.createElement('dialog');modal.id='portraitStudy'
  modal.setAttribute('aria-labelledby','studyName')
  modal.innerHTML=`<div class="studyHead"><div><small>MALLIKOE · GIRL_BASE_GLB</small><h2 id="studyName">Aava</h2></div><button aria-label="Sulje mallikoe">×</button></div>
  <div class="studyView"><span role="status">Sovitetaan materiaaleja…</span></div>
  <label for="viewStudy">Käännä päätä <input type="range" id="viewStudy" min="-85" max="85" value="0"></label>
  <p>Erillinen mallikoe. Alkuperäisestä tiedostosta puuttuvat luuranko ja animaatiot. Tämä näkymä ei muuta pelihahmoasi.</p>`
  document.body.append(modal)
  const view=modal.querySelector<HTMLDivElement>('.studyView')!,slider=modal.querySelector('input')!
  let engine:T.WebGLRenderer|undefined,resize:ResizeObserver|undefined,obj:T.Group|undefined
  const close=()=>{
    resize?.disconnect()
    if(obj)release(obj)
    engine?.dispose();engine?.forceContextLoss();modal.remove()
  }
  modal.addEventListener('close',close,{once:true})
  modal.querySelector('button')!.onclick=()=>modal.close()
  modal.showModal()
  try{
    const {createPortrait}=await studies['../entities/base3/index.ts']()
    if(!modal.open)return
    const portrait=await createPortrait()
    if(!modal.open){release(portrait);return}
    obj=portrait;portrait.add(studyCollar())
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(26,1,.005,5)
    const sun=new T.DirectionalLight('#fff1df',1.9);sun.position.set(-2,3,3)
    const rim=new T.DirectionalLight('#e4e6ff',1.65);rim.position.set(1,2,-2)
    const pivot=new T.Group();pivot.add(portrait)
    scene.add(pivot,sun,rim,new T.HemisphereLight('#fff5fc','#eddacb',1.32))
    const r=engine=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
    r.setPixelRatio(Math.min(2,devicePixelRatio));view.replaceChildren(r.domElement)
    const draw=()=>{
      const w=view.clientWidth,h=view.clientHeight
      if(!w||!h||!modal.open)return
      r.setSize(w,h,false);camera.aspect=w/h
      pivot.rotation.y=T.MathUtils.degToRad(+slider.value)
      pivot.position.x=.063*Math.sin(pivot.rotation.y)
      camera.position.set(0,0,Math.max(.85,.75/camera.aspect));camera.lookAt(0,-.038,0);camera.updateProjectionMatrix()
      r.render(scene,camera)
    }
    slider.oninput=draw
    view.onpointerdown=e=>view.setPointerCapture(e.pointerId)
    view.onpointermove=e=>{if(view.hasPointerCapture(e.pointerId)){slider.value=String(+slider.value+.32*e.movementX);draw()}}
    resize=new ResizeObserver(draw);resize.observe(view);draw()
  }catch(err){if(modal.open){view.textContent='Muotokuvaa ei voitu avata.';console.error(err)}}
}