import {footwearNames,hosieryNames,neckwearNames} from '../entities/extras'
import {makeupNames} from '../entities/FaceGenerator'
import {tops,bottoms,patterns} from '../entities/kit/Designs'
import {hairNames} from '../entities/Hair'
import * as T from 'three'
import type { Look } from '../core/Types'
import { Trim, group, ink, sides } from './Trim'
import { cap, knit, coronet, pilot, viking, headphones } from './KumpuCaps'
import { fox, tails } from './KumpuTrims'
import { angel, bat, butterfly } from './KumpuWings'

export const choices = {
  hair: hairNames,
  eye: ['Järvi', 'Haukka', 'Kaste', 'Ilves', 'Kipinä', 'Lempeä'],
  outfit:tops,bottom:bottoms,pattern:patterns,patternBottom:patterns,
  footwear:footwearNames,hosiery:hosieryNames,neckwear:neckwearNames,makeup:makeupNames,
  hat: ['Ei päähinettä', 'Lippis', 'Ketunkorvat', 'Panda', 'Lentäjä', 'Kruunu', 'Viikinki', 'Kuulokkeet', 'Karhu', 'Tupsupipo'],
  decor: ['Ei koristetta', 'Supi', 'Lohikäärme', 'Piru', 'Enkelinsiivet', 'Lepakonsiivet', 'Perhonen'],
}
// Kumpukuume patterns are +X forward with the head datum below the brow.
export function dress(head: T.Group, spine: T.Group, pelvis: T.Group, l: Look) {
  const soft: T.Group[] = [],
    wings: T.Group[] = []
  const spec = { primary: l.color, accent: '#fff1ab', head: ['', '', '', 'panda', '', '', '', '', 'bear', 'beanie'][l.hat] }
  if (l.hat) {
    const node = group(head, 'Päähine', 0, -0.139, 0)
    node.rotation.y = -Math.PI / 2
    const a = new Trim(node)
    const scale = [1, 0.82, 0.94, 0.98, 0.82, 0.79, 0.83, 0.83, 0.98, 0.98][l.hat] ?? 1
    node.scale.setScalar(scale)
    node.position.y = -0.139 + 0.17 * (1 - scale)
    switch (l.hat) {
      case 1:
        cap(a, l.color, spec.accent)
        break
      case 2:
        fox(a, node, soft)
        break
      case 3:
      case 8:
      case 9:
        knit(a, node, spec, soft)
        break
      case 4:
        pilot(a)
        break
      case 5:
        coronet(a)
        break
      case 6:
        viking(a)
        break
      case 7:
        headphones(a, spec)
        break
    }
    a.done()
  }
  let tail: T.Group | undefined
  if (l.decor) {
    const h = group(l.decor <= 3 ? pelvis : spine, 'Koriste')
    h.rotation.y = -Math.PI / 2
    const a = new Trim(h)
    if (l.decor <= 3) {
      tail = a.pivot(h, 'Häntä', -90, 0, 0, (b) =>
        tails(b, { primary: l.color, tail: ['', 'raccoon', 'dragon', 'devil'][l.decor] }),
      )
      tail.scale.setScalar(0.68)
    } else
      for (const s of sides) {
        const w = a.pivot(h, 'Siipi', -94, 0, 60 * s, (b) => {
          b.bead(ink, 11, 0, 0, 54, 56, 47, 1)
          if (l.decor === 4) angel(b)
          else if (l.decor === 5) bat(b, l.color)
          else butterfly(b)
        })
        w.scale.set(0.73, 0.73, 0.73 * s)
        wings.push(w)
      }
  }

  let speed = 0
  return (t: number, dt: number, run: number, carrying: boolean) => {
    speed = T.MathUtils.damp(speed, run, 10, dt)

    soft.forEach((g, i) =>
      g.rotation.set((i ? 1 : -1) * (0.26 + 0.07 * Math.sin(t * 5)), 0, 0.36 * speed + 0.06 * Math.sin(10 * t)),
    )
    if (tail) {
      tail.visible = !carrying
      tail.rotation.set(0, 0.37 + 0.33 * Math.sin(4 * t), 0.78 * speed + 0.1 * Math.sin(t * 6))
    }
    wings.forEach((w, i) => {
      w.visible = !carrying
      w.rotation.y = (i ? -1 : 1) * (0.43 + 0.3 * speed + 0.23 * Math.sin(t * 6))
    })
  }
}