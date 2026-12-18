import * as T from 'three'
import { initial } from '../src/core/Types'
import { unlock } from '../src/core/Sound'
import { AnimeCharacter } from '../src/entities/AnimeCharacter'
import { createRoom } from '../src/festival/room'
import type { Activity, Arena } from '../src/festival/Contracts'
const query = new URLSearchParams(location.search),
  renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
renderer.toneMapping = T.ACESFilmicToneMapping
document.body.appendChild(renderer.domElement)
const keys = new Set<string>(),
  taps = new Set<string>(),
  camera = new T.PerspectiveCamera(45, 1, 0.04, 100),
  scene = new T.Scene()
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
}
resize()
window.onresize = resize
window.onkeydown = (e) => {
  unlock()
  keys.add(e.code)
  if (!e.repeat) taps.add(e.code)
}
window.onkeyup = (e) => keys.delete(e.code)
const results: unknown[] = []
const arena: Arena = {
  keys,
  taps,
  camera,
  renderer,
  scene,
  activity: query.get('game') as Activity,
  look: { ...initial, body: query.has('female') ? 'female' : 'male', kitMask: 0 },
  weather: 'clear',
  seed: 123456,
  name: 'Testi',
  hint(s) {
    document.querySelector('#hint')!.textContent = s
  },
  status(t, d, p) {
    document.querySelector('#info')!.textContent = t + ' • ' + d
    if (p !== undefined && !(p >= 0 && p <= 1)) throw Error('progress')
  },
  finish(points, summary, sips) {
    results.push({ points, summary, sips })
  },
  pause() {
    throw Error('unrequested pause')
  },
}
if (['sauna', 'duel'].includes(arena.activity)) await AnimeCharacter.preload(renderer)
const game = createRoom(arena)
function advance(frames = 1, draw = true) {
  for (let i = 0; i < frames; i++) {
    game.update(1 / 60)
    taps.clear()
  }
  if (draw) renderer.render(scene, camera)
}
advance()
Object.assign(window, { advance, results, game, renderer, scene })
if (!query.has('manual')) {
  let last = performance.now()
  renderer.setAnimationLoop(() => {
    const now = performance.now()
    game.update(Math.min(0.05, (now - last) / 1000))
    last = now
    taps.clear()
    renderer.render(scene, camera)
  })
}
