// Local axial/radial slice of dgreenheck/threejs-particle-fluids, src/softbody/shapeMatch.ts
// 26ebfd2985ddd5156c932c97697980cfda92ffdf (MIT, Daniel Greenheck; see LICENSE).
const scale = 16,
  mid = 56,
  count = 2 * mid + 1,
  iterations = 24

// Equal-mass particles slide radially. The two overlapping nine-particle clusters
// meeting at i have rest offsets (k, 0), sum(k²) = 60. The 2D polar factor's
// sine follows from the cross moment. One unit of depth is four axial steps.
function solveCPU() {
  const radial = new Float32Array(count),
    lambda = new Float32Array(count)
  const next = new Float32Array(count),
    mobility = new Float32Array(count)
  let total = 0
  for (let i = 0; i < count; i++) {
    const d = Math.abs(i - mid) / scale
    const t = Math.min(1, Math.max(0, d - 0.75) / 0.75) * Math.min(1, (3.5 - d) / 2)
    mobility[i] = t * t * (3 - 2 * t)
    total += mobility[i]
  }
  function goal(c: number, offset: number) {
    let sum = 0,
      moment = 0
    for (let k = -4; k <= 4; k++) {
      const p = radial[c + k] ?? 0 // rest material outside this slice
      sum += p
      moment += k * p
    }
    return sum / 9 + (offset * moment) / Math.sqrt(3600 + 16 * moment * moment)
  }
  for (let step = 0; step < iterations; step++) {
    let volume = 0
    for (let i = 0; i < count; i++) {
      const target = (goal(i - 2, 2) + goal(i + 2, -2)) / 2
      // Unit inverse mass, scaled XPBD compliance 0.125. Project against
      // the rounded band and anchor the far ends of the slice at rest.
      const delta = (target - radial[i] - 0.125 * lambda[i]) / 1.125
      lambda[i] += delta
      const d = (i - mid) / scale
      next[i] = i === 0 || i === count - 1 ? 0 : Math.min(d * d - 1, radial[i] + delta)
      volume += next[i]
    }
    // First-order incompressibility: return the net swept area to the free flanks.
    for (let i = 0; i < count; i++) radial[i] = next[i] - (mobility[i] * volume) / total
  }
  return radial
}

const cpu = solveCPU()
let profile = cpu
export function displacement(distance: number): number {
  const x = Math.abs(distance) * scale
  if (!(x < mid)) return 0
  const i = Math.floor(x)
  return profile[mid + i] + (profile[mid + i + 1] - profile[mid + i]) * (x - i)
}

export type SqueezeMode = 'cpu' | 'auto'
export type SqueezeStatus = 'cpu' | 'pending' | 'webgpu' | 'unavailable' | 'lost' | 'error' | 'timeout'
let generation = 0
let device: GPUDevice | undefined
let timer: number | undefined

function reset() {
  generation++
  clearTimeout(timer)
  profile = cpu
  device?.destroy()
  device = undefined
}

// Always usable synchronously. A late adapter, device or mapping must never undo
// a user override, a timeout or a device loss from a newer generation.
export async function init(mode: SqueezeMode, report: (status: SqueezeStatus) => void) {
  reset()
  if (mode === 'cpu') return report('cpu')
  const id = generation
  function fallback(reason: SqueezeStatus) {
    if (id !== generation) return
    reset()
    report(reason)
  }
  try {
    if (typeof navigator === 'undefined' || !navigator.gpu) return report('unavailable')
    report('pending')
    // Cold shader compilation for the WebGL scene can block the main thread
    // for several seconds. Keep serving the CPU table throughout startup.
    timer = window.setTimeout(() => fallback('timeout'), 30000)
    const adapter = await navigator.gpu.requestAdapter()
    if (id !== generation) return
    if (!adapter) return fallback('unavailable')
    const gpu = await adapter.requestDevice({ label: 'Squeeze' })
    if (id !== generation) return gpu.destroy()
    device = gpu
    void gpu.lost.then(() => fallback('lost'))
    gpu.addEventListener('uncapturederror', () => fallback('error'))
    const { solveGPU } = await import('./Compute')
    if (id !== generation) return
    const result = await solveGPU(gpu, scale, mid, iterations)
    if (id !== generation) return
    if (result.length !== count || result.some((x, i) => !Number.isFinite(x) || Math.abs(x - cpu[i]) > 1e-5)) {
      return fallback('error')
    }
    clearTimeout(timer)
    profile = result
    report('webgpu')
  } catch {
    fallback('error')
  }
}
