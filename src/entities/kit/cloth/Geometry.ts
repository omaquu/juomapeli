// three-simplecloth 0.0.6, Copyright 2026 bandinopla (MIT). See public/LICENSE-three-simplecloth.txt.
// src/SimpleCloth.ts @ f829b8d8f633d2d180aeb564c0c2aa1540deb190
// Worker input is already in metres. Only keep the position and spring buffers;
// the CPU kernel can scatter both endpoints in one pass without GPU adjacency.
export function calculateGeometry(points: Float32Array, triangles: Uint32Array) {
  const count = points.length / 4
  // Map of position string -> unique index
  const map = new Map<string, number>()

  // Array to store the unique index for each vertex
  const indices = new Uint32Array(count)

  const vPos: number[] = []

  let uniqueCount = 0

  //
  // identify unique vertices (because some may be repeated but actually the same spacial vertex)
  //
  for (let i = 0; i < count; i++) {
    const x = points[4 * i]
    const y = points[4 * i + 1]
    const z = points[4 * i + 2]
    // Defaults to 0 if mask is missing.
    // Logic: 1 = Pinned (Skin), 0 = Simulated (Cloth)
    const weight = points[4 * i + 3]

    // Create a unique key for the position
    const key = `${x},${y},${z}` // hash3(x, y, z);

    if (!map.has(key)) {
      map.set(key, uniqueCount)

      vPos.push(x, y, z, weight)
      uniqueCount++
    }

    indices[i] = map.get(key)!
  }

  //
  // now, create the "springs" ( the connections between them )
  //
  const springs: number[] = [] // unique index id of a A-B vertex pair + rest length float + unused
  const springDefined = new Set<string>()
  const addSpring = (A: number, B: number) => {
    const hash = A + '-' + B //(A * 73856093) ^ (B * 19349663);
    const hash2 = B + '-' + A //(B * 73856093) ^ (A * 19349663);

    if (springDefined.has(hash) || springDefined.has(hash2)) {
      return
    }

    if (A === B) return
    springs.push(A, B, 0, 0)
    springDefined.add(hash)
  }

  //
  // now for each triangle, create a spring from each edge...
  //
  const gIndices = triangles

  for (let i = 0; i < gIndices.length; i += 3) {
    const Ai = indices[gIndices[i]]
    const Bi = indices[gIndices[i + 1]]
    const Ci = indices[gIndices[i + 2]]

    //AB  BC  CA  | rest length + force
    addSpring(Ai, Bi)
    addSpring(Ci, Bi)
    addSpring(Ai, Ci)
  }
  return {
    uniqueCount, // unique vertices
    indices, // for each vertice, stores the index of the unique one in the vPos array
    vPos: new Float32Array(vPos), // 4 components, a vector 3 positions of the unique vertices ( in world space ) + the weight

    springs: new Uint32Array(springs), // Pair of index points in vPos representing a spring
  }
}
