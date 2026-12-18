import R from '@dimforge/rapier3d-compat'
import { seeded } from '../../core/MathUtils'
import { type Setup, Out, Head, Hz, direction, moves, row, submerged, limit, warmup, radiusAt, seats, size } from './Rules'
import { Tray, type Glass } from './Tray'
import { neutral } from './Bot'

export class Simulation {
  world = new R.World({ x: 0, y: -18, z: 0 })
  private queue = new R.EventQueue(true)
  private floor: R.Collider
  private props: R.Collider[]
  private lookup = new Map<number, Glass>()
  private nextSound = 0
  private counts = { clinks: 0, hits: 0, breaks: 0 }
  trays: Tray[] = []
  tick = -warmup
  radius: number
  active: number
  done = false
  constructor(readonly setup: Setup) {
    const { radius, dots, seed } = setup,
      rand = seeded(seed)
    this.world.timestep = 1 / Hz
    this.radius = radius
    this.active = seats(setup)
    const solid = (desc: R.ColliderDesc) => this.world.createCollider(desc.setCollisionGroups(0x10001).setFriction(0.05))
    this.floor = solid(R.ColliderDesc.cylinder(0.65, radius).setTranslation(0, -0.65, 0))
    this.props = dots.map((d) => {
      const [w, h, l] = size[d.kind],
        round = d.kind === 'tires' || d.kind === 'barrel'
      return solid(
        (round ? R.ColliderDesc.cylinder(h / 2, w / 2) : R.ColliderDesc.cuboid(w / 2, h / 2, l / 2))
          .setTranslation(d.x, h / 2, d.z)
          .setRestitution(d.kind === 'tires' ? 0.86 : 0.22),
      )
    })
    for (let i = 0; i < this.active; i++) {
      const a = (i * Math.PI * 2) / this.active,
        x = Math.sin(a),
        z = Math.cos(a)
      // A long prop on the 60% line can meet a corner at minimum radius.
      let distance = radius * 0.78
      for (const d of dots) {
        const [w, , l] = size[d.kind]
        if (Math.abs(x * distance - d.x) < w / 2 + 1.23 && Math.abs(z * distance - d.z) < l / 2 + 0.87) distance = radius - 1.5
      }
      this.trays.push(new Tray(this.world, x * distance, z * distance, rand, this.lookup))
    }
  }
  step(masks: number[]) {
    if (this.done) return
    this.tick++
    const { tick, setup, trays } = this,
      { weather, humans } = setup
    const r = radiusAt(setup.radius, tick)
    if (this.radius !== r) {
      this.radius = r
      this.floor.setRadius(r)
      this.props.forEach((c, i) => {
        if (c.isEnabled() && submerged(setup.dots[i], r)) c.setEnabled(false)
      })
    }
    const grip = weather === 'snow' ? 0.65 : weather === 'rain' || weather === 'storm' ? 0.82 : 1
    const wind = weather === 'wind' || weather === 'storm' ? 0.055 * Math.sin(tick / 63) : 0
    trays.forEach((c, i) => {
      if (c.out) return
      const mask = masks[i] ?? 0
      if (i < humans && mask === -1) {
        c.retire(Out.Left, tick)
        return
      }
      const input =
        tick <= 0
          ? neutral()
          : i >= humans
            ? c.bot.steer(tick, c, trays, r, setup.dots)
            : {
                ...direction(mask),
                dash: !!(mask & moves.dash),
                brake: !!(mask & moves.brake),
              }
      c.drive(input, grip, tick > 0 ? wind : 0)
    })
    this.world.step(this.queue)
    this.queue.drainContactForceEvents((e) => {
      const force = e.totalForceMagnitude()
      const a = this.lookup.get(e.collider1()),
        b = this.lookup.get(e.collider2())
      if (a) a.force = Math.max(force, a.force)
      if (b) b.force = Math.max(force, b.force)
      if (tick >= this.nextSound && force > 39) {
        this.nextSound = tick + 9
        this.counts.clinks++
      }
    })
    for (const c of trays) c.resolve(r, tick, this.counts)
    this.active = trays.filter((c) => !c.out).length
    this.done = this.active <= 1 || tick >= limit || trays.slice(0, humans).every((c) => c.out)
  }
  state() {
    const a = new Float32Array(row(this.trays.length))
    a[Head.Tick] = this.tick
    a[Head.Radius] = this.radius
    a[Head.Active] = this.active
    a[Head.Clinks] = this.counts.clinks
    a[Head.Breaks] = this.counts.breaks
    a[Head.Hits] = this.counts.hits
    this.trays.forEach((c, i) => c.write(a, row(i)))
    return a
  }
  results() {
    // Last standing beats the latest elimination even on the last tick.
    // Survivors at the buzzer compare intact cargo; genuine ties share rank.
    const points = this.trays.map((t) => (t.out === Out.Left ? 0 : (t.out ? Math.max(0, t.retired) : limit + 1) * 25 + t.held))
    return this.trays.slice(0, this.setup.humans).map((t, i) => {
      const place = 1 + points.filter((p) => p > points[i]).length
      const reason = ['', 'Putosi', 'Tyhjä', 'Poistui'][t.out]
      const seconds = Math.max(0, (t.out ? t.retired : this.tick) / Hz)
        .toFixed(1)
        .replace('.', ',')
      return { points: points[i], detail: `${place}. · ${reason ? reason + ' · ' : ''}${t.held}/24 · ${seconds} s` }
    })
  }
  dispose() {
    this.queue.free()
    this.world.free()
  }
}
