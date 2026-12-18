import * as T from 'three'
export const clock = { value: 0 }
export const floats = { value: Array.from({length:4},()=>new T.Vector4(0,0,0,0)) }

// Like the landscape clock, these are shared across live material variants. No material rebuild on weather change.
export const air = { value: new T.Vector3(0, 0.18, 0) } // wetness, wind, cloud cover
export const runner = { value: new T.Vector4(0, 0, 0, 0) } // XZ, grounded, moving in mud

// Hash the integer cells, not the camera-relative offsets. Keep the high frequencies
// below float precision even near the last checkpoint on a long route.
export const field = `
float cellRand(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
  v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.z)*v.y);
}
float field(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(cellRand(i),cellRand(i+vec2(1,0)),f.x),
             mix(cellRand(i+vec2(0,1)),cellRand(i+1.),f.x),f.y);
}
float drift(vec2 p){
  mat2 turn=mat2(1.68,1.24,-1.24,1.68);
  return .57*field(p)+.29*field(turn*p+9.)+.14*field(turn*turn*p+15.);
}
`

// Cheap sky/treeline probe shared by wet clay and gravel, not a render target per puddle.
export const wetSky = `
vec3 wetSky(vec3 eye,vec2 p,float tick,float cover){
  vec2 slope=vec2(field(p*vec2(4.,12.)+tick*.82),field(p*vec2(8.,3.)-tick*.36))-.5;
  vec3 refl=reflect(-eye,normalize(vec3(.09*slope.x,1.,.12*slope.y)));
  float sky=smoothstep(.15,.23,refl.y+.24*field(refl.xz*17.+p*.23)-.13);
  float cloud=drift(refl.xz*5.+tick*.04);
  vec3 blue=mix(vec3(.24,.56,.81),vec3(.84,.9,.98),smoothstep(.42,.64,cloud));
  return mix(vec3(.053,.102,.092),mix(blue,vec3(.19,.28,.36)*(.52+cloud),cover),sky);
}
`
