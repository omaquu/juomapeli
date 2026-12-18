import type { Look } from '../../core/Types'
import type { Ink } from './Pigment'

// One set of tapered stromal fibres for all colours. Lazy for Node simulations.
let fibres: Path2D[] | undefined
function rays() {
  const paths = [new Path2D(), new Path2D(), new Path2D()]
  for (let i = 0; i < 48; i++) {
    const angle = (i * Math.PI) / 24 + 0.018 * Math.sin(i * 17)
    const r = 6.9 + 1.4 * Math.cos(i * 13),
      tip = 12 + 1.1 * Math.sin(i * 7)
    const path = paths[i % 3],
      w = i % 3 === 0 ? 0.065 : 0.042
    path.moveTo(r * Math.cos(angle - w), r * Math.sin(angle - w))
    path.lineTo(tip * Math.cos(angle), tip * Math.sin(angle))
    path.lineTo((r + 2) * Math.cos(angle + w), (r + 2) * Math.sin(angle + w))
    path.closePath()
  }
  return paths
}

// Local +Y is up. The aperture and the stroma sit under one continuous
// corneal dome. Neither the fibre pattern nor the reflections emboss it.
export function crystal({ c, surface, dot, fill, line, glow }: Ink, l: Look) {
  const d = l.eyeDepth ?? 0.65
  if (surface) {
    const dome = c.createRadialGradient(0, 0.4, 0, 0, 0.4, 14.7)
    dome.addColorStop(0, `rgb(${132 + 100 * d},${129 - 56 * d},0)`)
    dome.addColorStop(0.58, `rgb(${132 + 76 * d},${130 - 49 * d},0)`)
    dome.addColorStop(1, '#848400')
    dot(0, 0, 13.8, 15.2, '', dome)
    return
  }
  const ring = c.createLinearGradient(0, 8, 0, -15)
  ring.addColorStop(0, '#1a1124')
  ring.addColorStop(0.8, '#36243a')
  ring.addColorStop(1, l.eyeColor)
  dot(0, 0, 13.8, 15.2, ring)
  const iris = c.createLinearGradient(0, 10, 0, -14)
  iris.addColorStop(0, '#251636')
  iris.addColorStop(0.57, l.eyeColor)
  iris.addColorStop(0.77, l.eyeColor)
  iris.addColorStop(1, '#ffce99')
  dot(0, 0, 12.25, 12.7, iris)
  glow(0.5, -9.6, 10, 6, '#ffecb350')
  c.save()
  c.scale(0.92, 1.04)
  c.globalAlpha = 0.46 + 0.54 * d
  fibres ??= rays()
  const shades = ['#291331bf', '#fff3b7c9', '#ffdef378']
  for (let i = 0; i < 3; i++) {
    c.fillStyle = shades[i]
    c.fill(fibres[i])
  }
  c.restore()
  const pupil = c.createRadialGradient(0, 1.7, 3.8, 0, 1.7, 10)
  pupil.addColorStop(0, '#170f29')
  pupil.addColorStop(0.56, '#371637c9')
  pupil.addColorStop(1, '#39153700')
  dot(0, 1, 10, 12, pupil)
  dot(0, 1.8, 5.25, 8, '#1c1029')
  fill('M-8 -3 Q-3 -13 7 -5 Q-1 -11 -8 -3', '#ffe8d6ce')
  line('M-10 -9 Q0 -17 10 -9', '#4f204592', 0.91)
  // Reflected sky and two offset pools of light, brightest opposite the key.
  const vault = c.createLinearGradient(0, 11, 0, -2)
  vault.addColorStop(0, '#150f28e5')
  vault.addColorStop(0.65, '#20143285')
  vault.addColorStop(1, '#24173900')
  dot(0, 0, 13.7, 15, vault)
  glow(6, -6.8, 5.4, 5.6, '#fff0c771')
  fill('M2 -12 Q9 -10 11 -3 Q11 -8 6 -11Z', '#fff6cdb8')
  line('M-9 -6Q-8 -9 -5 -10', '#fffadc99', 1.25)
  dot(-0.8, -9.9, 1, 1.7, '#fff7dd')
  dot(6.7, -6.4, 1.45, 1.6, '#fffdeb')
  dot(9, -3.6, 0.7, 0.84, '#fffefa')
  fill('M1 7Q5 10 10 6L10 3Q6 6 2 4Z', '#bdaee445')
}

// Do not mirror the light source when mirroring the lids.
export function glint({ dot, glow, fill, surface }: Ink, s: number, sad: boolean) {
  if (surface) return
  glow(-6 * s, 5.6, 6.1, 6.9, '#f3d9ffaa')
  fill(`M${-9 * s} 6 q${0.2 * s} 4 ${5 * s} 3 l${0.8 * s} -3 q${-1 * s} -3 ${-5 * s} -2Z`, '#fffffd')
  dot(-9.8 * s, 1.3, 1.1, 1.45, '#fffef7')
  dot(3 * s, 4.6, 1.3, 1.15, '#fff9f0')
  if (sad) dot(5 * s, -9, 2.4, 1.4, '#fffffd')
}
