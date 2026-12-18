import { Facets, type Point } from './Facets'

// Shape each slash directly into the crust. Curved rings pinch at the ends of the cuts.
function baguette(f: Facets) {
  const slices = 20
  let prev: Point[] = []
  function ring(t: number, radius: number, cut = 0, color = 0xe28628, tilt = 1, seam = 0) {
    const row = Array.from({ length: slices }, (_, i): Point => {
      const a = (i * 2 * Math.PI) / slices,
        ridge = Math.max(0, 1 - 1.6 * Math.sin(a) ** 2)
      const r = radius + ridge * cut,
        x = r * Math.sin(a),
        h = t + tilt * 24 * Math.sin(a) + seam * (1 - ridge)
      return [85 + h * 0.316 + x * 0.949, -155 + h * 0.949 - x * 0.316, r * Math.cos(a)]
    })
    if (prev.length)
      row.forEach((v, i) => {
        const j = (i + 1) % slices,
          mark = Math.abs(Math.sin(((i + 0.5) * Math.PI * 2) / slices)) < 0.8
        f.quad(prev[i], prev[j], row[j], v, mark ? color : 0xc4661d, 1 + 0.065 * Math.cos(4 * i + t))
      })
    prev = row
  }
  ring(-144, 26, 0, 0x87411d, 0)
  ring(-81, 37, 0, 0xad5719)
  for (const t of [16, 65, 114]) {
    ring(t - 15, 37)
    ring(t - 10, 37, 2, 0xf29931, 1, 8)
    ring(t - 4, 37, -3, 0xffcb71, 1, 3)
    ring(t + 7, 37, -5, 0xffdb87, 1, -6)
    ring(t + 10, 37, 2, 0xa84b1a, 1, -8)
    ring(t + 14, 37, 1, 0xf4a03e)
  }
  ring(150, 33, 0, 0xf1942d, 0.6)
  ring(169, 26, 0, 0xec8b26, 0.2)
  ring(180, 15, 0, 0xe58123, 0)
  const tip: Point = [143.14, 19.616, 0]
  prev.forEach((p, i) => f.tri(p, prev[(i + 1) % slices], tip, 0xe17a24))
}

function leaf(f: Facets, x: number, y: number, z: number, breadth: number, green: number) {
  const point = (t: number, u: number, vein = 0): Point => {
    const w = Math.sin(Math.PI * t) * breadth,
      dx = x + 59
    return [
      -59 + t * dx + u * w,
      -185 + (y + 185) * t - (u * w * dx) / (y + 185),
      t * z + (1 - Math.abs(u)) * w * 0.36 + vein,
    ]
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8,
      b = (i + 1) / 8
    for (const s of [-1, 1]) {
      const shade = s === 1 ? 1 : 0.76
      if (i) f.tri(point(a, 0), point(a, s), point(b, 0), green, shade)
      if (i !== 7) f.tri(point(b, 0), point(a, s), point(b, s), green, shade * 1.03)
      if (i === 2 || i === 4) f.stripe(point(a, 0, 1), point(b, 0.76 * s, 1), 1.2, 0xb6cf45)
    }
    f.stripe(point(a, 0, 1), point(b, 0, 1), 2.5 - i * 0.25, 0xc0d845)
  }
}

// Loose fruit belongs to BagCarry so its count can decrease during the race.
export function food() {
  const f = new Facets()
  baguette(f)
  f.stripe([-59, -261, 0], [-59, -181, 0], 10, 0x436817)
  f.quad([-59, -261, -5], [-59, -261, 5], [-59, -181, 5], [-59, -181, -5], 0x57791c)
  leaf(f, -137, -83, -24, 24, 0x69932c)
  leaf(f, -59, -52, -18, 28, 0x8db124)
  leaf(f, -10, -95, 15, 23, 0x66951c)
  leaf(f, -103, -109, 46, 22, 0x51842b)
  leaf(f, -51, -79, 38, 19, 0x97ba1d)
  return f.mesh('baguette-and-greens', 0.78)
}
