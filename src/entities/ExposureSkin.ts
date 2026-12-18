// Body coordinates are sewn in metres. Use the same chart as the cuffs, not
// scene Z (the GLB has a root correction) or the changing posed bounding box.
// The portrait has its own pigment and relief, so never re-sculpt it here.
export const skinFunctions = `
uniform float uSweat;
float skinBell(float x){return exp(-x*x);}
// Pull a gradient in the rest chart onto the deformed surface. Using the
// analytic slopes instead of differencing the final colour preserves small
// folds across the two triangles of a coarse skinned quad.
vec3 skinRelief(vec3 n,vec3 pos,vec2 slope,vec2 du,vec2 dv){
  vec3 r1=cross(dFdy(pos),n),r2=cross(n,dFdx(pos));
  float det=dot(dFdx(pos),r1);
  vec3 g=dot(slope,du)*r1+dot(slope,dv)*r2;
  return normalize(n-g*sign(det)/max(abs(det),1.e-10));
}
`

// Measure from the centre-line depression on each bind mesh. A shallow basin,
// an offset upper fold and a smaller convex shelf share one height profile.
const abdomen = `
  vec2 abdomen=restKit.xy-vec2(0.,mix(1.115,1.102,girl));
  vec2 du=dFdx(abdomen),dv=dFdy(abdomen);
  float front=smoothstep(.018,.056,restKit.z);
  float waist=front*skinBell(abdomen.y/.102);
  float line=skinBell(abdomen.x/.011);
  float oblique=skinBell((abs(abdomen.x)-.063-.23*abdomen.y)/.024);
  diffuseColor.rgb*=1.-waist*(.057*line+.049*oblique);
  vec2 q=abdomen/vec2(.0085,.012);
  float filterWidth=clamp(skinPx/.008,.0,1.);
  float blur=filterWidth*filterWidth;
  float cavity=front*(1.-smoothstep(.007,.017,skinPx));
  float basin=exp(-dot(q,q)*.53);
  vec2 slit=q-vec2(.025,.16);
  vec2 k=1./(vec2(.24,.38)+blur);
  float fold=exp(-dot(slit*slit,k))/(1.+1.8*blur);
  vec2 lip=q-vec2(-.04,-.47);
  float shelf=exp(-dot(lip*lip,vec2(2.6,8.)));
  vec2 slope=.0042*q*basin+.0058*k*slit*fold-.0024*vec2(2.6,8.)*lip*shelf;
  normal=skinRelief(normal,-vViewPosition,slope/vec2(.0085,.012)*cavity*(1.-blur),du,dv);
  skinHollow=cavity*min(1.,.32*basin+.77*fold);
  diffuseColor.rgb*=1.-cavity*(vec3(.21,.36,.33)*basin+vec3(.54,.56,.58)*fold);
  diffuseColor.rgb*=1.+cavity*.095*shelf;
`

const bodyTone = `
  float knee=skinBell((restKit.y-mix(.526,.514,girl))/.064);
  float elbow=skinBell((restKit.w-.292)/.058);
  float knuckle=smoothstep(.51,.68,restKit.w);
  float flush=max(knee,max(elbow,.62*knuckle));
  skinMask*=1.-.49*knuckle;
  diffuseColor.rgb*=1.-vec3(.014,.127,.089)*flush;
  ${abdomen}
`

export function skinBase(face: boolean) {
  return `
float skinPx=max(length(dFdx(vRestPoint)),length(dFdy(vRestPoint)));
float skinHollow=0.;
float skinMask=${face ? 'smoothstep(.68,.8,roughnessFactor)*.29' : '1.'};
float skinPatch=wxVolume(vRestPoint*vec3(19.,14.,21.)+vec3(4.,0.,7.))-.5;
{
  float grain=(wxNoise((vRestPoint.xy+vRestPoint.z*vec2(.53,-.82))*331.)-.5)
              *(1.-smoothstep(.0008,.0032,skinPx));
  diffuseColor.rgb*=1.+skinMask*(skinPatch*vec3(.053,.108,.089)+grain*.039);
  roughnessFactor+=skinMask*(-.159+.115*skinPatch+.081*grain);
  ${face ? '' : bodyTone}
}
`
}

// Sweat beads are pinned to the skin, unlike rain rivulets. Use the existing
// water film when saturated; never double count the two specular responses.
export const skinMoisture = `
float skinOpen=skinMask*wxExposed*(1.-skinHollow);
float skinDamp=uSweat*skinOpen*(1.-uCoat.x)*(.75+.47*skinPatch);
if(uSweat>0. && uCoat.x<1.) {
  // Blend front and flank projections to avoid long glancing-angle streaks.
  vec3 axis=abs(cross(dFdx(vRestPoint),dFdy(vRestPoint)));
  vec2 weights=axis.zx*axis.zx;
  weights/=max(dot(axis,axis),1.e-16);
  vec2 dew=vec2(0.);
  if(skinPx<.0056){
    dew=weights.x*wxMist(vRestPoint.xy*.69+vec2(.1,.013),skinPx*.69)
       +weights.y*wxMist(vRestPoint.zy*.69+vec2(.031,.28),skinPx*.69);
    dew*=skinDamp;
  }
  diffuseColor.rgb*=1.-vec3(.045,.109,.094)*skinDamp-.32*dew.x;
  roughnessFactor=mix(roughnessFactor,.23,skinDamp);
  wxWet=max(wxWet,.65*skinDamp);
  wxBeads+=dew;
}
`

// Use the shadowed directional key from AnimeShader. A broad pearly response
// follows the form; the narrower, broken cel streak follows the half-vector.
export const skinGlints = `
#if NUM_DIR_LIGHTS > 0
{
  vec3 L=directionalLights[0].direction,V=normalize(vViewPosition);
  vec3 H=(L+V)*inversesqrt(max(.0001,dot(L+V,L+V)));
  float wet=max(wxWet,.84*skinDamp);
  float nh=saturate(dot(normal,H));
  float facing=smoothstep(.0,.4,dot(normal,L));
  float roll=pow(nh,14.);
  float band=nh+.028*skinPatch+.011*wet;
  float aa=clamp(.65*fwidth(band),.008,.055);
  float pearl=smoothstep(.927-aa,.94+aa,band);
  float glint=smoothstep(.973-aa,.982+aa,band);
  float shine=(.036+.047*wet)*roll+uAnimeAmount*((.036+.089*wet)*pearl+(.091+.189*wet)*glint);
  outgoingLight+=animeKey*vec3(.96,1.,1.1)*(shine*skinOpen*facing);
  // A soft reflected sky strip is visible even with the key behind the
  // runner. Break it into small glints using the anchored moisture field.
  vec3 sky=normalize(V+vec3(-.26,.44,.84));
  float skyBand=dot(normal,sky)+.023*skinPatch;
  float fw=clamp(.65*fwidth(skyBand),.002,.022);
  float fleck=smoothstep(.979-fw,.988+fw,skyBand);
  float film=smoothstep(-.18,.18,skinPatch+.065);
  float keySpark=smoothstep(.979-aa*.5,.996+aa*.5,band);
  vec3 shineLight=mix(vec3(.74,.87,1.),vec3(1.),facing);
  outgoingLight+=skinDamp*shineLight*(.58*fleck*film+.37*keySpark*facing*(.35+.65*film));
}
#endif
`