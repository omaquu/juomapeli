import type { Look } from '../../core/Types'
import type { Expression } from './Illustration'
import type { Ink } from './Pigment'
import { crystal, glint } from './Crystal'

const ink = '#201726'
const shadow = '#894743'

function iris({ c, dot, line, surface }: Ink, l: Look) {
  const d = l.eyeDepth ?? 0.65
  const g = c.createLinearGradient(0, -15, 0, 13)
  g.addColorStop(0, '#ffec9c')
  g.addColorStop(0.21, l.eyeColor)
  g.addColorStop(0.49, l.eyeColor)
  g.addColorStop(0.9, '#17142c')
  // The iris dome is clipped by the very same lid contour as the albedo.
  const dome = c.createRadialGradient(0, 0, 1, 0, 0, 15)
  dome.addColorStop(0, `rgb(${132 + 106 * d},${132 - 49 * d},0)`)
  dome.addColorStop(0.58, `rgb(${132 + 80 * d},${132 - 41 * d},0)`)
  dome.addColorStop(1, '#848400')
  dot(0, 0, 14.7, 15.2, ink, dome)
  dot(0, 0, 13.2, 13.9, g)
  if (surface) return
  c.save()
  c.globalAlpha = 0.35 + 0.65 * d
  for (let i = 0; i < 53; i++) {
    const a = (i * Math.PI * 2) / 53,
      r = 8.5 + 2.2 * Math.sin(i * 17),
      x = Math.cos(a),
      y = Math.sin(a)
    line(`M${x * r} ${y * r}L${12.6 * x} ${13.3 * y}`, i % 3 ? '#fff5b863' : '#271d4999', 0.54)
  }
  line('M-10 -6 Q0 -15 10 -6', '#d7ffff85', 1.65)
  dot(0, 1, 7.9, 9.1, '#29143699')
  c.restore()
  dot(0, 1.8, 6.6, 8.35, '#171329')
  line('M-4 -5 Q0 -8 4 -5', '#ffffcf6d', 0.87)
  dot(6.6, -6.5, 1.7, 1.45, '#ffffdb')
  dot(9.4, -5, 0.84, 0.83, '#fff')
}

export function eye(b: Ink, l: Look, state: Expression, s: number, blink: boolean) {
  const { c, fill, line, glow, dot } = b
  const f = l.body === 'female',
    idx = l.eye % 6,
    make = l.makeup ?? 0,
    color = l.makeupColor ?? '#a32b64'
  const sad = state === 'sad' || state === 'cry',
    grit = state === 'grit',
    panic = state === 'panic',
    happy = state === 'smile' || state === 'blush'
  const tilt = [0.06, 0.165, -0.035, 0.225, 0.1, -0.09][idx],
    y = f ? -19 : -25
  c.save()
  c.translate((f ? 43 : 31) + [0, 1, -1.3, -1, 1.3, -0.4][idx], y)
  c.scale(f ? 0.96 : 0.86, f ? 0.91 : 0.92)
  c.save()
  c.rotate(grit ? 0.21 : sad ? -0.13 : tilt)
  c.scale(
    [1, 1.04, 0.98, 0.98, 1.01, 0.97][idx],
    (panic ? 1.31 : [1, 0.8, 1.13, 0.77, 0.94, 0.98][idx]) * (happy ? 0.85 : 1),
  )
  glow(0, 9, 30, 18, '#ae4f4655', '#61c500')
  if (make === 1 || make === 3 || make === 5 || make === 7) {
    glow(7, 11, 26, 15, color + (make === 1 ? '78' : 'cf'), '#76a300')
    if (make === 3) glow(14, 10, 19, 17, '#2b172cb0')
  }
  const shape = f
    ? 'M-23 -4 C-16 13 4 17 21 9 Q23 0 16 -9 Q7 -17 -11 -12 Q-20 -8 -23 -4Z'
    : 'M-22 -3 Q-9 15 22 6 Q19 -7 8 -9 Q-7 -11 -22 -3Z'
  if (f && (blink || grit)) {
    glow(0, 3, 25, 11, '#cc6a6066', '#9fa900')
    const lid = grit
      ? 'M-22 -1Q-3 6 22 3Q19 -1 16 -1Q-5 3 -22 -1'
      : happy
        ? 'M-22 -3Q-4 18 23 0Q-3 11 -22 -3'
        : 'M-22 0Q1 -10 23 2Q3 -15 -22 0'
    fill(lid, ink, '#77c800')
    fill(
      happy || grit
        ? 'M14 3Q25 4 29 8Q28 4 24 2L30 2Q26 0 18 0Z'
        : 'M13 -3Q22 1 29 3Q25 -.5 23 -1L28 -2L16 -4Z',
      ink,
    )
    line(grit ? 'M-16 -2 Q1 -6 15 -6' : happy ? 'M-15 6 Q-5 13 10 10' : 'M-15 4Q0 1 14 5', shadow, 0.86)
    if (grit) fill('M-19 1L12 12L4 7Z', '#793f49')
  } else if (blink || grit) {
    line(
      grit ? 'M23 8L-19 0L22 -8' : happy ? 'M-22 -2 Q-4 18 23 0' : 'M-22 0 Q1 -15 23 1',
      ink,
      2.7,
      '#77c800',
    )
  } else {
    c.save()
    c.clip(new Path2D(shape))
    if (f && !b.surface) {
      const pearl = c.createLinearGradient(0, 11, 0, -13)
      pearl.addColorStop(0, '#82718a')
      pearl.addColorStop(0.42, '#e1d6e5')
      pearl.addColorStop(0.7, '#fff9f2')
      pearl.addColorStop(1, '#ffebe8')
      fill(shape, pearl)
      glow(-22, -5, 9, 10, '#da837ec7')
      glow(19, -4, 6, 9, '#be646e84')
    } else {
      fill(shape, '#fffcf8', '#808600')
      glow(-2, 0, 22, 17, '#ffffff', '#a48b00')
    }
    c.save()
    c.translate(-1.7, sad ? -1.5 : 0)
    const radius = (f ? 1 : 0.71) * (panic ? 0.72 : 1)
    c.scale(s * radius, radius)
    if (f) crystal(b, l)
    else iris(b, l)
    c.restore()
    if (f) {
      fill('M-26 19L27 19L26 0Q-1 10 -26 -8Z', '#30163446')
      glint(b, s, sad)
    } else {
      fill('M-25 16L26 17L26 2Q-8 6 -25 -6Z', '#2318344b')
      dot(-5.4 * s, 3.3, 2.55, 2.6, '#fff')
      dot(-9 * s, 0.1, 1.1, 1.1, '#fff')
      if (sad) dot(5 * s, -5, 2.4, 1.4, '#fffffd')
    }
    c.restore()
    if (f) {
      glow(14, 11, 18, 8, '#70263a65')
      fill(
        'M-24 -5C-18 12 0 21 21 12Q26 10 31 16Q29 11 24 8Q23 0 18 -6L20 7C7 15 -14 11 -24 -5',
        ink,
        '#78c000',
      )
      fill(
        'M1 15Q6 15 7 19L7 15Q13 15 15 21Q15 16 13 14Q20 15 23 20Q22 15 19 13Q25 14 27 18Q27 14 21 11L11 12Z',
        ink,
      )
      fill('M21 7Q27 6 31 10Q27 4 22 4L26 3L20 1Z', ink)
      fill('M-24 -6Q-23 4 -8 12Q-19 4 -24 -6', '#67323a')
      fill('M-11 -12C3 -16 17 -13 21 -3Q17 -12 7 -14Q-2 -16 -11 -12', '#652b37')
      fill('M14 -10Q19 -9 23 -6Q21 -9 17 -10L20 -11L15 -11L17 -13L12 -11Z', '#472534')
      line('M-12 -13Q-5 -16 1 -15', '#ffedd3cb', 0.92)
      line('M-21 -7L-18 -9M6 -16Q12 -15 14 -13', '#ab504c9e', 0.87)
      fill('M-20 9C-9 22 6 21 13 18Q-4 22 -20 9', '#954850cf', '#79c600')
      line('M-15 12Q-5 19 5 17', '#ffedd3b5', 1)
    } else {
      // Angular outer corner, tapered inner canthus and a weighted upper lid.
      fill('M-23 -4 Q-12 14 12 10 L25 8 L22 3 L17 -3 L20 6 Q-9 13 -23 -4', ink, '#79c000')
      line('M-21 -3Q-9 14 22 6', ink, 1.4)
      fill('M-11 -7 Q10 -14 20 1 Q15 -14 -11 -7', ink)
      line('M-17 5 Q-8 15 11 14', shadow, 1.05, '#71c500')
      line('M5 -13 Q14 -12 18 -8', '#9b504694', 0.83)
      line('M-22 -4L-17 -5', shadow, 0.96)
    }
    if (make === 2 || make === 3 || make === 6 || make === 7) {
      fill(
        f
          ? 'M-16 6Q-2 19 20 11Q26 11 32 17Q28 10 21 8Q2 16 -16 6'
          : 'M-15 5Q-4 13 18 10L31 15L22 7Q3 12 -15 5',
        color,
        '#89a500',
      )
      if (make === 6) line('M16 -12L27 -4', color, 2.1, '#85a400')
    }
  }
  c.restore()
  c.translate(0, (f ? 30 : 23) + (panic ? 8 : happy ? 2 : sad ? 3 : 0))
  c.rotate(grit ? 0.36 : panic ? -0.29 : sad ? -0.35 : tilt * 0.73 - (f ? 0 : 0.055))
  glow(0, 1, 29, 8, '#b8774b32', '#a6c500')
  fill(
    f
      ? 'M-23 -2Q-10 3 8 5Q18 6 26 -2Q17 3 10 2Q-6 -1 -19 -4Z'
      : 'M-25 0Q-16 2 3 6 Q13 8 18 5 L26 0 Q14 3 8 2 Q-5 0 -21 -5Z',
    f ? '#57313a' : '#39202a',
    '#92de00',
  )
  if (f) fill('M-21 -3L-25 1L-19 -2L-21 2L-15 0L-3 3L-13 -2Z', '#82404a90')
  if (!f) fill('M-21 -4L-27 2L-18 -1L-21 2L-9 1Z', '#42242b')
  c.restore()
}
