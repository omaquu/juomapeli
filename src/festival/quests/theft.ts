import { clamp, Play } from './play'
import { cast, market, shelves, street } from './shop'
import { flat, put } from './art'
import * as T from 'three'

export function theft(q: Play) {
  const { p, root, target } = q
  q.light(0x9fe5ff, 0xd3f2f8, 49)
  const { crate, beers } = market(q),
    blocks = street(q),
    { seller, car, lamps, sight } = cast(root)
  const alert = put(root, new T.OctahedronGeometry(0.27), flat(0xff3529), 0, 0, 0)
  let noise = 0,
    noticed = false,
    suspicion = 0,
    escape = 0,
    hits = 0,
    slowUntil = 0,
    lead = 0
  q.a.hint('WASD / nuolet · Shift hiipii · etsi laatikko ja nappaa välilyönnillä')
  function shop(dt: number) {
    const t = q.time,
      v = q.slow ? 2.45 : 5.35
    const blocked = (x: number, z: number) => Math.abs(z + 7) < 4.34 && shelves.some((s) => Math.abs(s - x) < 1.17)
    if (!blocked(p.x + q.dx * v * dt, p.z)) p.x = clamp(p.x + q.dx * v * dt, -9.3, 9.3)
    if (!blocked(p.x, p.z + q.dz * v * dt)) p.z = clamp(p.z + q.dz * v * dt, -14.55, 3)
    q.pose(dt, q.dx * v, q.dz * v)
    q.camera(dt, 7.3, 6.6, 2.4, 0.51, 0.77)
    seller.position.set(6 * Math.sin(t * 0.68 - 0.65), 0.04 * Math.abs(Math.sin(t * 7)), -1.47)
    seller.rotation.y = Math.PI / 2 + Math.sin(t * 1.65) * 1.25 + (Math.cos(t * 0.68 - 0.65) < 0 ? Math.PI : 0)
    const x = p.x - seller.position.x,
      z = p.z - seller.position.z,
      d = Math.hypot(x, z)
    noise = clamp(noise + dt * ((q.dx || q.dz) && !q.slow ? 1.32 : -1.85), 0, 1)
    const seen =
      d < 5 &&
      x * Math.sin(seller.rotation.y) + z * Math.cos(seller.rotation.y) > d * 0.825 &&
      ![0.2, 0.4, 0.6, 0.8].some((f) => blocked(p.x - x * f, p.z - z * f))
    const heard = d < 4.2 && noise > 0.53
    suspicion = clamp(suspicion + dt * (seen ? 1.36 : heard ? 0.84 : -0.57), 0, 1)
    if (suspicion >= 1) noticed = true
    sight.material.opacity = seen ? 0.6 : 0.31
    alert.visible = noticed || seen || heard
    alert.position.copy(seller.position)
    alert.position.y = 2.58 + 0.1 * Math.sin(t * 6)
    const near = p.distanceTo(target.position) < 1.62,
      heading = q.point()
    crate.position.y = 0.56 + 0.07 * Math.sin(t * 3)
    crate.rotation.y = 0.23 * Math.sin(t * 2)
    q.a.status(
      near ? 'Välilyönti · nappaa laatikko' : `Laatikko ${heading}`,
      `${Math.ceil(36 - t)} s · melu ${Math.round(noise * 100)} % · ${noticed ? 'Kauppias huomasi!' : seen ? 'Näkyvissä!' : heard ? 'Kauppias kuulee!' : 'Piilossa'}`,
      suspicion,
    )
    if (near && q.action) {
      escape = t
      q.carry = true
      target.visible = seller.visible = alert.visible = q.pointer.visible = false
      q.player.add(crate)
      crate.position.set(0, 1.04, 0.45)
      crate.rotation.set(0, 0, 0)
      crate.scale.setScalar(1)
      lead = noticed ? 3.45 : 4.2
      car.visible = true
      car.position.set(p.x, 0, p.z + lead)
      q.a.hint('Juokse eteenpäin (W / ↑) · väistä puomit sivuille · säilytä pullot')
    } else if (t >= 36) q.end(0, 'Kauppa sulkeutui ilman ostoksia')
  }
  function chase(dt: number) {
    const t = q.time - escape,
      v = q.time < slowUntil ? 4 : 8.1
    p.x = clamp(p.x + q.dx * 6.6 * dt, -4.55, 4.55)
    const forward = q.dz < 0 ? v : q.dz > 0 ? -2 : 0
    p.z = Math.min(-11.45, p.z - forward * dt)
    q.pose(dt, q.dx * 6.6, -forward)
    q.camera(dt, 7.8, 8.35, -0.65, 0.42, 0.6)
    for (const g of blocks)
      if (g.visible && Math.abs(g.position.z - p.z) < 0.56 && Math.abs(g.position.x - p.x) < 1.57) {
        g.visible = false
        slowUntil = q.time + 0.57
        if (hits < 6) beers[hits++].visible = false
      }
    const grace = t < 0.72 && forward === 0
    lead = clamp(lead + (grace ? 0 : forward - (noticed ? 7.46 : 7.08)) * dt, 0, 4.2)
    car.position.set(car.position.x + (p.x - car.position.x) * (1 - Math.exp(-dt * 3)), 0.06 * Math.abs(Math.sin(t * 12)), p.z + lead)
    car.rotation.z = 0.074 * Math.sin(t * 8)
    lamps.forEach((lamp, i) => (lamp.visible = Math.sin(t * 15) * (i ? 1 : -1) > -0.3))
    const left = Math.max(0, Math.ceil(p.z + 86)),
      success = !left
    q.a.status(
      q.time < slowUntil ? 'Kilinkolin!' : `Turvaan ${left} m · ${Math.max(0, 14 - t).toFixed(1)} s`,
      `Poliisi ${lead.toFixed(1)} m · rikki ${hits}/6${noticed ? ' · hälytys!' : ''}`,
      clamp(1 - left / 75, 0, 1),
    )
    if (success || lead < 1.28 || hits >= 6 || t >= 14) {
      const message = success ? 'Karkuun!' : hits >= 6 ? 'Kaikki pullot rikki' : lead < 1.28 ? 'Poliisi sai kiinni' : 'Aika loppui'
      q.end(
        success ? Math.max(350, 1750 - 23 * q.time - hits * 115 - Number(noticed) * 120) : Math.max(0, (75 - left) * 3 - hits * 15),
        `${message} · pako ${t.toFixed(1)} s / ${75-left} m · rikki ${hits}/6`,
        hits,
      )
    }
  }
  return (dt: number) => (q.carry ? chase(dt) : shop(dt))
}