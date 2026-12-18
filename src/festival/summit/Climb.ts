import * as T from 'three'
import { Build, paint } from '../../world/landscape/Build'
import { tone } from '../../core/Sound'
import { clamp } from '../../core/MathUtils'
import type { Arena, ActivityGame } from '../Contracts'
import { limit } from './Rules'
import { climber } from './Climber'
import { Ascent } from './Ascent'
import { valley } from './Valley'

function holds(a:Arena,game:Ascent){
  const b=new Build(), seen=new Set<object>()
  for(const s of game.path){
    s.hands.forEach((v,i)=>{
      if(seen.has(v))return
      seen.add(v)
      const color=s.jump&&i===s.hand?0xffbe24:i?0xfa5946:0x15c3cf
      b.put('puff',0x443d52,v.x,v.y-.042,.044,.33,.15,.17,0,.2)
      b.put('puff',color,v.x,v.y,.085,.29,.145,.16,0,.2,i?.16:-.16)
      b.put('pole',0x423e51,v.x,v.y,.156,.042,.024,.042,Math.PI/2)
      b.put('pole',0xc8d4d7,v.x,v.y,.166,.022,.021,.022,Math.PI/2)
    })
    for(const v of s.feet)if(!seen.has(v)){
      seen.add(v);b.put('pebble',0x675665,v.x,v.y-.064,.081,.235,.127,.204)
      b.put('pebble',0xe8cfa4,v.x,v.y-.036,.09,.181,.07,.19)
    }
  }
  b.finish(a.scene)
  const ring=new T.Mesh(new T.TorusGeometry(.198,.014,7,48),new T.MeshBasicMaterial({color:'#fff5bd'}))
  const cues=['A','D','↑','!'].map(text=>{
    const map=paint(128,128,g=>{
      g.beginPath();g.arc(64,64,59,0,Math.PI*2);g.fillStyle=text==='!'?'#8cffb5':'#ffd444';g.fill()
      g.strokeStyle='#132e46';g.lineWidth=7;g.stroke();g.fillStyle='#132e46';g.font='900 84px Arial';g.textAlign='center';g.fillText(text,64,93)
    })
    const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false,transparent:true}))
    sprite.renderOrder=10;a.scene.add(sprite);return sprite
  })
  a.scene.add(ring)
  return (time:number)=>{
    const i=game.next.hand,p=game.next.hands[i]
    ring.position.set(p.x,p.y,.19);ring.scale.setScalar(1+.076*Math.sin(time*8))
    ring.visible=game.motion!=='top'
    ring.material.color.setHex(game.ready?0x7dffae:game.motion==='flight'?0xff8953:0xfff6bb)
    const index=game.ready?3:game.action==='Space'?2:i
    cues.forEach((c,j)=>{
      c.visible=index===j&&ring.visible
      c.position.set(p.x+(i?.34:-.34),p.y,.22)
      c.scale.setScalar(.3*clamp(.65/a.camera.aspect,1,1.28))
    })
  }
}

export function climb(a:Arena):ActivityGame{
  const game=new Ascent(a.seed),top=game.path[game.last].y+1.79
  const vista=valley(a,top,1.22),actor=climber(a),pulse=holds(a,game),cam=a.camera
  let center=1.29, clock=0, step=0, slips=0
  a.hint('A vasen · D oikea · Keltainen ote: hyppää välilyönnillä ja paina A tai D, kun näkyy !')
  return {update(dt){
    if(game.done)return
    dt=clamp(dt,0,.1);clock+=dt;game.advance(dt,a.taps)
    const p=game.pose()
    if(slips!==game.slips){tone(148,.27);slips=game.slips}
    else if(step<game.step)tone(380+game.step%6*41,.101)
    step=game.step
    actor.move(dt,p.x,p.y,p.z,p.hands,p.feet,p.air,p.fall,p.top?game.t:0)
    pulse(clock)
    center=T.MathUtils.damp(center,p.y+1.33+(game.next.jump&&!p.top?.32:0),8,dt)
    vista.follow(center)
    const scale=Math.max(1,.88/cam.aspect)
    cam.position.set(1.37*scale,center+.94*scale,4.14*scale);cam.lookAt(.15*p.x,center,.14)
    const key=game.next.hand?'D':'A'
    const cue=game.done&&game.success?'Huipulla!':game.motion==='flight'?`${key} · ${game.cue}`:game.cue
    const count=game.wait>0?`Alkuun ${Math.ceil(game.wait)} s`:`${(limit-game.time).toFixed(1)} s jäljellä`
    a.status(cue,`${step}/${game.last} otetta · ${count} · Virheet ${slips}`,step/game.last)
    if(game.done){const r=game.result();a.finish(r.points,r.detail)}
  },dispose(){actor.dispose();vista.dispose()}}
}
