import * as T from 'three'
import { createSport } from '../src/festival/sports'
import { initial } from '../src/core/Types'
import type { Activity, Weather, Arena } from '../src/festival/Contracts'
const args = new URLSearchParams(location.search),
  renderer = new T.WebGLRenderer({ antialias: true }),
  camera = new T.PerspectiveCamera(),
  scene = new T.Scene()
renderer.toneMapping = T.ACESFilmicToneMapping
document.body.appendChild(renderer.domElement)
function size() {
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
size()
onresize = size
const keys = new Set<string>(),
  taps = new Set<string>()
const hud = { title: '', detail: '', power: 0, done: [] as { points: number; summary: string }[], frames: 0, paused: false }
onkeydown = (e) => {
  if (!e.repeat) {
    keys.add(e.code)
    taps.add(e.code)
  }
}
onkeyup = (e) => keys.delete(e.code)
onblur = () => {
  keys.clear()
  taps.clear()
}
const el = (s: string) => document.querySelector(s)!
const arena: Arena = {
  keys,
  taps,
  scene,
  camera,
  renderer,
  name: 'Liisa',
  look: initial,
  activity: (args.get('s') || 'pins') as Activity,
  seed: 84,
  weather: (args.get('w') || 'clear') as Weather,
  hint: (text) => (el('footer').textContent = text),
  pause() {
    hud.paused = true
  },
  status(title, detail, power = 0) {
    Object.assign(hud, { title, detail, power })
    el('h2').textContent = title
    el('div').textContent = detail
    ;(el('progress') as HTMLProgressElement).value = power
  },
  finish(points, summary) {
    hud.done.push({ points, summary })
    el('h2').textContent = summary
  },
}
const game = createSport(arena)
let last = performance.now()
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (!hud.paused) {
    game.update(dt)
    taps.clear()
    if (args.has('quick') && !keys.size && !hud.detail.startsWith('Lataa')) for (let i = 0; i < 5; i++) game.update(dt)
  }
  renderer.render(scene, camera)
  hud.frames++
}
renderer.setAnimationLoop(loop)
Object.assign(window, { game, hud, renderer, scene, arena })
