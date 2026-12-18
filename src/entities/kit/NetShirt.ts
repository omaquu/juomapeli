import * as T from 'three'

// Both shadow maps and colour use the same staggered courses in the unposed
// pattern. The second row is offset by half a stitch; sample both neighbours
// so the filtered edge doesn't jump when the nearest row changes.
const openings = `
  // Unwrap each sleeve around its own axis in the two different bind poses.
  // The body panel turns at the side seam rather than projecting through it.
  float netSide = smoothstep(.074,.131,x) * max(0.,.078-abs(z-.012));
  vec2 netUV = vec2(x+netSide,y) / vec2(.0108,.0103);
  if(arm>.009){
    vec2 section = girl>.5 ? vec2(z+.006,y-1.404)
                            : vec2(z+.056,dot(vec2(x-.17,y-1.417),vec2(.597,.802)));
    netUV = vec2(arm/.0108,atan(section.y,section.x)*(girl>.5?28.:40.)/6.2831853);
  }
  vec2 netDx = dFdx(netUV), netDy = dFdy(netUV);
  float netPixel = max(length(vec2(netDx.x,netDy.x)),length(vec2(netDx.y,netDy.y)));
  vec2 netCell = abs(fract(netUV*vec2(1.,.5)+.5)-.5)*vec2(1.,2.);
  vec2 netA = netCell/vec2(.325,.365);
  vec2 netB = (vec2(.5,1.)-netCell)/vec2(.325,.365);
  float netR = min(max(netA.x,length(netA*vec2(.69,1.))+.18*netA.x),
                   max(netB.x,length(netB*vec2(.69,1.))+.18*netB.x));
  float netBorder = y<1.17 && arm<.01 ? .026 : .016;
  float netField = smoothstep(netBorder,netBorder+.003,d);
  netField *= smoothstep(.001,.004,abs(arm-.009));
  #ifdef NET_BIB
    // Reinforced race-number panels cover the full range of RacePrint's
    // raised and scaled front bib. A repeating swatch never gets this patch.
    float netRow = (1.-kitUv.y)*1024.;
    bool netRear = z<(girl>.5?.026:0.);
    vec2 netLabel = netRear ? vec2(314.,99.) : (girl>.5 ? vec2(384.,137.) : vec2(370.,99.));
    float netHalf = !netRear && girl>.5 ? mix(.055,.070,clamp((netRow-250.)/116.,0.,1.)) : .087;
    float netPatch = max(x-netHalf,(abs(netRow-netLabel.x)-netLabel.y)*(.86/1024.));
    netField *= smoothstep(0.,.002,netPatch);
  #endif
  // Average open area of the rounded hexagon, not a skin-coloured dye.
  // Subpixel stitches converge to that coverage instead of sparkling.
  // Where the pattern turns almost edge-on over the shoulder, use its
  // mean coverage rather than stretching one opening across the yoke.
  vec3 netSurface = cross(dFdx(restKit.xyz),dFdy(restKit.xyz));
  float netArea = abs(netDx.x*netDy.y-netDx.y*netDy.x)*(.0108*.0103);
  float netFit = smoothstep(.22,.62,netArea/max(length(netSurface),1.e-12));
  float netDetail = netFit*(1.-smoothstep(.17,.53,netPixel));
  float netAA = max(.001,1.95*netPixel);
  float netHole = netField*mix(.385,1.-smoothstep(1.-netAA,1.+netAA,netR),netDetail);
`

export const netShirt = openings + `
  if(netHole>=.9999) discard;
  diffuseColor.a *= 1.-netHole;
  // A small recessed loop and a raised yarn crown around each opening.
  float netLip = smoothstep(1.,1.24,netR)-smoothstep(1.24,1.56,netR);
  cloth *= 1.+netField*netDetail*(.16*netLip-.18*(1.-smoothstep(1.,1.16,netR)));
`

export function netDepth(mesh: T.SkinnedMesh): void {
  const material = mesh.material as T.MeshStandardMaterial
  // Draw after the body but keep depth writes and the opaque queue. This
  // also lets Ink's normal override see one continuous shirt silhouette.
  mesh.renderOrder = 1
  material.blending = T.CustomBlending
  material.blendSrc = T.SrcAlphaFactor
  material.blendDst = T.OneMinusSrcAlphaFactor
  material.blendSrcAlpha = T.OneFactor
  material.blendDstAlpha = T.OneMinusSrcAlphaFactor

  // RacePrint is an sRGB colour atlas; all other swatches are linear masks.
  const bib = material.map?.colorSpace === T.SRGBColorSpace
  const girl = mesh.skeleton.bones.some(bone => bone.name === 'upper_armL')
  const depth = mesh.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  const distance = mesh.customDistanceMaterial = new T.MeshDistanceMaterial()
  for (const shadow of [depth, distance]) {
    shadow.customProgramCacheKey = () => `net-knit-1-${bib}`
    shadow.onBeforeCompile = shader => {
      const vars = 'varying vec4 restKit; varying vec2 kitUv;\n'
      shader.vertexShader = 'attribute vec4 tailoring;\n' + vars + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\n restKit=tailoring; kitUv=uv;',
      )
      shader.uniforms.girl = {value: +girl}
      shader.fragmentShader = 'uniform float girl;\n' + vars + shader.fragmentShader.replace('#include <map_fragment>', `
        float x=abs(restKit.x),y=restKit.y,z=restKit.z,arm=restKit.w,d=kitUv.x;
        ${bib ? '#define NET_BIB' : ''}
        ${openings}
        if(netHole>.5) discard;
      `)
    }
  }
  material.addEventListener('dispose', () => {
    depth.dispose()
    distance.dispose()
  })
}
