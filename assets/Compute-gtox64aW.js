function e(e,t,n){return`/*
Adapted from https://github.com/dgreenheck/threejs-particle-fluids/blob/26ebfd2985ddd5156c932c97697980cfda92ffdf/src/softbody/shapeMatch.ts
buildCenterOfMassKernel, buildMomentAndPolarDecompKernel, buildShapeMatchDeltaApplyKernel
MIT License

Copyright (c) 2026 Daniel Greenheck

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

*/
const n = ${2*t+1}u;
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
  let d = abs(f32(i) - ${t}.0) / ${e}.0;
  let t = clamp((d - 0.75) / 0.75, 0.0, 1.0) * clamp((3.5 - d) / 2.0, 0.0, 1.0);
  let mobility = t * t * (3.0 - 2.0 * t);
  let j = i32(i) + 6;
  var lambda = 0.0;
  for (var step = 0; step < ${n}; step++) {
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
}`}async function t(t,n,r,i){let a=(2*r+1)*Float32Array.BYTES_PER_ELEMENT,o=t.createShaderModule({code:e(n,r,i)}),s=await t.createComputePipelineAsync({label:`Band shape matching`,layout:`auto`,compute:{module:o,entryPoint:`squeeze`}}),c=t.createBuffer({size:a,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC}),l=t.createBuffer({size:a,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});try{let e=t.createBindGroup({layout:s.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:c}}]}),n=t.createCommandEncoder(),r=n.beginComputePass();r.setPipeline(s),r.setBindGroup(0,e),r.dispatchWorkgroups(1),r.end(),n.copyBufferToBuffer(c,0,l,0,a),t.queue.submit([n.finish()]),await l.mapAsync(GPUMapMode.READ);let i=new Float32Array(l.getMappedRange()).slice();return l.unmap(),i}finally{l.destroy(),c.destroy()}}export{t as solveGPU};