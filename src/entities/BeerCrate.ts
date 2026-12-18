import * as T from 'three'
import { cel } from '../core/ShaderLibrary'
import { release } from '../core/Dispose'
import { ink } from '../core/Ink'
import { clink, shatter } from '../core/Sound'
import type { Frame } from '../core/Types'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export class BeerCrate {
  root = new T.Group()
  case = new T.Group()
  bottles = new T.InstancedMesh(
    new T.LatheGeometry(
      [
        [0, -0.115],
        [0.038, -0.115],
        [0.042, -0.104],
        [0.042, 0.016],
        [0.021, 0.067],
        [0.017, 0.09],
        [0.019, 0.105],
        [0.019, 0.115],
        [0, 0.115],
      ].map(([x, y]) => new T.Vector2(x, y)),
      12,
    ),
    cel('#80401b', { roughness: 0.17 }),
    24,
  )
  labels = new T.InstancedMesh(new T.CylinderGeometry(0.043, 0.043, 0.074, 12), cel('#ffc845'), 24)
  caps = new T.InstancedMesh(
    new T.CylinderGeometry(0.021, 0.021, 0.015, 10).translate(0, 0.115, 0),
    cel('#e93b20', { metalness: 0.25 }),
    24,
  )
  chips = new T.InstancedMesh(new T.TetrahedronGeometry(0.025), cel('#bc7029', { roughness: 0.08 }), 144)
  bits: { p: T.Vector3; v: T.Vector3; t: number }[] = []
  tmp = new T.Object3D()
  last = Array.from({ length: 24 }, () => new T.Vector3(0, -100, 0))
  broken = 0
  private lastClink = 0
  constructor() {
    const parts = [new T.BoxGeometry(0.67, 0.028, 0.47).translate(0, -0.105, 0)]
    for (const s of [-1, 1]) {
      parts.push(
        new T.BoxGeometry(0.66, 0.154, 0.018).translate(0, -0.02, s * 0.227),
        new T.BoxGeometry(0.018, 0.154, 0.44).translate(s * 0.326, -0.02, 0),
      )
      for (let i = 0; i < 8; i++)
        parts.push(new T.BoxGeometry(0.021, 0.19, 0.021).translate((i - 3.5) * 0.09, -0.01, s * 0.234))
    }
    const frame = new T.Mesh(mergeGeometries(parts), cel('#ce2716'))
    parts.forEach((p) => p.dispose())
    this.case.add(frame)
    for (const s of [-1, 1]) {
      const r = new T.Mesh(new T.BoxGeometry(0.69, 0.038, 0.044), cel('#ffbc2e'))
      r.position.set(0, 0.076, s * 0.225)
      this.case.add(r)
    }
    this.root.add(this.case, this.bottles, this.caps, this.labels, this.chips)
    ink(this.root)
    for (const m of [this.bottles, this.caps, this.labels, this.chips]) {
      m.frustumCulled = false
      m.castShadow = true
      m.count = 0
    }
  }
  update(f: Frame, dt: number) {
    const { pose: p, bottles: b } = f,
      m = this.tmp
    const offset=p.climbing&&!p.down?-.39:.47
    this.case.position.set(
      p.x + Math.sin(p.yaw) * offset,
      p.y + (p.down ? 0.15 : p.climbing ? 1.21 : p.crawl ? 0.33 : 1.04),
      p.z + Math.cos(p.yaw) * offset,
    )
    this.case.rotation.set(p.down ? 0.84 : 0, p.yaw, 0, 'YXZ')
    let n = 0
    for (let i = 0; i < b.length; i += 7) {
      const last = this.last[i / 7]
      if (b[i + 1] < -50) {
        if (last.y > -50)
          for (let k = 0; k < 6; k++)
            this.bits.push({
              p: last.clone(),
              v: new T.Vector3(Math.sin(i + k) * 2.1, 1.2 + k * 0.42, Math.cos(k + i) * 2.1),
              t: 0,
            })
      } else {
        m.position.fromArray(b, i)
        m.quaternion.fromArray(b, i + 3)
        m.updateMatrix()
        for (const mesh of [this.bottles, this.labels, this.caps]) mesh.setMatrixAt(n, m.matrix)
        n++
      }
      last.fromArray(b, i)
    }
    const serial = p.clink ?? 0
    if (p.broken > this.broken) shatter()
    else if (serial > this.lastClink) clink(p.risk)
    this.broken = p.broken
    this.lastClink = serial
    for (const mesh of [this.bottles, this.labels, this.caps]) {
      mesh.count = n
      mesh.instanceMatrix.needsUpdate = true
    }
    this.bits = this.bits.filter((a) => a.t < 0.65)
    this.chips.count = Math.min(this.bits.length, 144)
    this.bits.forEach((a, i) => {
      a.t += dt
      a.v.y -= 12 * dt
      a.p.addScaledVector(a.v, dt)
      m.position.copy(a.p)
      m.rotation.set(a.t * 13, i, a.t * 21)
      m.updateMatrix()
      if (i < 144) this.chips.setMatrixAt(i, m.matrix)
    })
    this.chips.instanceMatrix.needsUpdate = true
  }
  dispose() {
    release(this.root)
  }
}