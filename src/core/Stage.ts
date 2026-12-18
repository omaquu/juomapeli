import * as T from 'three'
import { Ink } from './Ink'
import { CabinLight } from './CabinLight'
import type { Weather } from '../festival/Contracts'
import { release } from './Dispose'
import { CabinHub } from '../world/CabinHub'
import { ProceduralTerrain, tickWater } from '../world/ProceduralTerrain'
import { ObstacleBuilder } from '../world/ObstacleBuilder'
import type { Pose, Course } from './Types'
import type { InputManager } from './InputManager'
import { clamp } from './MathUtils'
import { center } from '../world/CheckpointSystem'
export class Stage {
  private bend = 0
  private sideView = 0
  printStep(id:string,pose:Pose){
    this.track?.footstep(id,pose)
  }
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(51, 1, 0.045, 285)
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector('#game')!,
    antialias: false,
    powerPreference: 'high-performance',
  })
  weather: Weather = 'clear'
  quality: 'low' | 'medium' | 'high' = 'medium'
  limit = 0
  private nextFrame = 0
  private foot = new T.Vector3()
  private lights: CabinLight
  get sunlight() {
    return this.lights.sun
  }
  post: Ink
  ink = true
  cabin = new CabinHub()
  home = new ProceduralTerrain()
  track?: ObstacleBuilder
  away?: ProceduralTerrain
  seed = ''
  course?: Course
  target = new T.Vector3()
  ray = new T.Raycaster()
  y = 0
  last = 0
  follow = new T.Vector3()
  snap = true
  constructor() {
    const { scene, renderer: r } = this
    this.lights = new CabinLight(scene, this.cabin.root)
    scene.background = new T.Color('#91d7f4')
    scene.fog = new T.FogExp2('#cfeaf5', 0.009)
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1.01
    r.shadowMap.enabled = true
    r.shadowMap.type = T.PCFShadowMap
    r.info.autoReset = false
    scene.add(this.home.root, this.cabin.root)
    this.post = new Ink(r, scene, this.camera)
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  resize() {
    const { camera, renderer } = this,
      w = innerWidth,
      h = innerHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const low = this.quality === 'low',
      high = this.quality === 'high'
    const scale = low ? 0.8 : high ? Math.min(2, Math.max(1.35, devicePixelRatio)) : Math.min(devicePixelRatio, 1.35)
    renderer.setPixelRatio(Math.min(scale, Math.sqrt(8_500_000 / (w * h))))
    const size = Math.min(renderer.capabilities.maxTextureSize, low ? 1024 : high ? 3072 : 2048)
    const shadow = this.sunlight.shadow
    if (shadow.mapSize.x !== size) {
      shadow.mapSize.set(size, size)
      shadow.map?.dispose()
      shadow.map = null
    }
    this.nextFrame = 0
    renderer.setSize(w, h, false)
    this.post.resize(w, h)
  }
  set(course: Course, hub: boolean, seed: string | number) {
    this.bend=this.sideView=0
    this.course = course
    seed = String(seed)
    this.snap = true
    this.nextFrame = 0
    this.cabin.root.visible = this.home.root.visible = hub
    if (!hub && this.seed !== seed) {
      if (this.track) release(this.track.root)
      if (this.away) release(this.away.root)
      this.track = new ObstacleBuilder(course)
      this.away = new ProceduralTerrain(course)
      this.seed = seed
      this.scene.add(this.track.root, this.away.root)
    }
    if (this.track && this.away) this.track.root.visible = this.away.root.visible = !hub
  }
  pick(x: number, y: number) {
    this.ray.setFromCamera(new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), this.camera)
    return this.cabin.root.visible && this.ray.intersectObject(this.cabin.board, true).length > 0
  }
  view(p: Pose, dt: number, i: InputManager, editing: boolean, close: boolean) {
    const { camera: cam, target: t, follow: a } = this,
      hub = this.cabin.root.visible
    if (editing) this.foot.set(0, 0, 0)
    else this.foot.set(p.x, p.y, p.z)
    const focus = editing ? 0.93 : hub ? 0.99 : 1.04
    t.copy(this.foot)
    t.y += p.down && !editing ? 0.44 : focus
    a.lerp(t, this.snap || editing || this.last !== +editing ? 1 : 1 - Math.exp(-dt * 17))
    this.snap = false
    this.last = +editing
    cam.clearViewOffset()
    cam.fov = editing ? 32 : hub ? 51 : 56
    if (editing) {
      // Frame the actual gap beside (or above) the editor, including compact tablets.
      // Keep camera distance for perspective; change sensor area, not character scale.
      const rect = document.getElementById('editor')?.getBoundingClientRect()
      const bottom = rect?.width ? rect.width > innerWidth * 0.72 : innerWidth <= 610
      const w = bottom ? innerWidth : rect?.left || innerWidth - Math.min(420, innerWidth * 0.5)
      const h = bottom ? rect?.top || innerHeight * 0.51 : innerHeight
      const portrait = close ? 1.61 : 0.94,
        distance = close ? 1.12 : 3.8
      const height = Math.max((close ? 0.65 : 2.19) / h, (close ? 0.57 : 1.31) / w) * innerHeight
      cam.fov = T.MathUtils.radToDeg(2 * Math.atan(height / (2 * distance)))
      cam.position.set(0, portrait + 0.035, distance)
      cam.lookAt(0, portrait, 0)
      cam.setViewOffset(innerWidth, innerHeight, (innerWidth - w) / 2, (innerHeight - h) / 2, innerWidth, innerHeight)
    } else {
      // Look through the turn rather than rotating with each A/D correction.
      const d=-p.z
      const slope=!hub && this.course ? (center(this.course,d+7)-center(this.course,d-1))/8 : 0
      this.bend=T.MathUtils.damp(this.bend,-Math.atan(slope)*.78,5,dt)
      this.sideView=T.MathUtils.damp(this.sideView,p.climbing&&!p.down?1:0,7,dt)
      const angle = i.angle+this.bend+this.sideView*.58,
        dx = Math.sin(angle),
        dz = Math.cos(angle),
        flat = Math.cos(i.pitch)
      let dist = (hub ? 4 : 5.25-1.42*this.sideView) * i.zoom
      if (hub) {
        for (const [v, k, min, max] of [
          [a.x, dx, -4.75, 4.75],
          [a.z, dz, -16, 4.24],
        ])
          if (Math.abs(k) > 0.001) dist = Math.min(dist, Math.max(0.26, ((k > 0 ? max : min) - v) / k))
      }
      cam.position.set(
        a.x + dx * dist * flat,
        a.y + (hub ? 0.94 : 1.92 - .65*this.sideView) + Math.sin(i.pitch) * dist,
        a.z + dz * dist * flat,
      )
      cam.position.y = clamp(cam.position.y, p.y + 0.28, hub ? 2.95 : 10)
      if (!hub && this.course?.boxes.some((b) => b.kind === 'crawl' && Math.abs(a.z - b.z - 2.5) < 6.5))
        cam.position.y = Math.max(cam.position.y, 4.95)
      if (hub) {
        const ray = this.ray.ray
        ray.origin.copy(a)
        ray.direction.copy(cam.position).sub(a).normalize()
        for (const b of this.cabin.boxes) {
          if (b.h < 1.6) continue
          const hit = ray.intersectBox(
            new T.Box3().setFromCenterAndSize(new T.Vector3(b.x, b.y, b.z), new T.Vector3(b.w, b.h, b.d)),
            t,
          )
          if (hit && a.distanceTo(hit) < a.distanceTo(cam.position))
            ray.at(Math.max(0.2, a.distanceTo(hit) - 0.14), cam.position)
        }
      }
      cam.lookAt(a.x - dx * 0.63, a.y + (hub ? 0 : 0.1), a.z - dz * 0.63)
      // Leave a live preview in the free area, especially above a phone's bottom sheet.
      const settings = document.getElementById('graphics') as HTMLDialogElement | null
      if (hub && settings?.open) {
        const rect = settings.getBoundingClientRect(),
          bottom = innerWidth <= 740
        const w = bottom ? innerWidth : rect.left,
          h = bottom ? rect.top : innerHeight
        if (w > 60 && h > 60) {
          cam.lookAt(a)
          const span = Math.max(2.5 / h, 1.65 / w) * innerHeight
          cam.fov = T.MathUtils.radToDeg(2 * Math.atan(span / (2 * cam.position.distanceTo(a))))
          cam.setViewOffset(
            innerWidth,
            innerHeight,
            (innerWidth - w) / 2,
            (innerHeight - h) / 2,
            innerWidth,
            innerHeight,
          )
        }
      }
    }
    cam.updateProjectionMatrix()
    this.lights.update(hub, editing, a, this.foot, this.weather, this.scene.fog as T.FogExp2)
  }
  draw(dt: number, t: number, seconds: number) {
    // Pace only draw submission. Input, worker simulation and peer sync keep ticking.
    if (this.limit) {
      const now = performance.now(),
        step = 1000 / this.limit
      if (now + 0.8 < this.nextFrame) return
      this.nextFrame = (now - this.nextFrame > step ? now : this.nextFrame) + step
    } else this.nextFrame = 0
    this.renderer.info.reset()
    tickWater(t)
    if (this.cabin.root.visible) {
      this.cabin.update(t)
      this.home.update(t)
    } else {
      this.away?.update(t)
      this.track?.update(seconds)
    }
    if (this.ink || this.quality !== 'low') this.post.draw(dt, this.ink)
    else this.renderer.render(this.scene, this.camera)
    return true
  }
}