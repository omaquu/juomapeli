import type {MeshStandardMaterial} from 'three'
import { applyAnime, cel } from './AnimeShader'
import { air, clock, field, runner, wetSky } from '../world/landscape/Surface'
import type {Footprints} from '../world/landscape/Footprints'
export { cel } from './AnimeShader'

// Broad changes in compaction and scratches remain fixed across track parts.
const dust = `
  vec2 ground=vSand.xz;
  float pressed=drift(ground*vec2(1.7,.47));
  float scar=field(ground*vec2(21.,3.));
  diffuseColor.rgb*= (.76+.31*pressed+.08*smoothstep(.57,.72,scar))*(1.-uAir.x*.31);
  roughnessFactor-=.18*uAir.x;
`
// Intersect a world-space view ray with the shoe's height field. Use the
// undisturbed face for the projection and an explicit mip inside the search.
const relief = `
uniform highp sampler2D uSoleGrid,uMould;
uniform vec2 uSoleOrigin;
uniform float uParallax;
void imprint(vec3 pt, vec3 base, float clay, inout vec3 n, inout vec3 albedo,
             inout float roughness, inout vec3 glow){
  float filterWidth=length(fwidth(pt.xz));
  float fade=1.-smoothstep(.023,.055,filterWidth);
  if(fade<=0. || dot(base,viewMatrix[1].xyz)<.54)return;
  vec2 cellUV=vec2(pt.x,-pt.z)-uSoleOrigin;
  vec2 cell=floor(cellUV*2.);
  ivec2 addr=ivec2(cell)*ivec2(3,1);
  if(any(lessThan(addr,ivec2(0)))||any(greaterThanEqual(addr,textureSize(uSoleGrid,0))))return;
  for(int idx=0;idx<3;idx++){
    vec4 mark=texelFetch(uSoleGrid,addr+ivec2(idx,0),0);
    if(mark.w==0.)break;
    vec2 delta=(cellUV-cell*.5-(mark.xy*255.-64.)/256.)*vec2(1.,-1.);
    if(dot(delta,delta)>.0506)continue;
    float a=mark.z*(255.*6.2831853/256.);
    vec2 f=vec2(sin(a),cos(a));
    mat2 axes=mat2(vec2(-f.y,f.x)*sign(mark.w-.75),f);
    vec2 texels=vec2(1./.216,1./.432);
    vec2 uv=.5+(delta*axes)*texels;
    if(any(greaterThan(abs(uv-.5),vec2(.51))))continue;
    float lod=clamp(log2(max(.001,filterWidth)*208.),0.,3.7);
    vec3 eyeRay=normalize(cameraPosition-pt);
    float incidence=max(.32,dot(eyeRay,base*mat3(viewMatrix)));
    vec2 ray=(eyeRay.xz*axes)*texels*mix(.031,.047,clay)*uParallax/incidence;
    vec2 hit=uv+.2*ray;
    float layer=0.,gap=textureLod(uMould,hit,lod).r;
    for(int k=0;k<8;k++){
      layer+=.125;
      hit-=ray*.125;
      float nextGap=textureLod(uMould,hit,lod).r-layer;
      if(nextGap<=0.){
        hit+=ray*.125*(-nextGap/max(.0001,gap-nextGap));
        break;
      }
      gap=nextGap;
    }
    vec4 tread=textureLod(uMould,hit,lod);
    if(tread.a<.02)continue;
    float depth=tread.r-.2;
    vec2 slope=axes*(tread.gb-128./255.)*2.3;
    n=normalize(n+mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*fade*tread.a);
    albedo*=1.-fade*clamp(depth*1.25,-.36,.79);
    glow*=1.-fade*clamp(depth*1.46,-.17,.92);
    roughness=clamp(roughness-.22*depth*fade,.16,1.);
    break;
  }
}`
function soles(m:MeshStandardMaterial,prints:Footprints,clay:boolean){
  // release(root) discovers textures on materials, not nested shader uniforms.
  Object.assign(m,{soleGrid:prints.grid,soleMould:prints.mould})
  const finish=m.onBeforeCompile
  m.onBeforeCompile=(s,r)=>{
    finish.call(m,s,r)
    Object.assign(s.uniforms,{uSoleGrid:{value:prints.grid},uMould:{value:prints.mould},uSoleOrigin:{value:prints.origin},uParallax:prints.parallax})
    s.fragmentShader=relief+'\n'+s.fragmentShader.replace('#include <clearcoat_normal_fragment_begin>',`
      imprint(vSand,nonPerturbedNormal,${clay?'cover':'0.'},normal,diffuseColor.rgb,roughnessFactor,totalEmissiveRadiance);
      #include <clearcoat_normal_fragment_begin>`)
  }
  return m
}
export function sandFinish(m:MeshStandardMaterial,prints:Footprints){
  applyAnime(m).rim.value=.014
  const shade=m.onBeforeCompile
  m.customProgramCacheKey=()=> 'polku-sand'
  m.onBeforeCompile=(s,r)=>{
    shade.call(m,s,r)
    s.uniforms.uAir=air
    s.vertexShader='varying vec3 vSand;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vSand=position;')
    s.fragmentShader=field+'varying vec3 vSand;uniform vec3 uAir;\n'+s.fragmentShader.replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+dust)
  }
  return soles(m,prints,false)
}

// Same world coordinates and sand grain on both sides of the physical seam.
export function mud(sand:MeshStandardMaterial,prints:Footprints) {
  const m = cel(sand.color, { map:sand.map, normalMap:sand.normalMap, normalScale:sand.normalScale, roughness: sand.roughness }), shade = m.onBeforeCompile
  applyAnime(m).rim.value = .014
  m.customProgramCacheKey = () => 'saimaa-mud-ruts-2'
  m.onBeforeCompile = (s, r) => {
    shade.call(m, s, r)
    Object.assign(s.uniforms, { uClayTime: clock, uAir: air, uRunner: runner })
    s.vertexShader = 'attribute vec2 bank; varying vec2 vBank; varying vec3 vClay;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vClay=position;vBank=bank;')
    s.fragmentShader = field + wetSky + `
      varying vec3 vClay;
      varying vec2 vBank;
      uniform float uClayTime;
      uniform vec3 uAir;
      uniform vec4 uRunner;
    ` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 vSand=vClay;
      ${dust}
      vec2 p=vClay.xz;
      float stain=drift(p*1.41);
      vec2 q=p*vec2(4.,2.8)+stain*1.7;
      float clod=drift(q);
      float nearSoil=1.-smoothstep(.016,.052,length(fwidth(p)));
      float grit=(field(p*36.)-.5)*nearSoil;
      float edge=min(vBank.x*7.78,4.24-vBank.y)-.039*vBank.y*vBank.y;
      float seep=edge+1.24*(stain-.5)+.58*(clod-.5)+.26*grit;
      float cover=smoothstep(0.,.26,edge)*smoothstep(.024,.68,seep);
      float height=vClay.y+.012*(clod-.5)+.002*grit;
      float pool=(1.-smoothstep(-.163,-.154+.009*uAir.x,height))*cover;
      float dry=smoothstep(-.16,-.023,height);
      float ripple=distance(p,uRunner.xy);
      float wake=sin(38.*ripple-uClayTime*16.)*uRunner.w*(1.-smoothstep(.03,1.12,ripple));
      float rough=clod+.19*grit+.18*field(q*3.1);
      vec3 eye=normalize(cameraPosition-vClay);
      float facing=pow(1.-clamp(eye.y,0.,1.),2.3);
      vec2 slope=vec2(dFdx(rough),dFdy(rough));
      normal=normalize(normal-vec3(slope,0.)*(cover-pool)*nearSoil*1.6);
      vec3 water=wetSky(eye,p+wake*.09,uClayTime,uAir.z);
      vec3 earth=mix(vec3(.067,.029,.016),vec3(.32,.152,.073),dry*.78+.22*clod);
      earth*=(.68+.54*clod+.34*grit+.21*smoothstep(.57,.61,rough))*(1.-uAir.x*.19);
      diffuseColor.rgb=mix(mix(diffuseColor.rgb,earth,cover),vec3(.064,.021,.009),pool);
      roughnessFactor=mix(mix(roughnessFactor,.48+.29*dry-.13*uAir.x,cover),.16,pool);
      float line=1.-smoothstep(.0008,.003,abs(height+.159));
      totalEmissiveRadiance+=water*(pool*(.095+facing*.46+wake*.06)+line*.09);
    `)
  }
  return soles(m,prints,true)
}