import * as T from 'three'
import { Art, cream, flat, gold, group, ink, put, ring, sign } from './art'
import { clamp, Play } from './play'
import { huntCourse, moveRunner } from './huntCourse'
import { compass, routeBook } from './huntCompass'
import { huntMap } from './huntMap'
import { huntScenery, huntWeather } from './huntScenery'

export function hunt(q: Play) {
  const { root, p, target, art: a } = q,
    c = huntCourse(q.a.seed, q.a.field),
    { spots, limit } = c,
    finish = spots.length - 1,
    count = finish - 1,
    goal = spots[finish],
    book = routeBook(c),
    adjust = compass()
  p.copy(spots[0])
  target.position.copy(spots[1])
  target.visible = false
  huntScenery(q, c)
  const weather = huntWeather(q, c),
    map = huntMap(q, c)
  const controls = spots.slice(1, finish).map((s, i) => {
    const g = group(root, s.x, 0, s.z),
      flag = new Art()
    g.name = 'hunt-control'
    g.visible = false
    flag.part('post', ink, 0, 0.98, 0, 0.045, 2, 0.045)
    flag.box(cream, 0, 1.32, 0, 0.88, 0.88, 0.22)
    flag.flush(g)
    const triangle = new T.Shape()
    triangle.moveTo(-0.44, -0.44)
    triangle.lineTo(0.44, -0.44)
    triangle.lineTo(0.44, 0.44)
    put(g, new T.ShapeGeometry(triangle), flat(0xff5605), 0, 1.32, 0.115)
    sign(g, String(i + 1).padStart(2, '0'), 0, 2.14, 0, 0.92, 0.49)
    ring(g, 1.3, 0xff7c24)
    return g
  })
  const bottle = group(root, goal.x, 0, goal.z)
  bottle.name = 'hunt-bottle'
  const prize = a.bottle(bottle, 0, 0.06, 0, 1.32)
  ring(bottle, 0.78)
  const spark = put(bottle, new T.OctahedronGeometry(0.17), flat(gold), 0, 1.8, 0)
  for (const side of [-1, 1]) {
    const x = side * 2.95,
      z = p.z - 2
    if (
      c.blocks.some((b) => Math.hypot(b.x - x, b.z - z) < b.radius + b.half + 1) ||
      spots.some((s) => Math.hypot(s.x - x, s.z - z) < 2)
    )
      continue
    a.box(ink, x, 1, z, 0.1, 2, 0.1)
    sign(root, 'LÄHTÖ', x, 1.63, z + 0.08, 1.8, 0.58, 0x156c54)
  }
  let phase = 1,
    stamina = 1,
    cool = false,
    lead = 0,
    lastStatus = '',
    lastHint = ''
  return (dt: number) => {
    const dial = adjust(q.a, dt),
      radians = T.MathUtils.degToRad(dial),
      follow = q.a.keys.has('KeyF') && !q.dx && !q.dz,
      dx = follow ? Math.sin(radians) : q.dx,
      dz = follow ? -Math.cos(radians) : q.dz,
      sprint = q.slow && !cool && !!(dx || dz)
    stamina = clamp(stamina + dt * (sprint ? -0.29 : 0.18), 0, 1)
    if (stamina === 0) cool = true
    if (stamina > 0.35) cool = false
    const v = sprint ? 8.6 : 5.35,
      x = p.x,
      z = p.z
    moveRunner(c, p, dx * v * dt, dz * v * dt)
    q.pose(dt, (p.x - x) / (dt || 1), (p.z - z) / (dt || 1))
    // Keep southern approaches on screen too; camera north stays aligned with the map.
    if (dx || dz) lead = -dz * 1.6
    q.camera(dt, 5.1, 7.7, lead, 0.76)
    if (phase < finish && p.distanceTo(target.position) < 1.42) {
      controls[phase - 1].visible = false
      target.position.copy(spots[++phase])
    }
    const d = p.distanceTo(target.position),
      last = phase === finish,
      near = last && d < 1.6,
      leg = book[phase - 1]
    if (!last) controls[phase - 1].visible = d < 7
    bottle.visible = last && d < 12
    const lift = 2.1 * (1 - T.MathUtils.smoothstep(d, 1.3, 3.8))
    prize.position.y = 0.06 + lift
    spark.position.y = 1.77 + lift + Math.sin(q.time * 5) * 0.16
    spark.rotation.y = q.time * 3
    weather()
    const reading = map(phase, dial),
      title = near ? 'Välilyönti · poimi pullo' : `${last ? 'Pullo' : `Rasti ${phase}/${count}`} · ${leg.course}`,
      clock = `${Math.ceil(Math.max(0, limit - q.time))} s · spurtti ${Math.round(stamina * 100)} %`,
      stamped = last ? 'Kaikki rastit leimattu. ' : phase > 1 ? `Rasti ${phase - 1} leimattu. ` : '',
      detail = `${stamped}${leg.clue} ${clock}`,
      dialHint = `Z/X säädä suuntaa ${dial}° · F seuraa kompassia`,
      hint = q.a.keys.has('KeyM')
        ? `${reading} · ${dialHint}`
        : `WASD / nuolet · Shift spurtti · M kartta · ${dialHint}${last ? ' · E poimi pullo' : ' · Käy lipulla'}`
    if (hint !== lastHint) {
      lastHint = hint
      q.a.hint(hint)
    }
    if (title + detail !== lastStatus || (near && q.action)) {
      lastStatus = title + detail
      q.a.status(title, detail, near && q.action ? 1 : (phase - 1) / finish)
    }
    if (near && q.action)
      q.end(1500 - (1125 * q.time) / limit, `Pullo löytyi · ${count}/${count} rastia · ${q.time.toFixed(1)} s`)
    else if (q.time >= limit) q.end((220 * (phase - 1)) / count, `Aika loppui · ${phase - 1}/${count} rastia`)
  }
}