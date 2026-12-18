import * as T from 'three'

// Fit in the same socket mm as the face UVs. Record the lower envelope of
// visible forelocks only; back hair or a long ponytail must not shade the eyes.
export function bindFringe(head: T.Group) {
  const path = new Path2D()
  const locks = head.getObjectByName('Hiukset')?.children.find((o) => o.name.startsWith('samor_'))
  if (!(locks instanceof T.Mesh)) return path
  const g = locks.geometry as T.BufferGeometry,
    p = g.attributes.position,
    idx = g.index
  // Keep the silk pattern still in material space when springs displace position.
  if (!g.hasAttribute('silkRest')) g.setAttribute('silkRest', new T.Float32BufferAttribute(p.array, 3))
  if (!idx) return path
  const edge = new Float32Array(175).fill(60)
  function trace(a: number, b: number) {
    const x0 = p.getX(a) * 1000,
      x1 = p.getX(b) * 1000
    const y0 = p.getY(a) * 1000,
      y1 = p.getY(b) * 1000
    if (x1 <= x0 || Math.min(y0, y1) > 60 || Math.max(p.getZ(a), p.getZ(b)) < 0.035) return
    const lo = Math.max(Math.ceil(x0), -87),
      hi = Math.min(Math.floor(x1), 87)
    for (let x = lo; x <= hi; x++) {
      const t = (x - x0) / (x1 - x0),
        z = 1000 * T.MathUtils.lerp(p.getZ(a), p.getZ(b), t)
      if (z < 78 - 0.006 * x * x) continue
      const y = Math.max(-12, T.MathUtils.lerp(y0, y1, t))
      edge[x + 87] = Math.min(edge[x + 87], y)
    }
  }
  // Each interior edge has opposite winding on its two triangles.
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i),
      b = idx.getX(i + 1),
      c = idx.getX(i + 2)
    trace(a, b)
    trace(b, c)
    trace(c, a)
  }
  path.moveTo(-87, 90)
  for (let i = 1; i < edge.length - 1; i++)
    path.lineTo(i - 87, (edge[i - 1] + edge[i] * 2 + edge[i + 1]) * 0.25)
  path.lineTo(87, 90)
  path.closePath()
  return path
}
