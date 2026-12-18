import type { Emotion, Look } from '../../core/Types'
import { eye } from './Eyes'
import { brushes, type Ink } from './Pigment'

export const skin = '#ffd0af'
export const makeupNames: string[] = [
  'Ei meikkiä',
  'Päivämeikki',
  'Siipirajaus',
  'Savusilmät',
  'Kisaraidat',
  'Helmihohde',
  'Tuplarajaus',
  'Tähtisade',
]
export type Expression = Exclude<Emotion, 'auto'>

function cheeks({ c, fill, line, dot, glow }: Ink, l: Look, state: Expression, s: number) {
  const f = l.body === 'female',
    make = l.makeup ?? 0,
    color = l.makeupColor ?? '#a32b64'
  const blush = state === 'blush',
    hot = blush || state === 'cry'
  c.save()
  c.translate(f ? 54 : 40, f ? -45 : -46)
  if (!f) c.scale(0.77, 0.86)
  if (f) {
    glow(2, 1, 45, 28, '#f3737d3b', '#99b800')
    glow(-7, 9, 28, 12, '#ffc5c17a')
    glow(-17, -9, 29, 13, '#ffefdf47')
    glow(-18, 30, 39, 26, '#ae45532e')
    glow(-38, 28, 11, 23, '#ad52532b')
  } else glow(0, -1, 31, 20, '#ef825c1d', '#a1b800')
  if (f || hot || make === 1 || make === 5) {
    glow(0, 0, 31, 15, hot ? '#ff5257a6' : make === 1 || make === 5 ? color + (f ? '37' : '77') : '#ff796928')
    if (hot) for (let j = 0; j < 4; j++) line(`M${j * 4 - 7} -3l2.2 4.7`, '#c83b409e', 0.87)
    if (f) {
      dot(5, 4, 1.55, 0.82, '#fffae7ad')
      dot(8, 5, 0.73, 0.6, '#fff6df8e')
    } else dot(9, 3, 1.8, 0.9, '#fffae7ad')
  }
  if (make === 4) {
    fill('M-16 -3L15 3L13 -3L-15 -8Z', color, '#89ba00')
    fill('M-12 -10L13 -5L12 -8L-11 -12Z', '#fff7ed', '#89b500')
  }
  if (make === 7 || make === 5) {
    for (const [x, y, a] of [
      [5, 1, 1.1],
      [12, 7, 0.54],
      [-5, 4, 0.45],
    ]) {
      c.save()
      c.translate(x, y)
      c.scale(a, a)
      fill('M0 6 Q.7 .6 5 0 Q.7 -.6 0 -6Q-.7 -.6 -5 0 Q-.7 .6 0 6', make === 5 ? '#fff5cd' : color, '#946200')
      dot(0, 0, 0.84, 1.2, '#fff')
      c.restore()
    }
  }
  if (state === 'cry') {
    const end = s === 1 ? -31 : -23
    const tear = `M-7 14Q0 16 6 19C3 10 5 4 5 -6S10 ${end} 5 ${end}C0 ${end} 3 -8 2 -3Q2 12 -7 14`
    fill(tear, '#9bdeefc9', '#a85b00')
    line('M-7 14Q-1 13 6 18', '#fffdfb', 1.45)
    line('M4 13Q3 7 4 1', '#f5fffe', 1.05)
    dot(5, end + 2, 2.4, 2.6, '#a8e7ff', '#b34e00')
    dot(4, end + 2, 1.1, 1.55, '#fff')
  }
  c.restore()
}
function mouth({ c, line, fill, glow, dot }: Ink, l: Look, state: Expression) {
  const f = l.body === 'female',
    lip = l.lipColor ?? '#c44253',
    make = !!l.makeup
  c.save()
  c.translate(0, -83)
  c.scale(f ? 0.93 : 1.13, 1)
  glow(0, -7, 14, 4, '#a8514544', '#67cf00')
  // Keep the lip swatch useful on a bare face as a transparent tint.
  glow(0, 0, 22, 6, lip + (make ? '85' : f ? '68' : '38'), '#9b9b00')
  if (state === 'panic') {
    dot(0, 0, 11.5, 12, lip, '#68bf00')
    dot(0, 0, 10.5, 11, '#532335')
    dot(0, -5, 8, 5, '#e97775')
  } else if (state === 'grit') {
    fill('M-18 -1Q-4 12 18 2L16 -4Q0 -2 -17 -5Z', '#502730', '#83ab00')
    fill('M-15 0Q-3 9 16 1L15 -2Q0 0 -15 -3Z', '#fff6e5')
    line('M-14 -1Q3 3 15 0', '#8c5659', 0.85)
  } else if (state === 'smile' || state === 'cry') {
    if (state === 'smile') {
      fill('M-20 6Q-3 1 20 7C12 -13 -10 -15 -20 6Z', make ? lip : '#702b36', '#77b000')
      fill('M-17 5Q-3 1 17 6Q14 2 12 1Q0 -2 -13 1Z', '#fff9ec', '#879000')
      fill('M-9 -5Q0 0 9 -5Q0 -11 -9 -5', '#f58981', '#847d00')
    } else {
      fill('M-16 -5Q-1 13 16 -5Q7 -7 0 -4Q-9 -7 -16 -5', '#623042', '#72a400')
      fill('M-9 -4 Q0 2 9 -4L0 -3Z', '#ee8982')
    }
  } else {
    const sad = state === 'sad',
      shy = state === 'blush'
    c.scale(shy ? 0.78 : 1, 1)
    const seam = sad
      ? 'M-15 -3Q-2 4 15 -3'
      : shy
        ? 'M-15 3 Q0 -5 15 3'
        : [
            'M-18 2Q-10 -1 0 0Q9 -1 17 4',
            'M-16 0Q0 3 16 0',
            'M-15 3Q-1 -4 15 3',
            'M-17 1Q-4 -3 16 4',
            'M-16 4Q-3 -3 17 2',
            'M-14 2Q0 -2 14 2',
          ][l.eye % 6]
    if (f) {
      const tint = c.createLinearGradient(0, 4, 0, -6)
      tint.addColorStop(0, lip + (make ? '74' : '36'))
      tint.addColorStop(0.38, lip + (make ? 'df' : '87'))
      tint.addColorStop(1, lip + (make ? '54' : '28'))
      fill(seam + 'Q9 -5 3 -6Q-6 -7 -15 0Z', tint, '#968900')
      fill(seam + 'Q7 4 5 4Q2 4 0 3Q-7 6 -16 1Z', tint, '#918f00')
      glow(1, -3, 9, 3, '#ffbaba90')
      glow(-15, 1, 4, 3, '#a3414855')
      glow(15, 1, 4, 3, '#a3414855')
    } else if (make) {
      fill(seam + 'Q9 -6 0 -6Q-9 -6 -15 0Z', lip + 'bb', '#a58300')
      fill(seam + 'Q8 3 5 4L0 3L-5 4L-16 1Z', lip + 'c9', '#938f00')
    }
    line(seam, '#5e2c32', f ? 1.3 : 1.58, '#739b00')
    if (f) {
      dot(-2.2, -3.6, 2.55, 0.7, '#fff6eee0', '#9e6400')
      dot(2, -3.7, 0.95, 0.58, '#fff5edac')
    } else if (make) dot(-2, -3.6, 3.8, 0.85, '#fff3d4d0', '#ae5900')
    else line('M-6 -4 Q-1 -5 4 -4', '#fff0ce98', 1.05, '#a99700')
  }
  c.restore()
}

// Draw the same vector paths in socket millimetres for both material passes.
export function paint(
  c: CanvasRenderingContext2D,
  l: Look,
  state: Expression,
  blink: boolean,
  surface: boolean,
  fringe?: Path2D,
) {
  const b = brushes(c, surface, skin),
    { fill, line, glow, dot } = b
  const f = l.body === 'female'
  if (f && !surface) {
    // Warm central planes and cool temple bounce. Fade before the nape UVs.
    glow(0, -37, 105, 73, '#ffebea77')
    glow(0, -69, 47, 38, '#fff0e546')
    glow(0, -99, 19, 10, '#ffe9dc56')
    if (fringe) {
      c.save()
      for (const opacity of ['25', '17', '0e', '09']) {
        c.translate(0.25, -2.1)
        c.fillStyle = '#742d47' + opacity
        c.fill(fringe)
      }
      c.restore()
    }
  }
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    cheeks(b, l, state, s)
    eye(b, l, state, s, blink)
    c.restore()
  }
  if (state === 'blush') glow(0, -45, 58, 14, '#f85e6249')
  c.save()
  c.translate(0, f ? -56 : -55)
  glow(0, 0, 14, 10, f ? '#f58c836b' : '#d578563d', f ? '#9eb100' : '#beaf00')
  glow(0, 12, 10, 20, '#ffdfb934', '#a7b900')
  dot(-1.4, 2, 1.55, 1.02, '#fff4d9', '#b99100')
  if (!f) {
    fill('M2 19Q3 6 8 -2L0 -6L3 -2Z', '#ad554447')
    line('M-6 -4L-3 -5M3 -5L6 -4', '#884334', 1.05, '#6dad00')
    line('M-2 15L-1 7', '#ffead490', 0.85)
  } else {
    glow(0.4, -6.8, 8, 4, '#a6434150')
    glow(-1, 15, 4, 17, '#ffe8db60')
    fill('M-4 -3Q0 -5 3 -4Q-.6 -6.8 -4 -3', '#ac504ad6', '#75aa00')
  }
  c.restore()
  mouth(b, l, state)
}
