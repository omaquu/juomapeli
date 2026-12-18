import { meadow } from './Meadow'
import { air } from './Surface'
import * as T from 'three'
import { Build, rand, pick, clock } from './Build'
import { Ground } from './Ground'
import { cel } from '../../core/ShaderLibrary'

const leaves = {
 summer:[0x87bf3e, 0x68ad43, 0x99c94b, 0xbad945, 0x4c9f49],
 autumn:[0xef7332,0xec9924,0xf8c833,0xcf4830,0xabad39],
 winter:[0xa2bdce,0xeaf7ff,0xd7e9f8,0xc0d7e8,0xaabfd0],
 spring:[0xbbe867,0xa7cd3c,0x81bf5a,0xd3eb8e,0x89ca56]
}
const granite = [0xa7968a, 0x98969b, 0x808591, 0xb5b3a5]
const pine = [0x245d50, 0x296d4b, 0x3e8350, 0x276451, 0x488f54]

function breeze() {
  const mat = cel(0xffffff, { roughness: 0.97 }),
    shade = mat.onBeforeCompile
  mat.customProgramCacheKey = () => 'latvusto'
  mat.onBeforeCompile = (s, r) => {
    shade.call(mat, s, r)
    s.uniforms.minute = clock
    s.uniforms.uAir = air
    s.vertexShader =
      'uniform vec3 uAir; uniform float minute;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vec3 center=instanceMatrix[3].xyz;
      float drift=sin(center.x*.61+center.z*.52+minute*1.72)+.32*sin(center.y*2.+minute*4.3);
      transformed.x+=(.016+.09*uAir.y)*drift*(position.y+.54);
    `,
      )
  }
  return mat
}

export function forest(land: Ground, root: T.Group) {
  const foliage=leaves[land.season],frost=land.season==='winter',fell=land.view==='fell'
  const start=land.range?.[0]??0,finish=land.range?.[1]??land.race?.finish??0
  const r = rand(7932),
    near = new Build(),
    leaf = new Build(),
    far = new Build()
  function tree(x: number, y: number, z: number, h: number, birch: boolean, close: boolean) {
    const b = close ? near : far,
      top = close ? leaf : far,
      w = h * (0.018 + r() * 0.014)
    const lean = (r() - 0.5) * h * 0.095
    b.line(birch ? 0xfff9df : 0x754533, [x, y - 0.45, z], [x + lean, y + h * 0.89, z], w, 'stem')
    if (birch) {
      if (close)
        for (let i = 0; i < 19; i++) {
          const u = 0.016 + r() * 0.64,
            a = r() * 6.28,
            rad = w * (0.49 - 0.26 * u)
          b.put(
            'pebble',
            0x373444,
            x + (u * lean) / 0.89 + Math.sin(a) * rad,
            y + u * h,
            z + Math.cos(a) * rad,
            w * (0.28 + r() * 0.63),
            0.025 + r() * 0.08,
            w * 0.18,
            0,
            a,
            0.13,
          )
        }
      const tint = pick(r, foliage)
      for (let j = 0; j < (close ? 10 : 4); j++) {
        const f = j / (close ? 10 : 4),
          a = j * 2.39 + x,
          rad = h * (0.155 - f * 0.12),
          size = h * (0.27 - f * 0.06) * (0.78 + 0.36 * r())
        const cx = x + lean * 0.85 + Math.cos(a) * rad,
          cy = y + h * (0.5 + f * 0.42),
          cz = z + Math.sin(a) * rad
        if (close) b.line(0xe4d8c2, [x + lean * (0.4 + f * 0.49), cy - h * 0.13, z], [cx, cy, cz], w * 0.37, 'stem')
        if(frost)continue
        top.put(close ? 'puff' : 'pebble', j % 3 ? tint : pick(r, foliage), cx, cy, cz, size, size * 1.21, size, 0.2, a, 0.28)
        if (close)
          for (let k = 0; k < 4; k++) {
            const ang = k * 1.65 + a
            top.put(
              'pebble',
              pick(r, foliage),
              cx + Math.cos(ang) * size * 0.38,
              cy - size * (r() * 0.57 - 0.17),
              cz + Math.sin(ang) * size * 0.38,
              size * 0.48,
              size * 0.64,
              size * 0.48,
              0,
              ang,
              0.25,
            )
          }
      }
    } else {
      const tint = pick(r, pine),
        width = 0.27 + r() * 0.21
      const layers = close ? 7 : 4
      for (let j = 0; j < layers; j++) {
        const f = j / layers,
          base = 0.19 + f * 0.68,
          size = h * width * (1 - f * 0.82)
        const tx = x + lean * (base + 0.13)
        top.put('cone', frost&&j>0?pick(r,foliage):j < 2 ? pine[0] : tint, tx, y + h * (base + 0.14), z, size, h * (0.35 - 0.13 * f), size, 0, j, 0.045)
        if (close)
          for (let k = 0; k < 5; k++) {
            const a = k * 1.26 + j * 1.47
            top.put(
              'cone',
              k % 3 ? tint : pick(r, pine),
              tx + Math.sin(a) * size * 0.28,
              y + h * (base + 0.04),
              z + Math.cos(a) * size * 0.28,
              size * 0.36,
              h * 0.149,
              size * 0.38,
              -0.88,
              a,
              0.18,
            )
          }
      }
    }
  }
  for (let i = 0; i < (land.race ? 7*(finish-start+42) : 1770); i++) {
    const x = (r() - 0.5) * 169,
      z = 27 - start - r() * (land.race?finish-start+52:120),
      s = land.setback(x, z),
      y = land.bed(x, z)
    if (s < 2.85 || y < -0.24 || (!land.race && z < -48 && Math.abs(x - 12) < 5 && y < 3.2)) continue
    const close = s < (land.race ? 7.2 : 13) && z > -(land.race?land.race.finish+10:82)
    if((fell && (y>5||r()<.86))||(land.view==='meadow'&&s<22&&r()<.95))continue
    if(land.range&&close&&x>0)continue
    tree(x, y, z, fell?1.9+r()*2:4.6 + r() * (close ? 6.6 : 10), (!frost||close)&&r() < (close ? 0.56 : 0.19), close)
  }
  if (!land.race)
    for (const [x, z, h] of [
      [6.5, -5.7, 8],
      [-6.3, -4.55, 7.4],
      [-8, -7.2, 9],
      [10, -8.6, 10.5],
    ])
      tree(x, land.bed(x, z), z, h, true, true)
  for (let i = 0; i < (land.race?4*(finish-start+14):620); i++) {
    const z = land.race ? 9 - start - r() * (finish-start+18) : 10 - r() * 36,
      x = land.center(z) + (r() > 0.5 ? 1 : -1) * (4.9 + r() * (land.race ? 12 : 26)),
      y = land.bed(x, z)
    if (land.setback(x, z) < 0.69 || y < -1.02) continue
    const w = 0.33 + r() ** 2 * 1.56,
      rock = r() < (fell?.86:.31) || y < -0.22
    near.put(
      'pebble',
      rock ? pick(r, granite) : pick(r, foliage),
      x,
      y + w * 0.13,
      z,
      w,
      w * (0.52 + 0.32 * r()),
      w * 0.82,
      0.24,
      r() * 6,
      0.11,
    )
    if (!rock)
      for (let j = 0; j < 3; j++)
        near.put(
          'pebble',
          pick(r, foliage),
          x + w * (r() - 0.5),
          y + w * 0.24,
          z + w * (r() - 0.5),
          w * 0.63,
          w * 0.57,
          w * 0.61,
          r(),
          r(),
          0,
        )
  }
  // Close the distant skyline and break up the bare band below the canopy.
  for (let i = 0; !land.range && !fell && i < 195; i++) {
    const x = (r() - 0.5) * 122,
      z = -(land.race?land.race.finish+14:82) - r() * 11,
      y = land.bed(x, z),
      h = 7 + r() * 8
    if (land.race && Math.abs(x) < 17) {
      if (i % 3 === 0) tree(x, y, z, h * 0.78, false, false)
    } else far.put('cone', pick(r, pine), x, y + h * 0.45, z, 4.8, h, 4.8, 0, r() * 4, 0.025)
  }
  if (!land.race)
    for (let i = 0; i < 700; i++) {
      const x = (r() - 0.5) * 114,
        z = -37 - r() * 39,
        y = land.bed(x, z)
      if (y < -0.63 || y > 3.9 || Math.abs(x - 12) < 4.4) continue
      const w = 1.1 + 3.1 * r(),
        stone = y < -0.17
      far.put(
        'pebble',
        stone ? pick(r, granite) : pick(r, [...pine, ...foliage]),
        x,
        y + 0.24,
        z,
        w,
        w * (stone ? 0.38 : 0.86),
        w,
        0.23,
        r() * 3,
        0.23,
      )
    }
  near.finish(root)
  leaf.finish(root, true, breeze())
  far.finish(root, false)
  meadow(land, root)
}

