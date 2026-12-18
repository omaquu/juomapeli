import license from './LICENSE?raw'

// lib.dom declares the WebGPU interfaces but not these two flag namespaces.
declare const GPUBufferUsage: Record<'STORAGE' | 'COPY_SRC' | 'COPY_DST' | 'MAP_READ', GPUBufferUsageFlags>
declare const GPUMapMode: { readonly READ: GPUMapModeFlags }

// Port of the local fit in Backend.ts. One workgroup handles the entire band;
// 128 lanes include the zero-mass padding needed by the binary tree reduction.
function kernel(scale: number, mid: number, iterations: number) {
  return `/*
Adapted from https://github.com/dgreenheck/threejs-particle-fluids/blob/26ebfd2985ddd5156c932c97697980cfda92ffdf/src/softbody/shapeMatch.ts
buildCenterOfMassKernel, buildMomentAndPolarDecompKernel, buildShapeMatchDeltaApplyKernel
${license}
*/
const n = ${2 * mid + 1}u;
@group(0) @binding(0) var<storage, read_write> profile: array<f32>;
// Six ghost particles per end stay at rest (cluster radius 4 + offset 2).
var<workgroup> radial: array<f32, n + 12u>;
var<workgroup> sums: array<vec2f, 128>;

fn goal(c: i32, offset: f32) -> f32 {
  var sum = 0.0;
  var moment = 0.0;
  for (var k = -4; k <= 4; k++) {
    let p = radial[c + k];
    sum += p;
    moment += f32(k) * p;
  }
  return sum / 9.0 + offset * moment / sqrt(3600.0 + 16.0 * moment * moment);
}

@compute @workgroup_size(128)
fn squeeze(@builtin(local_invocation_index) i: u32) {
  let d = abs(f32(i) - ${mid}.0) / ${scale}.0;
  let t = clamp((d - 0.75) / 0.75, 0.0, 1.0) * clamp((3.5 - d) / 2.0, 0.0, 1.0);
  let mobility = t * t * (3.0 - 2.0 * t);
  let j = i32(i) + 6;
  var lambda = 0.0;
  for (var step = 0; step < ${iterations}; step++) {
    var next = 0.0;
    if (i > 0u && i < n - 1u) {
      let fit = (goal(j - 2, 2.0) + goal(j + 2, -2.0)) / 2.0;
      let delta = (fit - radial[j] - 0.125 * lambda) / 1.125;
      lambda += delta;
      next = min(d * d - 1.0, radial[j] + delta);
    }
    // Reduce signed swept area and free mass together. No lane exits early.
    sums[i] = vec2f(next, mobility);
    workgroupBarrier();
    for (var stride = 64u; stride > 0u; stride >>= 1u) {
      if (i < stride) { sums[i] += sums[i + stride]; }
      workgroupBarrier();
    }
    if (i < n) { radial[j] = next - mobility * sums[0].x / sums[0].y; }
    workgroupBarrier();
  }
  if (i < n) { profile[i] = radial[j]; }
}`
}

export async function solveGPU(device: GPUDevice, scale: number, mid: number, iterations: number) {
  const size = (2 * mid + 1) * Float32Array.BYTES_PER_ELEMENT
  const module = device.createShaderModule({ code: kernel(scale, mid, iterations) })
  const pipeline = await device.createComputePipelineAsync({
    label: 'Band shape matching',
    layout: 'auto',
    compute: { module, entryPoint: 'squeeze' },
  })
  const output = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
  const readback = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
  try {
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: output } }],
    })
    const commands = device.createCommandEncoder()
    const pass = commands.beginComputePass()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, group)
    pass.dispatchWorkgroups(1)
    pass.end()
    commands.copyBufferToBuffer(output, 0, readback, 0, size)
    device.queue.submit([commands.finish()])
    await readback.mapAsync(GPUMapMode.READ)
    const values = new Float32Array(readback.getMappedRange()).slice()
    readback.unmap()
    return values
  } finally {
    readback.destroy()
    output.destroy()
  }
}
