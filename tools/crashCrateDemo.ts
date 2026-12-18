import * as T from 'three'
import { createCrate } from '../src/festival/crashCrate'
import { initial } from '../src/core/Types'
import { release } from '../src/core/Dispose'
import { unlock } from '../src/core/Sound'
import { DerbyChannel } from '../src/network/DerbyChannel'
import type { Arena } from '../src/festival/Contracts'

const params = new URLSearchParams(location.search),
  index = Number(params.get('peer') ?? -1)
const keys = new Set<string>(),
  taps = new Set<string>(),
  players = ['Aino', 'Viljo'].map((name, i) => ({ name, id: 'p' + i, look: initial }))
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(49, innerWidth / innerHeight, 0.025, 300)
const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: false })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.toneMapping = T.ACESFilmicToneMapping
function resize() {
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight)
}
resize()
addEventListener('resize', resize)
addEventListener('keydown', (e) => {
  keys.add(e.code)
  taps.add(e.code)
  unlock()
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => keys.clear())
const qa = { results: [] as any[], frames: [] as number[][], keys: [] as number[], sent: 0, finish: 0 }
const $ = (s: string) => document.querySelector<HTMLElement>(s)!
const net = {
  people: new Map(players.map((p) => [p.id, p])),
  me: players[Math.max(0, index)],
  race: { mode: 'arena', meet: { event: 'crate' }, ids: players.map((p) => p.id) },
  signal(v: any) {
    if (v.keys !== undefined) qa.keys.push(v.keys)
    if (v.scores) qa.sent++
    ;(window as any).relay({ id: this.me.id, v })
  },
}
const link = index < 0 ? undefined : new DerbyChannel(net as any, (scores) => qa.results.push(scores))
if (link) {
  const publish = link.publish.bind(link)
  link.publish = (s) => {
    qa.frames.push(s)
    publish(s)
  }
}
const a: Arena = {
  keys,
  taps,
  scene,
  camera,
  renderer,
  link,
  name: net.me.name,
  activity: 'crate',
  weather: 'clear',
  seed: 42,
  look: initial,
  field: params.has('custom')
    ? {
        use: 'crate',
        radius: 13,
        dots: [
          { kind: 'rock', x: -4, z: -3 },
          { kind: 'bale', x: 4, z: -3 },
          { kind: 'log', x: -4, z: 3 },
          { kind: 'fence', x: 0, z: 0 },
          { kind: 'tires', x: 4, z: 3 },
          { kind: 'barrel', x: -5, z: 0 },
        ],
      }
    : undefined,
  status(t, d, p) {
    $('strong').textContent = t
    $('div').textContent = d
    document.querySelector('progress')!.value = p ?? 0
  },
  hint(t) {
    $('aside').textContent = t
  },
  pause() {},
  finish(points, detail) {
    qa.finish++
    qa.results.push([{ points, detail }])
    $('strong').textContent = detail
  },
}
const {AnimeCharacter}=await import('../src/entities/AnimeCharacter')
await AnimeCharacter.preload(renderer)
const game = createCrate(a)
let prev = performance.now()
renderer.setAnimationLoop(() => {
  const now = performance.now()
  game.update(Math.min(0.1, (now - prev) / 1000))
  prev = now
  taps.clear()
  renderer.render(scene, camera)
})
Object.assign(window, {
  qa,
  scene,
  camera,
  renderer,
  game,
  link,
  closeGame() {
    renderer.setAnimationLoop(null)
    game.dispose()
    release(scene)
    renderer.dispose()
  },
})
